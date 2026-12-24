pub fn set_sleep_inhibited(inhibited: bool) {
    // On Wayland/X11, inhibition is typically handled via xdg-screensaver or D-Bus org.freedesktop.ScreenSaver
    let _ = inhibited;
}
