use crate::compositor::gl_pipeline::{GlAmbientPipeline, GlFns};
use crate::compositor::{AmbientConfig, AmbientStyle};
use crate::mpv::controller::MpvController;
use parking_lot::Mutex;
use std::ffi::{c_char, c_int, c_void};
use std::sync::Arc;

type DrawCallback = unsafe extern "C" fn(ctx: *mut c_void, fbo: c_int, width: c_int, height: c_int);
type CleanupCallback = unsafe extern "C" fn(ctx: *mut c_void);

extern "C" {
    fn yumeko_macos_get_gl_proc(ctx: *mut c_void, name: *const c_char) -> *mut c_void;
    fn yumeko_macos_attach_video_layer(
        ns_window_ptr: *mut c_void,
        rust_ctx: *mut c_void,
        draw_cb: DrawCallback,
        cleanup_cb: CleanupCallback,
    ) -> *mut c_void;
    fn yumeko_macos_trigger_redraw(layer_ptr: *mut c_void);
    fn yumeko_macos_set_traffic_lights_visible(ns_window_ptr: *mut c_void, visible: bool);
    fn yumeko_macos_set_sleep_inhibited(inhibited: bool);
}

struct MacGlContext {
    mpv: Arc<MpvController>,
    ambient: Arc<Mutex<AmbientConfig>>,
    pipeline: Mutex<Option<GlAmbientPipeline>>,
    layer_ptr: Mutex<usize>,
}

unsafe extern "C" fn on_mpv_update(ctx: *mut c_void) {
    if ctx.is_null() {
        return;
    }
    let state = &*(ctx as *const MacGlContext);
    let layer = *state.layer_ptr.lock();
    if layer != 0 {
        yumeko_macos_trigger_redraw(layer as *mut c_void);
    }
}

unsafe extern "C" fn on_gl_draw(ctx: *mut c_void, fbo: c_int, width: c_int, height: c_int) {
    if ctx.is_null() {
        return;
    }
    let state = &*(ctx as *const MacGlContext);
    let _ = state.mpv.init_render_context(
        yumeko_macos_get_gl_proc,
        std::ptr::null_mut(),
        Some(on_mpv_update),
        ctx,
    );

    let mut pipe_guard = state.pipeline.lock();
    if pipe_guard.is_none() {
        if let Some(gl) = GlFns::load(yumeko_macos_get_gl_proc, std::ptr::null_mut()) {
            *pipe_guard = GlAmbientPipeline::new(gl);
        }
    }

    if let Some(pipe) = pipe_guard.as_mut() {
        pipe.ensure_size(width, height);
        let _ = state.mpv.should_render_frame();
        let _ = state
            .mpv
            .render_to_fbo(pipe.video_fbo(), width, height, true);

        let cfg = *state.ambient.lock();
        pipe.composite_to_default_fbo(
            fbo as u32,
            width,
            height,
            cfg.enabled,
            cfg.style == AmbientStyle::Cinema,
            cfg.intensity,
        );
    } else {
        let _ = state.mpv.should_render_frame();
        let _ = state.mpv.render_to_fbo(fbo, width, height, true);
    }
}

unsafe extern "C" fn on_gl_cleanup(ctx: *mut c_void) {
    if ctx.is_null() {
        return;
    }
    let boxed = Box::from_raw(ctx as *mut MacGlContext);
    if let Some(pipe) = boxed.pipeline.lock().as_ref() {
        pipe.destroy();
    }
    boxed.mpv.destroy_render_context();
}

pub fn attach_surface(
    window: &tauri::WebviewWindow,
    mpv: Arc<MpvController>,
    ambient: Arc<Mutex<AmbientConfig>>,
) {
    let Ok(ns_win) = window.ns_window() else {
        return;
    };

    let ctx = Box::new(MacGlContext {
        mpv,
        ambient,
        pipeline: Mutex::new(None),
        layer_ptr: Mutex::new(0),
    });
    let ctx_ptr = Box::into_raw(ctx) as *mut c_void;

    unsafe {
        let layer = yumeko_macos_attach_video_layer(ns_win, ctx_ptr, on_gl_draw, on_gl_cleanup);
        let state = &*(ctx_ptr as *const MacGlContext);
        *state.layer_ptr.lock() = layer as usize;
    }
}

pub fn set_traffic_lights_visible(window: &tauri::WebviewWindow, visible: bool) {
    if let Ok(ns_win) = window.ns_window() {
        unsafe {
            yumeko_macos_set_traffic_lights_visible(ns_win, visible);
        }
    }
}

pub fn set_sleep_inhibited(inhibited: bool) {
    unsafe {
        yumeko_macos_set_sleep_inhibited(inhibited);
    }
}
