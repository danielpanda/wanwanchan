//! macOS Game Mode detection + effective always-on-top.
//!
//! Apple has no public Game Mode API. We poll the Darwin notification
//! `com.apple.system.game_mode_status_changed` (same signal used by other
//! desktop utilities). Non-zero state means Game Mode is active.
//!
//! shortcut: unofficial notify name — if Apple renames it, auto-detect stops
//! working; manual Game Mode toggle still works.

use crate::settings::{bool_of, SettingsStore};
use serde_json::Value;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Manager};

static SYSTEM_GAME_MODE: AtomicBool = AtomicBool::new(false);

pub fn system_active() -> bool {
    SYSTEM_GAME_MODE.load(Ordering::Relaxed)
}

fn game_mode_active(s: &Value, system: bool) -> bool {
    bool_of(s, "gameMode", false) || (bool_of(s, "autoGameMode", true) && system)
}

/// Always-on-top should be off while Game Mode is active (manual or auto).
pub fn effective_on_top(s: &Value) -> bool {
    bool_of(s, "alwaysOnTop", true) && !game_mode_active(s, system_active())
}

/// Re-apply window level when system Game Mode flips.
pub fn on_system_changed(app: &AppHandle) {
    let s = app.state::<SettingsStore>().get();
    if !bool_of(&s, "autoGameMode", true) {
        return;
    }
    let app = app.clone();
    let _ = app.clone().run_on_main_thread(move || {
        let s = app.state::<SettingsStore>().get();
        crate::apply_on_top(&app, &s);
    });
}

pub fn start(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    mac::start(app.clone());
    #[cfg(not(target_os = "macos"))]
    let _ = app;
}

#[cfg(target_os = "macos")]
mod mac {
    use super::*;
    use std::ffi::CString;
    use std::os::raw::{c_char, c_int};
    use std::thread;
    use std::time::Duration;

    #[link(name = "System")]
    extern "C" {
        fn notify_register_check(name: *const c_char, out_token: *mut c_int) -> u32;
        fn notify_check(token: c_int, check: *mut c_int) -> u32;
        fn notify_get_state(token: c_int, state: *mut u64) -> u32;
    }

    const NOTIFY_STATUS_OK: u32 = 0;
    const NAME: &str = "com.apple.system.game_mode_status_changed";

    fn read_active(token: c_int) -> Option<bool> {
        let mut state: u64 = 0;
        if unsafe { notify_get_state(token, &mut state) } != NOTIFY_STATUS_OK {
            return None;
        }
        Some(state != 0)
    }

    pub fn start(app: AppHandle) {
        thread::spawn(move || {
            let Ok(name) = CString::new(NAME) else { return };
            let mut token: c_int = -1;
            if unsafe { notify_register_check(name.as_ptr(), &mut token) } != NOTIFY_STATUS_OK {
                return;
            }

            // Initial read, then poll — Game Mode flips are rare; 1.5s is fine.
            if let Some(active) = read_active(token) {
                SYSTEM_GAME_MODE.store(active, Ordering::SeqCst);
                if active {
                    on_system_changed(&app);
                }
            }

            loop {
                thread::sleep(Duration::from_millis(1500));
                let mut check: c_int = 0;
                if unsafe { notify_check(token, &mut check) } != NOTIFY_STATUS_OK {
                    continue;
                }
                if check == 0 {
                    continue;
                }
                let Some(active) = read_active(token) else { continue };
                let prev = SYSTEM_GAME_MODE.swap(active, Ordering::SeqCst);
                if prev != active {
                    on_system_changed(&app);
                }
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn on_top(s: &Value, system: bool) -> bool {
        bool_of(s, "alwaysOnTop", true) && !game_mode_active(s, system)
    }

    #[test]
    fn on_top_off_when_manual_game_mode() {
        let s = json!({"alwaysOnTop": true, "gameMode": true, "autoGameMode": true});
        assert!(!on_top(&s, false));
    }

    #[test]
    fn on_top_follows_always_on_top_when_idle() {
        let s = json!({"alwaysOnTop": true, "gameMode": false, "autoGameMode": true});
        assert!(on_top(&s, false));
        let s = json!({"alwaysOnTop": false, "gameMode": false, "autoGameMode": true});
        assert!(!on_top(&s, false));
    }

    #[test]
    fn auto_game_mode_drops_on_top() {
        let s = json!({"alwaysOnTop": true, "gameMode": false, "autoGameMode": true});
        assert!(!on_top(&s, true));
        let s = json!({"alwaysOnTop": true, "gameMode": false, "autoGameMode": false});
        assert!(on_top(&s, true));
    }
}
