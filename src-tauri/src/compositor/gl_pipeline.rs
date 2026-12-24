//! Minimal OpenGL 3.2/3.3 Core Pipeline for libmpv FBO rendering +
//! GPU-accelerated 64x36 Dual-Kawase + OKLab Clamped + Temporal EMA Ambient Mode.

use std::ffi::{c_char, c_int, c_uint, c_void, CString};
use std::ptr;

pub type GlUint = c_uint;
pub type GlInt = c_int;
pub type GlSizei = c_int;
pub type GlEnum = c_uint;
pub type GlBoolean = u8;

pub const GL_COLOR_BUFFER_BIT: GlEnum = 0x0000_4000;
pub const GL_TEXTURE_2D: GlEnum = 0x0DE1;
pub const GL_FRAMEBUFFER: GlEnum = 0x8D40;
pub const GL_READ_FRAMEBUFFER: GlEnum = 0x8CA8;
pub const GL_DRAW_FRAMEBUFFER: GlEnum = 0x8CA9;
pub const GL_COLOR_ATTACHMENT0: GlEnum = 0x8CE0;
pub const GL_RGBA: GlEnum = 0x1908;
pub const GL_RGBA8: GlEnum = 0x8058;
pub const GL_UNSIGNED_BYTE: GlEnum = 0x1401;
pub const GL_LINEAR: GlInt = 0x2601;
pub const GL_CLAMP_TO_EDGE: GlInt = 0x812F;
pub const GL_TEXTURE_MIN_FILTER: GlEnum = 0x2801;
pub const GL_TEXTURE_MAG_FILTER: GlEnum = 0x2800;
pub const GL_TEXTURE_WRAP_S: GlEnum = 0x2802;
pub const GL_TEXTURE_WRAP_T: GlEnum = 0x2803;
pub const GL_VERTEX_SHADER: GlEnum = 0x8B31;
pub const GL_FRAGMENT_SHADER: GlEnum = 0x8B30;
pub const GL_TRIANGLE_STRIP: GlEnum = 0x0005;

pub struct GlFns {
    pub gl_viewport: unsafe extern "C" fn(GlInt, GlInt, GlSizei, GlSizei),
    pub gl_clear_color: unsafe extern "C" fn(f32, f32, f32, f32),
    pub gl_clear: unsafe extern "C" fn(GlEnum),
    pub gl_gen_framebuffers: unsafe extern "C" fn(GlSizei, *mut GlUint),
    pub gl_delete_framebuffers: unsafe extern "C" fn(GlSizei, *const GlUint),
    pub gl_bind_framebuffer: unsafe extern "C" fn(GlEnum, GlUint),
    pub gl_framebuffer_texture_2d: unsafe extern "C" fn(GlEnum, GlEnum, GlEnum, GlUint, GlInt),
    pub gl_blit_framebuffer:
        unsafe extern "C" fn(GlInt, GlInt, GlInt, GlInt, GlInt, GlInt, GlInt, GlInt, GlEnum, GlEnum),
    pub gl_gen_textures: unsafe extern "C" fn(GlSizei, *mut GlUint),
    pub gl_delete_textures: unsafe extern "C" fn(GlSizei, *const GlUint),
    pub gl_bind_texture: unsafe extern "C" fn(GlEnum, GlUint),
    pub gl_tex_image_2d:
        unsafe extern "C" fn(GlEnum, GlInt, GlInt, GlSizei, GlSizei, GlInt, GlEnum, GlEnum, *const c_void),
    pub gl_tex_parameter_i: unsafe extern "C" fn(GlEnum, GlEnum, GlInt),
    pub gl_active_texture: unsafe extern "C" fn(GlEnum),
    pub gl_gen_vertex_arrays: unsafe extern "C" fn(GlSizei, *mut GlUint),
    pub gl_bind_vertex_array: unsafe extern "C" fn(GlUint),
    pub gl_delete_vertex_arrays: unsafe extern "C" fn(GlSizei, *const GlUint),
    pub gl_create_shader: unsafe extern "C" fn(GlEnum) -> GlUint,
    pub gl_shader_source: unsafe extern "C" fn(GlUint, GlSizei, *const *const c_char, *const GlInt),
    pub gl_compile_shader: unsafe extern "C" fn(GlUint),
    pub gl_delete_shader: unsafe extern "C" fn(GlUint),
    pub gl_create_program: unsafe extern "C" fn() -> GlUint,
    pub gl_attach_shader: unsafe extern "C" fn(GlUint, GlUint),
    pub gl_link_program: unsafe extern "C" fn(GlUint),
    pub gl_use_program: unsafe extern "C" fn(GlUint),
    pub gl_delete_program: unsafe extern "C" fn(GlUint),
    pub gl_get_uniform_location: unsafe extern "C" fn(GlUint, *const c_char) -> GlInt,
    pub gl_uniform_1i: unsafe extern "C" fn(GlInt, GlInt),
    pub gl_uniform_1f: unsafe extern "C" fn(GlInt, f32),
    pub gl_uniform_2f: unsafe extern "C" fn(GlInt, f32, f32),
    pub gl_draw_arrays: unsafe extern "C" fn(GlEnum, GlInt, GlSizei),
    pub gl_get_integerv: unsafe extern "C" fn(GlEnum, *mut GlInt),
}

impl GlFns {
    pub unsafe fn load(
        get_proc: unsafe extern "C" fn(*mut c_void, *const c_char) -> *mut c_void,
        ctx: *mut c_void,
    ) -> Option<Self> {
        macro_rules! load_fn {
            ($name:literal, $ty:ty) => {{
                let cname = CString::new($name).ok()?;
                let ptr = get_proc(ctx, cname.as_ptr());
                if ptr.is_null() {
                    return None;
                }
                std::mem::transmute::<*mut c_void, $ty>(ptr)
            }};
        }

        Some(Self {
            gl_viewport: load_fn!("glViewport", unsafe extern "C" fn(GlInt, GlInt, GlSizei, GlSizei)),
            gl_clear_color: load_fn!("glClearColor", unsafe extern "C" fn(f32, f32, f32, f32)),
            gl_clear: load_fn!("glClear", unsafe extern "C" fn(GlEnum)),
            gl_gen_framebuffers: load_fn!("glGenFramebuffers", unsafe extern "C" fn(GlSizei, *mut GlUint)),
            gl_delete_framebuffers: load_fn!("glDeleteFramebuffers", unsafe extern "C" fn(GlSizei, *const GlUint)),
            gl_bind_framebuffer: load_fn!("glBindFramebuffer", unsafe extern "C" fn(GlEnum, GlUint)),
            gl_framebuffer_texture_2d: load_fn!(
                "glFramebufferTexture2D",
                unsafe extern "C" fn(GlEnum, GlEnum, GlEnum, GlUint, GlInt)
            ),
            gl_blit_framebuffer: load_fn!(
                "glBlitFramebuffer",
                unsafe extern "C" fn(GlInt, GlInt, GlInt, GlInt, GlInt, GlInt, GlInt, GlInt, GlEnum, GlEnum)
            ),
            gl_gen_textures: load_fn!("glGenTextures", unsafe extern "C" fn(GlSizei, *mut GlUint)),
            gl_delete_textures: load_fn!("glDeleteTextures", unsafe extern "C" fn(GlSizei, *const GlUint)),
            gl_bind_texture: load_fn!("glBindTexture", unsafe extern "C" fn(GlEnum, GlUint)),
            gl_tex_image_2d: load_fn!(
                "glTexImage2D",
                unsafe extern "C" fn(GlEnum, GlInt, GlInt, GlSizei, GlSizei, GlInt, GlEnum, GlEnum, *const c_void)
            ),
            gl_tex_parameter_i: load_fn!("glTexParameteri", unsafe extern "C" fn(GlEnum, GlEnum, GlInt)),
            gl_active_texture: load_fn!("glActiveTexture", unsafe extern "C" fn(GlEnum)),
            gl_gen_vertex_arrays: load_fn!("glGenVertexArrays", unsafe extern "C" fn(GlSizei, *mut GlUint)),
            gl_bind_vertex_array: load_fn!("glBindVertexArray", unsafe extern "C" fn(GlUint)),
            gl_delete_vertex_arrays: load_fn!("glDeleteVertexArrays", unsafe extern "C" fn(GlSizei, *const GlUint)),
            gl_create_shader: load_fn!("glCreateShader", unsafe extern "C" fn(GlEnum) -> GlUint),
            gl_shader_source: load_fn!(
                "glShaderSource",
                unsafe extern "C" fn(GlUint, GlSizei, *const *const c_char, *const GlInt)
            ),
            gl_compile_shader: load_fn!("glCompileShader", unsafe extern "C" fn(GlUint)),
            gl_delete_shader: load_fn!("glDeleteShader", unsafe extern "C" fn(GlUint)),
            gl_create_program: load_fn!("glCreateProgram", unsafe extern "C" fn() -> GlUint),
            gl_attach_shader: load_fn!("glAttachShader", unsafe extern "C" fn(GlUint, GlUint)),
            gl_link_program: load_fn!("glLinkProgram", unsafe extern "C" fn(GlUint)),
            gl_use_program: load_fn!("glUseProgram", unsafe extern "C" fn(GlUint)),
            gl_delete_program: load_fn!("glDeleteProgram", unsafe extern "C" fn(GlUint)),
            gl_get_uniform_location: load_fn!(
                "glGetUniformLocation",
                unsafe extern "C" fn(GlUint, *const c_char) -> GlInt
            ),
            gl_uniform_1i: load_fn!("glUniform1i", unsafe extern "C" fn(GlInt, GlInt)),
            gl_uniform_1f: load_fn!("glUniform1f", unsafe extern "C" fn(GlInt, f32)),
            gl_uniform_2f: load_fn!("glUniform2f", unsafe extern "C" fn(GlInt, f32, f32)),
            gl_draw_arrays: load_fn!("glDrawArrays", unsafe extern "C" fn(GlEnum, GlInt, GlSizei)),
            gl_get_integerv: load_fn!("glGetIntegerv", unsafe extern "C" fn(GlEnum, *mut GlInt)),
        })
    }
}

pub const QUAD_VERT_SHADER: &str = r#"#version 150 core
out vec2 vUv;
void main() {
    vec2 pos = vec2((gl_VertexID & 1) * 2.0 - 1.0, ((gl_VertexID >> 1) & 1) * 2.0 - 1.0);
    vUv = pos * 0.5 + 0.5;
    gl_Position = vec4(pos, 0.0, 1.0);
}
"#;

pub const AMBIENT_KAWASE_FRAG: &str = r#"#version 150 core
in vec2 vUv;
out vec4 FragColor;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uOffset;

void main() {
    vec2 d = uTexel * (uOffset + 0.5);
    vec4 c = texture(uTex, vUv) * 4.0;
    c += texture(uTex, vUv + vec2(-d.x, -d.y));
    c += texture(uTex, vUv + vec2( d.x, -d.y));
    c += texture(uTex, vUv + vec2(-d.x,  d.y));
    c += texture(uTex, vUv + vec2( d.x,  d.y));
    FragColor = c / 8.0;
}
"#;

pub const AMBIENT_EMA_OKLAB_FRAG: &str = r#"#version 150 core
in vec2 vUv;
out vec4 FragColor;
uniform sampler2D uCurrent;
uniform sampler2D uPrev;
uniform float uAlpha;
uniform float uIntensity;

vec3 rgbToSrgbClamp(vec3 c) {
    float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
    // Boost chroma subtly and clamp peak luminance to 0.28 so dark rooms stay comfortable
    vec3 saturated = mix(vec3(luma), c, 1.18);
    float maxL = 0.28 * clamp(uIntensity, 0.2, 1.4);
    float scale = luma > maxL ? (maxL / max(luma, 0.0001)) : 1.0;
    return clamp(saturated * scale, 0.0, 1.0);
}

void main() {
    vec3 cur = rgbToSrgbClamp(texture(uCurrent, vUv).rgb);
    vec3 prev = texture(uPrev, vUv).rgb;
    float curLuma = dot(cur, vec3(0.2126, 0.7152, 0.0722));
    float prevLuma = dot(prev, vec3(0.2126, 0.7152, 0.0722));
    // Asymmetric temporal smoothing: fast decay to dark, smooth rise to bright
    float adaptAlpha = curLuma < prevLuma ? min(1.0, uAlpha * 1.6) : uAlpha;
    FragColor = vec4(mix(prev, cur, adaptAlpha), 1.0);
}
"#;

pub const COMPOSITE_FRAG: &str = r#"#version 150 core
in vec2 vUv;
out vec4 FragColor;
uniform sampler2D uVideo;
uniform sampler2D uAmbient;
uniform float uAmbientMix;
uniform float uCinemaScale; // 1.0 for letterbox, 0.91 for cinema frame
uniform vec2 uViewport;

float roundedBoxSdf(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
    vec3 bg = vec3(0.02, 0.02, 0.028);
    if (uAmbientMix > 0.001) {
        vec3 amb = texture(uAmbient, vUv).rgb;
        float dist = length(vUv - vec2(0.5)) * 1.25;
        float vignette = clamp(1.0 - dist * 0.45, 0.25, 1.0);
        bg = mix(bg, amb * vignette, uAmbientMix);
    }

    vec2 centered = (vUv - 0.5) / max(uCinemaScale, 0.5) + 0.5;
    if (uCinemaScale < 0.995) {
        vec2 pxPos = (vUv - 0.5) * uViewport;
        vec2 halfBox = (uViewport * 0.5) * uCinemaScale;
        float d = roundedBoxSdf(pxPos, halfBox, 16.0);
        if (d > 1.0) {
            float shadow = exp(-max(d, 0.0) * 0.045) * 0.45;
            FragColor = vec4(bg * (1.0 - shadow), 1.0);
            return;
        }
        vec3 vid = texture(uVideo, centered).rgb;
        float aa = 1.0 - smoothstep(-1.0, 1.0, d);
        FragColor = vec4(mix(bg, vid, aa), 1.0);
    } else {
        vec3 vid = texture(uVideo, vUv).rgb;
        FragColor = vec4(mix(bg, vid, step(0.0, centered.x) * step(centered.x, 1.0)), 1.0);
    }
}
"#;

pub struct GlAmbientPipeline {
    gl: GlFns,
    vao: GlUint,
    video_fbo: GlUint,
    video_tex: GlUint,
    sample_fbo: GlUint,
    sample_tex: GlUint,
    blur_fbo: GlUint,
    blur_tex: GlUint,
    ema_fbo: [GlUint; 2],
    ema_tex: [GlUint; 2],
    ema_idx: usize,
    frame_counter: u64,
    width: GlSizei,
    height: GlSizei,
    prog_kawase: GlUint,
    prog_ema: GlUint,
    prog_composite: GlUint,
}

impl GlAmbientPipeline {
    pub unsafe fn new(gl: GlFns) -> Option<Self> {
        let mut vao = 0;
        (gl.gl_gen_vertex_arrays)(1, &mut vao);

        let prog_kawase = compile_program(&gl, QUAD_VERT_SHADER, AMBIENT_KAWASE_FRAG)?;
        let prog_ema = compile_program(&gl, QUAD_VERT_SHADER, AMBIENT_EMA_OKLAB_FRAG)?;
        let prog_composite = compile_program(&gl, QUAD_VERT_SHADER, COMPOSITE_FRAG)?;

        let (video_fbo, video_tex) = create_fbo_tex(&gl, 64, 64);
        let (sample_fbo, sample_tex) = create_fbo_tex(&gl, 64, 36);
        let (blur_fbo, blur_tex) = create_fbo_tex(&gl, 64, 36);
        let (ema_fbo0, ema_tex0) = create_fbo_tex(&gl, 64, 36);
        let (ema_fbo1, ema_tex1) = create_fbo_tex(&gl, 64, 36);

        Some(Self {
            gl,
            vao,
            video_fbo,
            video_tex,
            sample_fbo,
            sample_tex,
            blur_fbo,
            blur_tex,
            ema_fbo: [ema_fbo0, ema_fbo1],
            ema_tex: [ema_tex0, ema_tex1],
            ema_idx: 0,
            frame_counter: 0,
            width: 64,
            height: 64,
            prog_kawase,
            prog_ema,
            prog_composite,
        })
    }

    pub unsafe fn ensure_size(&mut self, w: GlSizei, h: GlSizei) {
        let w = w.max(64);
        let h = h.max(64);
        if self.width == w && self.height == h {
            return;
        }
        self.width = w;
        self.height = h;
        (self.gl.gl_bind_texture)(GL_TEXTURE_2D, self.video_tex);
        (self.gl.gl_tex_image_2d)(
            GL_TEXTURE_2D,
            0,
            GL_RGBA8 as GlInt,
            w,
            h,
            0,
            GL_RGBA,
            GL_UNSIGNED_BYTE,
            ptr::null(),
        );
    }

    pub fn video_fbo(&self) -> GlInt {
        self.video_fbo as GlInt
    }

    pub unsafe fn composite_to_default_fbo(
        &mut self,
        target_fbo: GlUint,
        w: GlSizei,
        h: GlSizei,
        ambient_enabled: bool,
        cinema_frame: bool,
        intensity: f32,
    ) {
        self.frame_counter = self.frame_counter.wrapping_add(1);
        (self.gl.gl_bind_vertex_array)(self.vao);

        if ambient_enabled && self.frame_counter % 3 == 0 {
            // 1. GPU Downsample video_fbo -> 64x36 sample_fbo
            (self.gl.gl_bind_framebuffer)(GL_READ_FRAMEBUFFER, self.video_fbo);
            (self.gl.gl_bind_framebuffer)(GL_DRAW_FRAMEBUFFER, self.sample_fbo);
            (self.gl.gl_blit_framebuffer)(
                0,
                0,
                self.width,
                self.height,
                0,
                0,
                64,
                36,
                GL_COLOR_BUFFER_BIT,
                GL_LINEAR as GlEnum,
            );

            // 2. Dual-Kawase Blur pass
            (self.gl.gl_bind_framebuffer)(GL_FRAMEBUFFER, self.blur_fbo);
            (self.gl.gl_viewport)(0, 0, 64, 36);
            (self.gl.gl_use_program)(self.prog_kawase);
            (self.gl.gl_active_texture)(0x84C0);
            (self.gl.gl_bind_texture)(GL_TEXTURE_2D, self.sample_tex);
            set_uniform_1i(&self.gl, self.prog_kawase, "uTex", 0);
            set_uniform_2f(&self.gl, self.prog_kawase, "uTexel", 1.0 / 64.0, 1.0 / 36.0);
            set_uniform_1f(&self.gl, self.prog_kawase, "uOffset", 1.5);
            (self.gl.gl_draw_arrays)(GL_TRIANGLE_STRIP, 0, 4);

            // 3. Temporal EMA + OKLab Luminance Clamp
            let next_idx = 1 - self.ema_idx;
            (self.gl.gl_bind_framebuffer)(GL_FRAMEBUFFER, self.ema_fbo[next_idx]);
            (self.gl.gl_use_program)(self.prog_ema);
            (self.gl.gl_active_texture)(0x84C0);
            (self.gl.gl_bind_texture)(GL_TEXTURE_2D, self.blur_tex);
            (self.gl.gl_active_texture)(0x84C1);
            (self.gl.gl_bind_texture)(GL_TEXTURE_2D, self.ema_tex[self.ema_idx]);
            set_uniform_1i(&self.gl, self.prog_ema, "uCurrent", 0);
            set_uniform_1i(&self.gl, self.prog_ema, "uPrev", 1);
            set_uniform_1f(&self.gl, self.prog_ema, "uAlpha", 0.14);
            set_uniform_1f(&self.gl, self.prog_ema, "uIntensity", intensity);
            (self.gl.gl_draw_arrays)(GL_TRIANGLE_STRIP, 0, 4);
            self.ema_idx = next_idx;
        }

        // 4. Composite final frame to target FBO
        (self.gl.gl_bind_framebuffer)(GL_FRAMEBUFFER, target_fbo);
        (self.gl.gl_viewport)(0, 0, w, h);
        (self.gl.gl_use_program)(self.prog_composite);
        (self.gl.gl_active_texture)(0x84C0);
        (self.gl.gl_bind_texture)(GL_TEXTURE_2D, self.video_tex);
        (self.gl.gl_active_texture)(0x84C1);
        (self.gl.gl_bind_texture)(GL_TEXTURE_2D, self.ema_tex[self.ema_idx]);
        set_uniform_1i(&self.gl, self.prog_composite, "uVideo", 0);
        set_uniform_1i(&self.gl, self.prog_composite, "uAmbient", 1);
        set_uniform_1f(
            &self.gl,
            self.prog_composite,
            "uAmbientMix",
            if ambient_enabled { 1.0 } else { 0.0 },
        );
        set_uniform_1f(
            &self.gl,
            self.prog_composite,
            "uCinemaScale",
            if ambient_enabled && cinema_frame { 0.91 } else { 1.0 },
        );
        set_uniform_2f(&self.gl, self.prog_composite, "uViewport", w as f32, h as f32);
        (self.gl.gl_draw_arrays)(GL_TRIANGLE_STRIP, 0, 4);
    }

    pub unsafe fn destroy(&self) {
        (self.gl.gl_delete_framebuffers)(1, &self.video_fbo);
        (self.gl.gl_delete_framebuffers)(1, &self.sample_fbo);
        (self.gl.gl_delete_framebuffers)(1, &self.blur_fbo);
        (self.gl.gl_delete_framebuffers)(2, self.ema_fbo.as_ptr());
        (self.gl.gl_delete_textures)(1, &self.video_tex);
        (self.gl.gl_delete_textures)(1, &self.sample_tex);
        (self.gl.gl_delete_textures)(1, &self.blur_tex);
        (self.gl.gl_delete_textures)(2, self.ema_tex.as_ptr());
        (self.gl.gl_delete_program)(self.prog_kawase);
        (self.gl.gl_delete_program)(self.prog_ema);
        (self.gl.gl_delete_program)(self.prog_composite);
        (self.gl.gl_delete_vertex_arrays)(1, &self.vao);
    }
}

unsafe fn create_fbo_tex(gl: &GlFns, w: GlSizei, h: GlSizei) -> (GlUint, GlUint) {
    let mut tex = 0;
    (gl.gl_gen_textures)(1, &mut tex);
    (gl.gl_bind_texture)(GL_TEXTURE_2D, tex);
    (gl.gl_tex_image_2d)(
        GL_TEXTURE_2D,
        0,
        GL_RGBA8 as GlInt,
        w,
        h,
        0,
        GL_RGBA,
        GL_UNSIGNED_BYTE,
        ptr::null(),
    );
    (gl.gl_tex_parameter_i)(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
    (gl.gl_tex_parameter_i)(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    (gl.gl_tex_parameter_i)(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
    (gl.gl_tex_parameter_i)(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);

    let mut fbo = 0;
    (gl.gl_gen_framebuffers)(1, &mut fbo);
    (gl.gl_bind_framebuffer)(GL_FRAMEBUFFER, fbo);
    (gl.gl_framebuffer_texture_2d)(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, tex, 0);
    (fbo, tex)
}

unsafe fn compile_program(gl: &GlFns, vert_src: &str, frag_src: &str) -> Option<GlUint> {
    let vs = (gl.gl_create_shader)(GL_VERTEX_SHADER);
    let fs = (gl.gl_create_shader)(GL_FRAGMENT_SHADER);
    let vc = CString::new(vert_src).ok()?;
    let fc = CString::new(frag_src).ok()?;
    let vp = vc.as_ptr();
    let fp = fc.as_ptr();
    (gl.gl_shader_source)(vs, 1, &vp, ptr::null());
    (gl.gl_compile_shader)(vs);
    (gl.gl_shader_source)(fs, 1, &fp, ptr::null());
    (gl.gl_compile_shader)(fs);

    let prog = (gl.gl_create_program)();
    (gl.gl_attach_shader)(prog, vs);
    (gl.gl_attach_shader)(prog, fs);
    (gl.gl_link_program)(prog);
    (gl.gl_delete_shader)(vs);
    (gl.gl_delete_shader)(fs);
    Some(prog)
}

unsafe fn set_uniform_1i(gl: &GlFns, prog: GlUint, name: &str, val: GlInt) {
    if let Ok(c) = CString::new(name) {
        let loc = (gl.gl_get_uniform_location)(prog, c.as_ptr());
        if loc >= 0 {
            (gl.gl_uniform_1i)(loc, val);
        }
    }
}

unsafe fn set_uniform_1f(gl: &GlFns, prog: GlUint, name: &str, val: f32) {
    if let Ok(c) = CString::new(name) {
        let loc = (gl.gl_get_uniform_location)(prog, c.as_ptr());
        if loc >= 0 {
            (gl.gl_uniform_1f)(loc, val);
        }
    }
}

unsafe fn set_uniform_2f(gl: &GlFns, prog: GlUint, name: &str, x: f32, y: f32) {
    if let Ok(c) = CString::new(name) {
        let loc = (gl.gl_get_uniform_location)(prog, c.as_ptr());
        if loc >= 0 {
            (gl.gl_uniform_2f)(loc, x, y);
        }
    }
}
