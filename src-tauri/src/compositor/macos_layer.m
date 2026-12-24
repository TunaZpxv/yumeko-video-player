#define GL_SILENCE_DEPRECATION 1
#import <Cocoa/Cocoa.h>
#import <QuartzCore/QuartzCore.h>
#import <OpenGL/OpenGL.h>
#import <OpenGL/gl3.h>
#import <IOKit/pwr_mgt/IOPMLib.h>
#include <dlfcn.h>

typedef void (*YumekoGlDrawCallback)(void *ctx, int fbo, int width, int height);
typedef void (*YumekoGlCleanupCallback)(void *ctx);

static IOPMAssertionID g_sleep_assertion = kIOPMNullAssertionID;
static void *g_opengl_fw = NULL;

void *yumeko_macos_get_gl_proc(void *ctx, const char *name) {
    (void)ctx;
    if (!g_opengl_fw) {
        g_opengl_fw = dlopen("/System/Library/Frameworks/OpenGL.framework/OpenGL", RTLD_LAZY);
    }
    if (!g_opengl_fw || !name) return NULL;
    return dlsym(g_opengl_fw, name);
}

@interface YumekoMpvLayer : CAOpenGLLayer
@property (nonatomic, assign) void *rustCtx;
@property (nonatomic, assign) YumekoGlDrawCallback drawCb;
@property (nonatomic, assign) YumekoGlCleanupCallback cleanupCb;
@end

@implementation YumekoMpvLayer

- (CGLPixelFormatObj)copyCGLPixelFormatForDisplayMask:(uint32_t)mask {
    (void)mask;
    CGLPixelFormatAttribute attrs[] = {
        kCGLPFAOpenGLProfile, (CGLPixelFormatAttribute)kCGLOGLPVersion_3_2_Core,
        kCGLPFAAccelerated,
        kCGLPFADoubleBuffer,
        kCGLPFAAllowOfflineRenderers,
        0
    };
    CGLPixelFormatObj pix = NULL;
    GLint npix = 0;
    CGLChoosePixelFormat(attrs, &pix, &npix);
    return pix;
}

- (BOOL)canDrawInCGLContext:(CGLContextObj)ctx
                pixelFormat:(CGLPixelFormatObj)pf
               forLayerTime:(CFTimeInterval)t
                displayTime:(const CVTimeStamp *)ts {
    (void)ctx; (void)pf; (void)t; (void)ts;
    return self.drawCb != NULL;
}

- (void)drawInCGLContext:(CGLContextObj)ctx
             pixelFormat:(CGLPixelFormatObj)pf
            forLayerTime:(CFTimeInterval)t
             displayTime:(const CVTimeStamp *)ts {
    (void)pf; (void)t; (void)ts;
    CGLSetCurrentContext(ctx);
    GLint fbo = 0;
    glGetIntegerv(GL_FRAMEBUFFER_BINDING, &fbo);
    CGFloat scale = self.contentsScale > 0 ? self.contentsScale : 1.0;
    int w = (int)(self.bounds.size.width * scale);
    int h = (int)(self.bounds.size.height * scale);
    if (self.drawCb && w > 0 && h > 0) {
        self.drawCb(self.rustCtx, (int)fbo, w, h);
    }
    [super drawInCGLContext:ctx pixelFormat:pf forLayerTime:t displayTime:ts];
}

- (void)dealloc {
    if (self.cleanupCb && self.rustCtx) {
        self.cleanupCb(self.rustCtx);
    }
}

@end

@interface YumekoVideoHostView : NSView
@property (nonatomic, strong) YumekoMpvLayer *mpvLayer;
@end

@implementation YumekoVideoHostView

- (NSView *)hitTest:(NSPoint)point {
    (void)point;
    // Let all pointer events pass through to the transparent WKWebView overlay
    return nil;
}

- (CALayer *)makeBackingLayer {
    return self.mpvLayer ?: [super makeBackingLayer];
}

@end

void *yumeko_macos_attach_video_layer(
    void *ns_window_ptr,
    void *rust_ctx,
    YumekoGlDrawCallback draw_cb,
    YumekoGlCleanupCallback cleanup_cb
) {
    if (!ns_window_ptr) return NULL;
    NSWindow *window = (__bridge NSWindow *)ns_window_ptr;
    NSView *contentView = [window contentView];
    if (!contentView) return NULL;

    YumekoMpvLayer *layer = [YumekoMpvLayer layer];
    layer.asynchronous = NO;
    layer.opaque = YES;
    layer.contentsScale = window.backingScaleFactor;
    layer.rustCtx = rust_ctx;
    layer.drawCb = draw_cb;
    layer.cleanupCb = cleanup_cb;

    YumekoVideoHostView *host = [[YumekoVideoHostView alloc] initWithFrame:contentView.bounds];
    host.mpvLayer = layer;
    host.wantsLayer = YES;
    host.layer = layer;
    host.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;

    NSView *firstSub = contentView.subviews.firstObject;
    if (firstSub) {
        [contentView addSubview:host positioned:NSWindowBelow relativeTo:firstSub];
    } else {
        [contentView addSubview:host];
    }

    return (__bridge_retained void *)layer;
}

void yumeko_macos_trigger_redraw(void *layer_ptr) {
    if (!layer_ptr) return;
    YumekoMpvLayer *layer = (__bridge YumekoMpvLayer *)layer_ptr;
    dispatch_async(dispatch_get_main_queue(), ^{
        [layer setNeedsDisplay];
    });
}

void yumeko_macos_set_traffic_lights_visible(void *ns_window_ptr, bool visible) {
    if (!ns_window_ptr) return;
    NSWindow *window = (__bridge NSWindow *)ns_window_ptr;
    dispatch_async(dispatch_get_main_queue(), ^{
        NSButton *closeBtn = [window standardWindowButton:NSWindowCloseButton];
        NSButton *minBtn = [window standardWindowButton:NSWindowMiniaturizeButton];
        NSButton *zoomBtn = [window standardWindowButton:NSWindowZoomButton];
        [NSAnimationContext runAnimationGroup:^(NSAnimationContext *ctx) {
            ctx.duration = visible ? 0.15 : 0.40;
            CGFloat alpha = visible ? 1.0 : 0.0;
            closeBtn.animator.alphaValue = alpha;
            minBtn.animator.alphaValue = alpha;
            zoomBtn.animator.alphaValue = alpha;
        }];
    });
}

void yumeko_macos_set_sleep_inhibited(bool inhibited) {
    if (inhibited) {
        if (g_sleep_assertion == kIOPMNullAssertionID) {
            IOPMAssertionCreateWithName(
                kIOPMAssertionTypePreventUserIdleDisplaySleep,
                kIOPMAssertionLevelOn,
                CFSTR("Yumeko Video Player V2.0 Active Playback"),
                &g_sleep_assertion
            );
        }
    } else {
        if (g_sleep_assertion != kIOPMNullAssertionID) {
            IOPMAssertionRelease(g_sleep_assertion);
            g_sleep_assertion = kIOPMNullAssertionID;
        }
    }
}
