#[cfg(target_os = "macos")]
pub mod macos;

#[cfg(target_os = "windows")]
pub mod windows;

#[cfg(target_os = "linux")]
pub mod linux;

pub fn set_sleep_inhibited(inhibited: bool) {
    #[cfg(target_os = "macos")]
    macos::set_sleep_inhibited(inhibited);

    #[cfg(target_os = "windows")]
    windows::set_sleep_inhibited(inhibited);

    #[cfg(target_os = "linux")]
    linux::set_sleep_inhibited(inhibited);
}

pub fn set_traffic_lights_visible(_window: &tauri::WebviewWindow, _visible: bool) {
    #[cfg(target_os = "macos")]
    macos::set_traffic_lights_visible(_window, _visible);
}
