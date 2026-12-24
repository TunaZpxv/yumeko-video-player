use crate::error::{YumekoError, YumekoResult};
use crate::mpv::ffi::{
    MpvEventProperty, MpvFormat, MpvHandle, MpvLibrary, MpvOpenGlFbo, MpvOpenGlInitParams,
    MpvRenderContext, MpvRenderParam, MpvRenderUpdateFn, MPV_EVENT_END_FILE,
    MPV_EVENT_FILE_LOADED, MPV_EVENT_NONE, MPV_EVENT_PROPERTY_CHANGE, MPV_EVENT_SHUTDOWN,
    MPV_EVENT_START_FILE, MPV_RENDER_PARAM_API_TYPE, MPV_RENDER_PARAM_FLIP_Y,
    MPV_RENDER_PARAM_OPENGL_FBO, MPV_RENDER_PARAM_OPENGL_INIT_PARAMS, MPV_RENDER_UPDATE_FRAME,
};
use crate::mpv::tracks::{parse_chapter_list, parse_track_list, ChapterItem, MediaTrack};
use serde::Serialize;
use std::ffi::{c_char, c_int, c_void, CStr, CString};
use std::ptr;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread::JoinHandle;
use tracing::{debug, info, warn};

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum EngineEvent {
    Telemetry {
        position_sec: f64,
        duration_sec: f64,
        paused: bool,
        volume: f64,
        muted: bool,
        speed: f64,
        sub_delay_sec: f64,
        video_width: i64,
        video_height: i64,
        hwdec_current: String,
        aid: Option<i64>,
        sid: Option<i64>,
        secondary_sid: Option<i64>,
    },
    TracksChanged {
        tracks: Vec<MediaTrack>,
    },
    ChaptersChanged {
        chapters: Vec<ChapterItem>,
    },
    FileLoaded {
        path: String,
        title: String,
        duration_sec: f64,
    },
    EndReached {
        reason: String,
    },
}

pub struct MpvController {
    lib: Arc<MpvLibrary>,
    handle: *mut MpvHandle,
    render_ctx: parking_lot::Mutex<Option<*mut MpvRenderContext>>,
    running: Arc<AtomicBool>,
    event_thread: Option<JoinHandle<()>>,
}

unsafe impl Send for MpvController {}
unsafe impl Sync for MpvController {}

impl MpvController {
    pub fn new<F>(on_event: F) -> YumekoResult<Self>
    where
        F: Fn(EngineEvent) + Send + Sync + 'static,
    {
        let lib = Arc::new(MpvLibrary::load()?);
        let version = lib.version_tuple();
        info!(
            "Loaded libmpv {}.{} from {}",
            version.0, version.1, lib.loaded_path
        );

        let handle = unsafe { (lib.create)() };
        if handle.is_null() {
            return Err(YumekoError::MpvLoad("mpv_create returned null".into()));
        }

        // Optimal cinema defaults before mpv_initialize
        let options = [
            ("vo", "libmpv"),
            ("hwdec", "auto-safe"),
            ("keep-open", "yes"),
            ("audio-pitch-correction", "yes"),
            ("volume-max", "150"),
            ("sub-auto", "fuzzy"),
            ("sub-codepage", "auto"),
            ("demuxer-max-bytes", "150MiB"),
            ("demuxer-max-back-bytes", "50MiB"),
            ("tone-mapping", "spline"),
            ("hdr-compute-peak", "yes"),
            ("hr-seek", "yes"),
            ("osd-level", "0"),
            ("input-default-bindings", "no"),
            ("input-vo-keyboard", "no"),
        ];

        for (k, v) in options {
            let ck = CString::new(k).unwrap();
            let cv = CString::new(v).unwrap();
            let rc = unsafe { (lib.set_option_string)(handle, ck.as_ptr(), cv.as_ptr()) };
            if rc < 0 {
                warn!("mpv option {k}={v} warning: {}", lib.format_error(rc));
            }
        }

        let init_rc = unsafe { (lib.initialize)(handle) };
        if init_rc < 0 {
            unsafe { (lib.terminate_destroy)(handle) };
            return Err(lib.format_error(init_rc));
        }

        // Observe properties reactively (no JS polling)
        let observed = [
            ("pause", MpvFormat::Flag),
            ("time-pos", MpvFormat::Double),
            ("duration", MpvFormat::Double),
            ("volume", MpvFormat::Double),
            ("mute", MpvFormat::Flag),
            ("speed", MpvFormat::Double),
            ("sub-delay", MpvFormat::Double),
            ("video-params/w", MpvFormat::Int64),
            ("video-params/h", MpvFormat::Int64),
            ("hwdec-current", MpvFormat::String),
            ("aid", MpvFormat::Int64),
            ("sid", MpvFormat::Int64),
            ("secondary-sid", MpvFormat::Int64),
            ("track-list", MpvFormat::String),
            ("chapter-list", MpvFormat::String),
            ("eof-reached", MpvFormat::Flag),
        ];

        for (idx, (prop, fmt)) in observed.iter().enumerate() {
            let cname = CString::new(*prop).unwrap();
            unsafe {
                (lib.observe_property)(handle, idx as u64 + 1, cname.as_ptr(), *fmt as c_int);
            }
        }

        let running = Arc::new(AtomicBool::new(true));
        let thread_running = Arc::clone(&running);
        let thread_lib = Arc::clone(&lib);
        let handle_addr = handle as usize;

        let event_thread = std::thread::Builder::new()
            .name("yumeko-mpv-events".into())
            .spawn(move || {
                Self::event_loop(handle_addr as *mut MpvHandle, thread_lib, thread_running, on_event);
            })
            .map_err(|e| YumekoError::MpvLoad(format!("Failed to spawn mpv event thread: {e}")))?;

        Ok(Self {
            lib,
            handle,
            render_ctx: parking_lot::Mutex::new(None),
            running,
            event_thread: Some(event_thread),
        })
    }

    /// Initialize headless OpenGL render context on the active GL thread.
    pub unsafe fn init_render_context(
        &self,
        get_proc_address: unsafe extern "C" fn(*mut c_void, *const c_char) -> *mut c_void,
        proc_ctx: *mut c_void,
        update_cb: MpvRenderUpdateFn,
        update_ctx: *mut c_void,
    ) -> YumekoResult<()> {
        let mut guard = self.render_ctx.lock();
        if guard.is_some() {
            return Ok(());
        }

        let api_type = CString::new("opengl").unwrap();
        let mut gl_init = MpvOpenGlInitParams {
            get_proc_address: Some(get_proc_address),
            get_proc_address_ctx: proc_ctx,
        };

        let mut params = [
            MpvRenderParam {
                type_: MPV_RENDER_PARAM_API_TYPE,
                data: api_type.as_ptr() as *mut c_void,
            },
            MpvRenderParam {
                type_: MPV_RENDER_PARAM_OPENGL_INIT_PARAMS,
                data: (&mut gl_init as *mut MpvOpenGlInitParams).cast(),
            },
            MpvRenderParam {
                type_: 0,
                data: ptr::null_mut(),
            },
        ];

        let mut ctx: *mut MpvRenderContext = ptr::null_mut();
        let rc = (self.lib.render_context_create)(&mut ctx, self.handle, params.as_mut_ptr());
        if rc < 0 || ctx.is_null() {
            return Err(self.lib.format_error(rc));
        }

        (self.lib.render_context_set_update_callback)(ctx, update_cb, update_ctx);
        *guard = Some(ctx);
        Ok(())
    }

    pub unsafe fn should_render_frame(&self) -> bool {
        let guard = self.render_ctx.lock();
        if let Some(ctx) = *guard {
            let flags = (self.lib.render_context_update)(ctx);
            (flags & MPV_RENDER_UPDATE_FRAME) != 0
        } else {
            false
        }
    }

    pub unsafe fn render_to_fbo(&self, fbo: c_int, width: c_int, height: c_int, flip_y: bool) -> YumekoResult<()> {
        let guard = self.render_ctx.lock();
        let Some(ctx) = *guard else {
            return Ok(());
        };

        let mut fbo_param = MpvOpenGlFbo {
            fbo,
            w: width,
            h: height,
            internal_format: 0,
        };
        let mut flip: c_int = if flip_y { 1 } else { 0 };
        let mut params = [
            MpvRenderParam {
                type_: MPV_RENDER_PARAM_OPENGL_FBO,
                data: (&mut fbo_param as *mut MpvOpenGlFbo).cast(),
            },
            MpvRenderParam {
                type_: MPV_RENDER_PARAM_FLIP_Y,
                data: (&mut flip as *mut c_int).cast(),
            },
            MpvRenderParam {
                type_: 0,
                data: ptr::null_mut(),
            },
        ];

        let rc = (self.lib.render_context_render)(ctx, params.as_mut_ptr());
        if rc < 0 {
            return Err(self.lib.format_error(rc));
        }
        Ok(())
    }

    /// Must be called on the OpenGL thread before window teardown.
    pub unsafe fn destroy_render_context(&self) {
        let mut guard = self.render_ctx.lock();
        if let Some(ctx) = guard.take() {
            (self.lib.render_context_set_update_callback)(ctx, None, ptr::null_mut());
            (self.lib.render_context_free)(ctx);
        }
    }

    pub fn lib_info(&self) -> (String, (u32, u32)) {
        (self.lib.loaded_path.clone(), self.lib.version_tuple())
    }

    pub fn command(&self, args: &[&str]) -> YumekoResult<()> {
        let cstrings: Vec<CString> = args
            .iter()
            .map(|s| CString::new(*s).map_err(|_| YumekoError::InvalidArg((*s).to_string())))
            .collect::<YumekoResult<_>>()?;
        let mut ptrs: Vec<*const c_char> = cstrings.iter().map(|s| s.as_ptr()).collect();
        ptrs.push(ptr::null());

        let rc = unsafe { (self.lib.command)(self.handle, ptrs.as_ptr()) };
        if rc < 0 {
            return Err(self.lib.format_error(rc));
        }
        Ok(())
    }

    pub fn set_property_string(&self, name: &str, value: &str) -> YumekoResult<()> {
        let cname = CString::new(name).map_err(|_| YumekoError::InvalidArg(name.to_string()))?;
        let cval = CString::new(value).map_err(|_| YumekoError::InvalidArg(value.to_string()))?;
        let rc = unsafe { (self.lib.set_property_string)(self.handle, cname.as_ptr(), cval.as_ptr()) };
        if rc < 0 {
            return Err(self.lib.format_error(rc));
        }
        Ok(())
    }

    pub fn get_property_string(&self, name: &str) -> Option<String> {
        let cname = CString::new(name).ok()?;
        unsafe {
            let ptr = (self.lib.get_property_string)(self.handle, cname.as_ptr());
            if ptr.is_null() {
                return None;
            }
            let s = CStr::from_ptr(ptr).to_string_lossy().into_owned();
            (self.lib.free)(ptr.cast());
            Some(s)
        }
    }

    pub fn set_property_f64(&self, name: &str, mut val: f64) -> YumekoResult<()> {
        let cname = CString::new(name).map_err(|_| YumekoError::InvalidArg(name.to_string()))?;
        let rc = unsafe {
            (self.lib.set_property)(
                self.handle,
                cname.as_ptr(),
                MpvFormat::Double as c_int,
                (&mut val as *mut f64).cast(),
            )
        };
        if rc < 0 {
            return Err(self.lib.format_error(rc));
        }
        Ok(())
    }

    pub fn set_property_i64(&self, name: &str, mut val: i64) -> YumekoResult<()> {
        let cname = CString::new(name).map_err(|_| YumekoError::InvalidArg(name.to_string()))?;
        let rc = unsafe {
            (self.lib.set_property)(
                self.handle,
                cname.as_ptr(),
                MpvFormat::Int64 as c_int,
                (&mut val as *mut i64).cast(),
            )
        };
        if rc < 0 {
            return Err(self.lib.format_error(rc));
        }
        Ok(())
    }

    pub fn set_property_flag(&self, name: &str, val: bool) -> YumekoResult<()> {
        let cname = CString::new(name).map_err(|_| YumekoError::InvalidArg(name.to_string()))?;
        let mut flag: c_int = if val { 1 } else { 0 };
        let rc = unsafe {
            (self.lib.set_property)(
                self.handle,
                cname.as_ptr(),
                MpvFormat::Flag as c_int,
                (&mut flag as *mut c_int).cast(),
            )
        };
        if rc < 0 {
            return Err(self.lib.format_error(rc));
        }
        Ok(())
    }

    pub fn set_night_mode(&self, enabled: bool) -> YumekoResult<()> {
        if enabled {
            self.set_property_string("af", "lavfi=[dynaudnorm=f=150:g=15:p=0.92]")
        } else {
            self.set_property_string("af", "")
        }
    }

    pub fn load_file(&self, path: &str) -> YumekoResult<()> {
        self.command(&["loadfile", path, "replace"])?;
        self.set_property_flag("pause", false)
    }

    pub fn add_external_subtitle(&self, path: &str) -> YumekoResult<()> {
        self.command(&["sub-add", path, "select"])
    }

    fn event_loop<F>(
        handle: *mut MpvHandle,
        lib: Arc<MpvLibrary>,
        running: Arc<AtomicBool>,
        on_event: F,
    ) where
        F: Fn(EngineEvent) + Send + Sync + 'static,
    {
        let mut position_sec = 0.0_f64;
        let mut duration_sec = 0.0_f64;
        let mut paused = true;
        let mut volume = 100.0_f64;
        let mut muted = false;
        let mut speed = 1.0_f64;
        let mut sub_delay_sec = 0.0_f64;
        let mut video_width = 0_i64;
        let mut video_height = 0_i64;
        let mut hwdec_current = String::new();
        let mut aid: Option<i64> = None;
        let mut sid: Option<i64> = None;
        let mut secondary_sid: Option<i64> = None;
        let mut dirty_telemetry = false;
        let mut last_emit = std::time::Instant::now();

        while running.load(Ordering::Relaxed) {
            let ev_ptr = unsafe { (lib.wait_event)(handle, 0.08) };
            if ev_ptr.is_null() {
                continue;
            }
            let ev = unsafe { *ev_ptr };
            match ev.event_id {
                MPV_EVENT_NONE => {}
                MPV_EVENT_SHUTDOWN => {
                    debug!("mpv shutdown event received");
                    break;
                }
                MPV_EVENT_START_FILE => {
                    position_sec = 0.0;
                }
                MPV_EVENT_FILE_LOADED => {
                    let path = Self::read_string_prop(&lib, handle, "path").unwrap_or_default();
                    let title = Self::read_string_prop(&lib, handle, "media-title")
                        .filter(|s| !s.is_empty())
                        .unwrap_or_else(|| path.clone());
                    on_event(EngineEvent::FileLoaded {
                        path,
                        title,
                        duration_sec,
                    });
                }
                MPV_EVENT_END_FILE => {
                    on_event(EngineEvent::EndReached {
                        reason: "eof".into(),
                    });
                }
                MPV_EVENT_PROPERTY_CHANGE if !ev.data.is_null() => {
                    let prop = unsafe { *(ev.data as *const MpvEventProperty) };
                    if prop.name.is_null() {
                        continue;
                    }
                    let name = unsafe { CStr::from_ptr(prop.name).to_string_lossy() };
                    match name.as_ref() {
                        "time-pos" if prop.format == MpvFormat::Double as c_int && !prop.data.is_null() => {
                            position_sec = unsafe { *(prop.data as *const f64) };
                            dirty_telemetry = true;
                        }
                        "duration" if prop.format == MpvFormat::Double as c_int && !prop.data.is_null() => {
                            duration_sec = unsafe { *(prop.data as *const f64) };
                            dirty_telemetry = true;
                        }
                        "pause" if prop.format == MpvFormat::Flag as c_int && !prop.data.is_null() => {
                            paused = unsafe { *(prop.data as *const c_int) } != 0;
                            dirty_telemetry = true;
                        }
                        "volume" if prop.format == MpvFormat::Double as c_int && !prop.data.is_null() => {
                            volume = unsafe { *(prop.data as *const f64) };
                            dirty_telemetry = true;
                        }
                        "mute" if prop.format == MpvFormat::Flag as c_int && !prop.data.is_null() => {
                            muted = unsafe { *(prop.data as *const c_int) } != 0;
                            dirty_telemetry = true;
                        }
                        "speed" if prop.format == MpvFormat::Double as c_int && !prop.data.is_null() => {
                            speed = unsafe { *(prop.data as *const f64) };
                            dirty_telemetry = true;
                        }
                        "sub-delay" if prop.format == MpvFormat::Double as c_int && !prop.data.is_null() => {
                            sub_delay_sec = unsafe { *(prop.data as *const f64) };
                            dirty_telemetry = true;
                        }
                        "video-params/w" if prop.format == MpvFormat::Int64 as c_int && !prop.data.is_null() => {
                            video_width = unsafe { *(prop.data as *const i64) };
                            dirty_telemetry = true;
                        }
                        "video-params/h" if prop.format == MpvFormat::Int64 as c_int && !prop.data.is_null() => {
                            video_height = unsafe { *(prop.data as *const i64) };
                            dirty_telemetry = true;
                        }
                        "hwdec-current" if prop.format == MpvFormat::String as c_int && !prop.data.is_null() => {
                            let s_ptr = unsafe { *(prop.data as *const *const c_char) };
                            if !s_ptr.is_null() {
                                hwdec_current = unsafe { CStr::from_ptr(s_ptr).to_string_lossy().into_owned() };
                                dirty_telemetry = true;
                            }
                        }
                        "aid" => {
                            aid = if prop.format == MpvFormat::Int64 as c_int && !prop.data.is_null() {
                                Some(unsafe { *(prop.data as *const i64) })
                            } else {
                                None
                            };
                            dirty_telemetry = true;
                        }
                        "sid" => {
                            sid = if prop.format == MpvFormat::Int64 as c_int && !prop.data.is_null() {
                                Some(unsafe { *(prop.data as *const i64) })
                            } else {
                                None
                            };
                            dirty_telemetry = true;
                        }
                        "secondary-sid" => {
                            secondary_sid = if prop.format == MpvFormat::Int64 as c_int && !prop.data.is_null() {
                                Some(unsafe { *(prop.data as *const i64) })
                            } else {
                                None
                            };
                            dirty_telemetry = true;
                        }
                        "track-list" if prop.format == MpvFormat::String as c_int && !prop.data.is_null() => {
                            let s_ptr = unsafe { *(prop.data as *const *const c_char) };
                            if !s_ptr.is_null() {
                                let json = unsafe { CStr::from_ptr(s_ptr).to_string_lossy() };
                                let tracks = parse_track_list(&json);
                                on_event(EngineEvent::TracksChanged { tracks });
                            }
                        }
                        "chapter-list" if prop.format == MpvFormat::String as c_int && !prop.data.is_null() => {
                            let s_ptr = unsafe { *(prop.data as *const *const c_char) };
                            if !s_ptr.is_null() {
                                let json = unsafe { CStr::from_ptr(s_ptr).to_string_lossy() };
                                let chapters = parse_chapter_list(&json, duration_sec);
                                on_event(EngineEvent::ChaptersChanged { chapters });
                            }
                        }
                        "eof-reached" if prop.format == MpvFormat::Flag as c_int && !prop.data.is_null() => {
                            if unsafe { *(prop.data as *const c_int) } != 0 {
                                on_event(EngineEvent::EndReached {
                                    reason: "eof-reached".into(),
                                });
                            }
                        }
                        _ => {}
                    }
                }
                _ => {}
            }

            if dirty_telemetry && last_emit.elapsed() >= std::time::Duration::from_millis(80) {
                dirty_telemetry = false;
                last_emit = std::time::Instant::now();
                on_event(EngineEvent::Telemetry {
                    position_sec,
                    duration_sec,
                    paused,
                    volume,
                    muted,
                    speed,
                    sub_delay_sec,
                    video_width,
                    video_height,
                    hwdec_current: hwdec_current.clone(),
                    aid,
                    sid,
                    secondary_sid,
                });
            }
        }
    }

    fn read_string_prop(lib: &MpvLibrary, handle: *mut MpvHandle, name: &str) -> Option<String> {
        let cname = CString::new(name).ok()?;
        unsafe {
            let ptr = (lib.get_property_string)(handle, cname.as_ptr());
            if ptr.is_null() {
                return None;
            }
            let s = CStr::from_ptr(ptr).to_string_lossy().into_owned();
            (lib.free)(ptr.cast());
            Some(s)
        }
    }
}

impl Drop for MpvController {
    fn drop(&mut self) {
        self.running.store(false, Ordering::SeqCst);
        unsafe {
            self.destroy_render_context();
            (self.lib.wakeup)(self.handle);
        }
        if let Some(th) = self.event_thread.take() {
            let _ = th.join();
        }
        unsafe {
            (self.lib.terminate_destroy)(self.handle);
        }
        debug!("MpvController cleanly destroyed");
    }
}
