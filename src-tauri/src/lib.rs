pub mod compositor;
pub mod error;
pub mod mpv;
pub mod services;

use crate::compositor::AmbientConfig;
use crate::error::{YumekoError, YumekoResult};
use crate::mpv::controller::{EngineEvent, MpvController};
use crate::services::charset::ensure_utf8_subtitle;
use crate::services::playlist_scanner::{scan_sibling_episodes, PlaylistItem};
use crate::services::thumbnail_worker::ThumbnailWorker;
use crate::services::watch_progress::{
    compute_file_fingerprint, WatchHistoryEntry, WatchProgressStore,
};
use parking_lot::Mutex;
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Arc;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State, WebviewWindow};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeCapabilities {
    pub has_native_mpv: bool,
    pub mpv_path: Option<String>,
    pub mpv_version: Option<String>,
    pub os: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenMediaResult {
    pub fingerprint: Option<String>,
    pub resume_entry: Option<WatchHistoryEntry>,
    pub playlist: Vec<PlaylistItem>,
}

pub struct AppState {
    pub mpv: Option<Arc<MpvController>>,
    pub ambient: Arc<Mutex<AmbientConfig>>,
    pub channel: Arc<Mutex<Option<Channel<EngineEvent>>>>,
    pub history: Mutex<Option<WatchProgressStore>>,
    pub thumbnails: ThumbnailWorker,
    pub current_file: Mutex<Option<(String, String)>>, // (path, fingerprint)
    pub night_mode: Mutex<bool>,
}

impl AppState {
    fn require_mpv(&self) -> YumekoResult<&Arc<MpvController>> {
        self.mpv
            .as_ref()
            .ok_or_else(|| YumekoError::MpvLoad("libmpv is not loaded on this host".into()))
    }
}

#[tauri::command]
fn get_runtime_capabilities(state: State<'_, AppState>) -> RuntimeCapabilities {
    if let Some(mpv) = &state.mpv {
        let (path, (maj, min)) = mpv.lib_info();
        RuntimeCapabilities {
            has_native_mpv: true,
            mpv_path: Some(path),
            mpv_version: Some(format!("{maj}.{min}")),
            os: std::env::consts::OS.to_string(),
        }
    } else {
        RuntimeCapabilities {
            has_native_mpv: false,
            mpv_path: None,
            mpv_version: None,
            os: std::env::consts::OS.to_string(),
        }
    }
}

#[tauri::command]
fn attach_telemetry_channel(
    window: WebviewWindow,
    channel: Channel<EngineEvent>,
    state: State<'_, AppState>,
) -> YumekoResult<()> {
    *state.channel.lock() = Some(channel);

    #[cfg(target_os = "macos")]
    if let Some(mpv) = &state.mpv {
        static ATTACHED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
        if !ATTACHED.swap(true, std::sync::atomic::Ordering::SeqCst) {
            compositor::macos::attach_surface(&window, Arc::clone(mpv), Arc::clone(&state.ambient));
        }
    }
    let _ = window;
    Ok(())
}

#[tauri::command]
fn mpv_open_media(path: String, state: State<'_, AppState>) -> YumekoResult<OpenMediaResult> {
    let mpv = state.require_mpv()?;
    let pb = PathBuf::from(&path);
    let is_local = pb.exists() && pb.is_file();

    let (fingerprint, resume_entry, playlist) = if is_local {
        let fp = compute_file_fingerprint(&pb).ok();
        let resume = fp.as_ref().and_then(|f| {
            state
                .history
                .lock()
                .as_ref()
                .and_then(|h| h.load_all().into_iter().find(|e| &e.fingerprint == f && !e.completed))
        });
        let pl = scan_sibling_episodes(&pb);
        (fp, resume, pl)
    } else {
        (None, None, Vec::new())
    };

    *state.current_file.lock() = fingerprint
        .as_ref()
        .map(|fp| (path.clone(), fp.clone()));

    mpv.load_file(&path)?;
    compositor::set_sleep_inhibited(true);

    if let Some(ref entry) = resume_entry {
        if entry.position_sec > 5.0 {
            let _ = mpv.set_property_f64("time-pos", entry.position_sec);
        }
        if let Some(aid) = entry.aid {
            let _ = mpv.set_property_i64("aid", aid);
        }
        if let Some(sid) = entry.sid {
            let _ = mpv.set_property_i64("sid", sid);
        }
        if let Some(ssid) = entry.secondary_sid {
            let _ = mpv.set_property_i64("secondary-sid", ssid);
        }
        if entry.sub_delay_sec.abs() > 0.001 {
            let _ = mpv.set_property_f64("sub-delay", entry.sub_delay_sec);
        }
        let _ = mpv.set_night_mode(entry.night_mode);
        *state.night_mode.lock() = entry.night_mode;
    }

    Ok(OpenMediaResult {
        fingerprint,
        resume_entry,
        playlist,
    })
}

#[tauri::command]
fn mpv_set_paused(paused: bool, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    mpv.set_property_flag("pause", paused)?;
    compositor::set_sleep_inhibited(!paused);
    Ok(())
}

#[tauri::command]
fn mpv_seek(position_sec: f64, exact: bool, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    let mode = if exact { "absolute+exact" } else { "absolute" };
    mpv.command(&["seek", &format!("{position_sec:.3}"), mode])
}

#[tauri::command]
fn mpv_seek_relative(delta_sec: f64, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    mpv.command(&["seek", &format!("{delta_sec:.3}"), "relative"])
}

#[tauri::command]
fn mpv_frame_step(forward: bool, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    if forward {
        mpv.command(&["frame-step"])
    } else {
        mpv.command(&["frame-back-step"])
    }
}

#[tauri::command]
fn mpv_set_volume(volume: f64, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    mpv.set_property_f64("volume", volume.clamp(0.0, 150.0))
}

#[tauri::command]
fn mpv_set_mute(muted: bool, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    mpv.set_property_flag("mute", muted)
}

#[tauri::command]
fn mpv_set_speed(speed: f64, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    mpv.set_property_f64("speed", speed.clamp(0.25, 4.0))
}

#[tauri::command]
fn mpv_set_audio_track(aid: i64, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    mpv.set_property_i64("aid", aid)
}

#[tauri::command]
fn mpv_set_subtitle_track(sid: Option<i64>, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    match sid {
        Some(id) => mpv.set_property_i64("sid", id),
        None => mpv.set_property_string("sid", "no"),
    }
}

#[tauri::command]
fn mpv_set_secondary_subtitle_track(
    sid: Option<i64>,
    state: State<'_, AppState>,
) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    match sid {
        Some(id) => mpv.set_property_i64("secondary-sid", id),
        None => mpv.set_property_string("secondary-sid", "no"),
    }
}

#[tauri::command]
fn mpv_add_external_subtitle(path: String, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    let utf8_path = ensure_utf8_subtitle(&PathBuf::from(&path))?;
    mpv.add_external_subtitle(&utf8_path.to_string_lossy())
}

#[tauri::command]
fn mpv_set_sub_delay(delay_sec: f64, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    mpv.set_property_f64("sub-delay", delay_sec)
}

#[tauri::command]
fn mpv_set_night_mode(enabled: bool, state: State<'_, AppState>) -> YumekoResult<()> {
    let mpv = state.require_mpv()?;
    mpv.set_night_mode(enabled)?;
    *state.night_mode.lock() = enabled;
    Ok(())
}

#[tauri::command]
fn set_ambient_config(config: AmbientConfig, state: State<'_, AppState>) {
    *state.ambient.lock() = config;
}

#[tauri::command]
fn get_hover_thumbnail(path: String, timestamp_sec: f64, state: State<'_, AppState>) -> Option<String> {
    let pb = PathBuf::from(&path);
    if !pb.exists() {
        return None;
    }
    state.thumbnails.get_thumbnail(&pb, timestamp_sec)
}

#[tauri::command]
fn save_watch_progress(entry: WatchHistoryEntry, state: State<'_, AppState>) -> YumekoResult<()> {
    if let Some(store) = state.history.lock().as_ref() {
        store.upsert(entry)?;
    }
    Ok(())
}

#[tauri::command]
fn get_watch_history(state: State<'_, AppState>) -> Vec<WatchHistoryEntry> {
    state
        .history
        .lock()
        .as_ref()
        .map(|s| s.load_all())
        .unwrap_or_default()
}

#[tauri::command]
fn remove_watch_history(fingerprint: String, state: State<'_, AppState>) -> YumekoResult<()> {
    if let Some(store) = state.history.lock().as_ref() {
        store.remove(&fingerprint)?;
    }
    Ok(())
}

#[tauri::command]
fn set_ui_idle_state(window: WebviewWindow, idle: bool) {
    compositor::set_traffic_lights_visible(&window, !idle);
    let _ = window.set_cursor_visible(!idle);
}

#[tauri::command]
fn take_screenshot(with_subtitles: bool, app: AppHandle, state: State<'_, AppState>) -> YumekoResult<String> {
    let mpv = state.require_mpv()?;
    let dir = app
        .path()
        .picture_dir()
        .unwrap_or_else(|_| std::env::temp_dir())
        .join("Yumeko Screenshots");
    std::fs::create_dir_all(&dir)?;
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let out = dir.join(format!("yumeko-{ts}.png"));
    let mode = if with_subtitles { "subtitles" } else { "video" };
    mpv.command(&["screenshot-to-file", &out.to_string_lossy(), mode])?;
    Ok(out.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let _ = tracing_subscriber::fmt()
        .with_env_filter("yumeko_video_player_lib=info")
        .try_init();

    let channel: Arc<Mutex<Option<Channel<EngineEvent>>>> = Arc::new(Mutex::new(None));
    let channel_for_mpv = Arc::clone(&channel);

    let mpv = MpvController::new(move |ev| {
        if let Some(ch) = channel_for_mpv.lock().as_ref() {
            let _ = ch.send(ev);
        }
    })
    .ok()
    .map(Arc::new);

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_data = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::env::temp_dir().join("yumeko-player"));
            let store = WatchProgressStore::new(&app_data).ok();
            let state = app.state::<AppState>();
            *state.history.lock() = store;
            Ok(())
        })
        .manage(AppState {
            mpv,
            ambient: Arc::new(Mutex::new(AmbientConfig::default())),
            channel,
            history: Mutex::new(None),
            thumbnails: ThumbnailWorker::new(),
            current_file: Mutex::new(None),
            night_mode: Mutex::new(false),
        })
        .invoke_handler(tauri::generate_handler![
            get_runtime_capabilities,
            attach_telemetry_channel,
            mpv_open_media,
            mpv_set_paused,
            mpv_seek,
            mpv_seek_relative,
            mpv_frame_step,
            mpv_set_volume,
            mpv_set_mute,
            mpv_set_speed,
            mpv_set_audio_track,
            mpv_set_subtitle_track,
            mpv_set_secondary_subtitle_track,
            mpv_add_external_subtitle,
            mpv_set_sub_delay,
            mpv_set_night_mode,
            set_ambient_config,
            get_hover_thumbnail,
            save_watch_progress,
            get_watch_history,
            remove_watch_history,
            set_ui_idle_state,
            take_screenshot,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Yumeko Video Player V2.0");
}
