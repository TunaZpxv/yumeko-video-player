use crate::error::{YumekoError, YumekoResult};
use libloading::{Library, Symbol};
use std::ffi::{c_char, c_int, c_void, CStr};
use std::path::PathBuf;

#[repr(C)]
pub struct MpvHandle {
    _private: [u8; 0],
}

#[repr(C)]
pub struct MpvRenderContext {
    _private: [u8; 0],
}

#[repr(C)]
#[derive(Debug, Copy, Clone, PartialEq, Eq)]
pub enum MpvFormat {
    None = 0,
    String = 1,
    OsdString = 2,
    Flag = 3,
    Int64 = 4,
    Double = 5,
    Node = 6,
}

#[repr(C)]
#[derive(Debug, Copy, Clone)]
pub struct MpvEventProperty {
    pub name: *const c_char,
    pub format: c_int,
    pub data: *mut c_void,
}

#[repr(C)]
#[derive(Debug, Copy, Clone)]
pub struct MpvEvent {
    pub event_id: c_int,
    pub error: c_int,
    pub reply_userdata: u64,
    pub data: *mut c_void,
}

// libmpv event IDs
pub const MPV_EVENT_NONE: c_int = 0;
pub const MPV_EVENT_SHUTDOWN: c_int = 1;
pub const MPV_EVENT_START_FILE: c_int = 6;
pub const MPV_EVENT_END_FILE: c_int = 7;
pub const MPV_EVENT_FILE_LOADED: c_int = 8;
pub const MPV_EVENT_PROPERTY_CHANGE: c_int = 22;

// libmpv render param types
pub const MPV_RENDER_PARAM_INVALID: c_int = 0;
pub const MPV_RENDER_PARAM_API_TYPE: c_int = 1;
pub const MPV_RENDER_PARAM_OPENGL_INIT_PARAMS: c_int = 2;
pub const MPV_RENDER_PARAM_OPENGL_FBO: c_int = 3;
pub const MPV_RENDER_PARAM_FLIP_Y: c_int = 4;

pub const MPV_RENDER_UPDATE_FRAME: u64 = 1;

#[repr(C)]
#[derive(Copy, Clone)]
pub struct MpvRenderParam {
    pub type_: c_int,
    pub data: *mut c_void,
}

#[repr(C)]
pub struct MpvOpenGlInitParams {
    pub get_proc_address:
        Option<unsafe extern "C" fn(ctx: *mut c_void, name: *const c_char) -> *mut c_void>,
    pub get_proc_address_ctx: *mut c_void,
}

#[repr(C)]
pub struct MpvOpenGlFbo {
    pub fbo: c_int,
    pub w: c_int,
    pub h: c_int,
    pub internal_format: c_int,
}

pub type MpvRenderUpdateFn = Option<unsafe extern "C" fn(cb_ctx: *mut c_void)>;

type FnCreate = unsafe extern "C" fn() -> *mut MpvHandle;
type FnInitialize = unsafe extern "C" fn(ctx: *mut MpvHandle) -> c_int;
type FnTerminateDestroy = unsafe extern "C" fn(ctx: *mut MpvHandle);
type FnCommand = unsafe extern "C" fn(ctx: *mut MpvHandle, args: *const *const c_char) -> c_int;
type FnSetOptionString =
    unsafe extern "C" fn(ctx: *mut MpvHandle, name: *const c_char, data: *const c_char) -> c_int;
type FnSetPropertyString =
    unsafe extern "C" fn(ctx: *mut MpvHandle, name: *const c_char, data: *const c_char) -> c_int;
type FnGetPropertyString =
    unsafe extern "C" fn(ctx: *mut MpvHandle, name: *const c_char) -> *mut c_char;
type FnSetProperty = unsafe extern "C" fn(
    ctx: *mut MpvHandle,
    name: *const c_char,
    format: c_int,
    data: *mut c_void,
) -> c_int;
type FnGetProperty = unsafe extern "C" fn(
    ctx: *mut MpvHandle,
    name: *const c_char,
    format: c_int,
    data: *mut c_void,
) -> c_int;
type FnObserveProperty = unsafe extern "C" fn(
    ctx: *mut MpvHandle,
    reply_userdata: u64,
    name: *const c_char,
    format: c_int,
) -> c_int;
type FnWaitEvent = unsafe extern "C" fn(ctx: *mut MpvHandle, timeout: f64) -> *mut MpvEvent;
type FnWakeup = unsafe extern "C" fn(ctx: *mut MpvHandle);
type FnFree = unsafe extern "C" fn(data: *mut c_void);
type FnErrorString = unsafe extern "C" fn(error: c_int) -> *const c_char;
type FnClientApiVersion = unsafe extern "C" fn() -> u64;

type FnRenderContextCreate = unsafe extern "C" fn(
    res: *mut *mut MpvRenderContext,
    mpv: *mut MpvHandle,
    params: *mut MpvRenderParam,
) -> c_int;
type FnRenderContextSetUpdateCallback = unsafe extern "C" fn(
    ctx: *mut MpvRenderContext,
    callback: MpvRenderUpdateFn,
    callback_ctx: *mut c_void,
);
type FnRenderContextUpdate = unsafe extern "C" fn(ctx: *mut MpvRenderContext) -> u64;
type FnRenderContextRender =
    unsafe extern "C" fn(ctx: *mut MpvRenderContext, params: *mut MpvRenderParam) -> c_int;
type FnRenderContextFree = unsafe extern "C" fn(ctx: *mut MpvRenderContext);

/// Dynamically loaded `libmpv` C-ABI function table.
/// Keeping libmpv dynamically loaded preserves LGPLv2.1+ compatibility and allows clean fallback.
pub struct MpvLibrary {
    _lib: Library,
    pub loaded_path: String,
    pub create: FnCreate,
    pub initialize: FnInitialize,
    pub terminate_destroy: FnTerminateDestroy,
    pub command: FnCommand,
    pub set_option_string: FnSetOptionString,
    pub set_property_string: FnSetPropertyString,
    pub get_property_string: FnGetPropertyString,
    pub set_property: FnSetProperty,
    pub get_property: FnGetProperty,
    pub observe_property: FnObserveProperty,
    pub wait_event: FnWaitEvent,
    pub wakeup: FnWakeup,
    pub free: FnFree,
    pub error_string: FnErrorString,
    pub client_api_version: FnClientApiVersion,
    pub render_context_create: FnRenderContextCreate,
    pub render_context_set_update_callback: FnRenderContextSetUpdateCallback,
    pub render_context_update: FnRenderContextUpdate,
    pub render_context_render: FnRenderContextRender,
    pub render_context_free: FnRenderContextFree,
}

unsafe impl Send for MpvLibrary {}
unsafe impl Sync for MpvLibrary {}

impl MpvLibrary {
    pub fn load() -> YumekoResult<Self> {
        let candidates = candidate_library_paths();
        let mut errors = Vec::new();

        for path in candidates {
            let result = unsafe { Library::new(&path) };
            match result {
                Ok(lib) => {
                    return unsafe { Self::from_library(lib, path) };
                }
                Err(err) => {
                    errors.push(format!("{path}: {err}"));
                }
            }
        }

        Err(YumekoError::MpvLoad(errors.join(" | ")))
    }

    unsafe fn from_library(lib: Library, loaded_path: String) -> YumekoResult<Self> {
        macro_rules! sym {
            ($name:literal, $ty:ty) => {{
                let s: Symbol<$ty> = lib
                    .get($name)
                    .map_err(|e| YumekoError::MpvLoad(format!("Missing symbol {:?}: {e}", $name)))?;
                *s
            }};
        }

        Ok(Self {
            create: sym!(b"mpv_create\0", FnCreate),
            initialize: sym!(b"mpv_initialize\0", FnInitialize),
            terminate_destroy: sym!(b"mpv_terminate_destroy\0", FnTerminateDestroy),
            command: sym!(b"mpv_command\0", FnCommand),
            set_option_string: sym!(b"mpv_set_option_string\0", FnSetOptionString),
            set_property_string: sym!(b"mpv_set_property_string\0", FnSetPropertyString),
            get_property_string: sym!(b"mpv_get_property_string\0", FnGetPropertyString),
            set_property: sym!(b"mpv_set_property\0", FnSetProperty),
            get_property: sym!(b"mpv_get_property\0", FnGetProperty),
            observe_property: sym!(b"mpv_observe_property\0", FnObserveProperty),
            wait_event: sym!(b"mpv_wait_event\0", FnWaitEvent),
            wakeup: sym!(b"mpv_wakeup\0", FnWakeup),
            free: sym!(b"mpv_free\0", FnFree),
            error_string: sym!(b"mpv_error_string\0", FnErrorString),
            client_api_version: sym!(b"mpv_client_api_version\0", FnClientApiVersion),
            render_context_create: sym!(b"mpv_render_context_create\0", FnRenderContextCreate),
            render_context_set_update_callback: sym!(
                b"mpv_render_context_set_update_callback\0",
                FnRenderContextSetUpdateCallback
            ),
            render_context_update: sym!(b"mpv_render_context_update\0", FnRenderContextUpdate),
            render_context_render: sym!(b"mpv_render_context_render\0", FnRenderContextRender),
            render_context_free: sym!(b"mpv_render_context_free\0", FnRenderContextFree),
            _lib: lib,
            loaded_path,
        })
    }

    pub fn format_error(&self, code: c_int) -> YumekoError {
        let msg = unsafe {
            let ptr = (self.error_string)(code);
            if ptr.is_null() {
                "Unknown libmpv error".to_string()
            } else {
                CStr::from_ptr(ptr).to_string_lossy().into_owned()
            }
        };
        YumekoError::MpvApi {
            code,
            message: msg,
        }
    }

    pub fn version_tuple(&self) -> (u32, u32) {
        let v = unsafe { (self.client_api_version)() };
        (((v >> 16) & 0xffff) as u32, (v & 0xffff) as u32)
    }
}

fn candidate_library_paths() -> Vec<String> {
    let mut paths = Vec::new();
    if let Ok(custom) = std::env::var("MPV_DYLIB_PATH") {
        if !custom.trim().is_empty() {
            paths.push(custom);
        }
    }

    #[cfg(target_os = "macos")]
    {
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                let fw: PathBuf = dir.join("../Frameworks/libmpv.2.dylib");
                paths.push(fw.to_string_lossy().into_owned());
            }
        }
        paths.push("/opt/homebrew/lib/libmpv.2.dylib".into());
        paths.push("/opt/homebrew/opt/mpv/lib/libmpv.2.dylib".into());
        paths.push("/usr/local/lib/libmpv.2.dylib".into());
        paths.push("libmpv.2.dylib".into());
    }

    #[cfg(target_os = "windows")]
    {
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                paths.push(dir.join("libmpv-2.dll").to_string_lossy().into_owned());
                paths.push(dir.join("mpv-2.dll").to_string_lossy().into_owned());
            }
        }
        paths.push("libmpv-2.dll".into());
        paths.push("mpv-2.dll".into());
    }

    #[cfg(target_os = "linux")]
    {
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                paths.push(dir.join("../lib/libmpv.so.2").to_string_lossy().into_owned());
            }
        }
        paths.push("libmpv.so.2".into());
        paths.push("/usr/lib/x86_64-linux-gnu/libmpv.so.2".into());
        paths.push("/usr/lib/aarch64-linux-gnu/libmpv.so.2".into());
        paths.push("libmpv.so".into());
    }

    paths
}
