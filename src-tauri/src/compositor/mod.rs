pub mod gl_pipeline;

#[cfg(target_os = "macos")]
pub mod macos;

#[cfg(target_os = "windows")]
pub mod windows;

#[cfg(target_os = "linux")]
pub mod linux;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AmbientConfig {
    pub enabled: bool,
    pub style: AmbientStyle,
    pub intensity: f32,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum AmbientStyle {
    Cinema,
    Letterbox,
}

impl Default for AmbientConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            style: AmbientStyle::Cinema,
            intensity: 1.0,
        }
    }
}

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
