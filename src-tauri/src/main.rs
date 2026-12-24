// Hide the console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::PathBuf;

fn exe_dir() -> Option<PathBuf> {
    std::env::current_exe().ok()?.parent().map(|p| p.to_path_buf())
}

/// Folder that contains the exe: config.json and data live here (portable).
#[tauri::command]
fn app_dir() -> Result<String, String> {
    exe_dir().map(|p| p.to_string_lossy().to_string()).ok_or_else(|| "cannot locate the program folder".to_string())
}

/// A piece of Falcon BMS.exe (the program reads the version of the game from its headers: a few small pieces).
/// Only a file called "Falcon BMS.exe" and short pieces: the permission of the file plugin does not cover executables on purpose.
#[tauri::command]
fn read_exe_range(path: String, offset: u64, len: usize) -> Result<Vec<u8>, String> {
    use std::io::{Read, Seek, SeekFrom};
    let p = PathBuf::from(&path);
    let is_bms = p
        .file_name()
        .map(|n| n.to_string_lossy().eq_ignore_ascii_case("Falcon BMS.exe"))
        .unwrap_or(false);
    if !is_bms {
        return Err("only Falcon BMS.exe".to_string());
    }
    if len > 65536 || offset > 268_435_456 {
        return Err("piece too long".to_string());
    }
    let mut f = std::fs::File::open(&p).map_err(|e| e.to_string())?;
    f.seek(SeekFrom::Start(offset)).map_err(|e| e.to_string())?;
    let mut buf = vec![0u8; len];
    let n = f.read(&mut buf).map_err(|e| e.to_string())?;
    buf.truncate(n);
    Ok(buf)
}

/// Pieces of the height map of a theater (HeightMap.raw, about 2 GB), [[offset, length], ...], in one exchange with the page. Through the file plugin each
/// piece takes two exchanges (a seek and a read), and an attack or a route has hundreds of pieces of 2 bytes. Only a .raw file, and not too much at a time.
/// The answer: the length read of each piece (4 bytes, little-endian; short at the end of the file), then the pieces one after the other.
#[tauri::command(async)]
fn read_ranges(path: String, spans: Vec<(u64, u32)>) -> Result<tauri::ipc::Response, String> {
    ranges(&path, &spans).map(tauri::ipc::Response::new)
}

const RANGES_MAX: usize = 100_000; // pieces in one call
const RANGES_BYTES: u64 = 16_777_216; // bytes in one call (the page splits a longer list: platform/desktop.js)

fn ranges(path: &str, spans: &[(u64, u32)]) -> Result<Vec<u8>, String> {
    use std::io::{ErrorKind, Read, Seek, SeekFrom};
    let p = PathBuf::from(path);
    if !p.extension().map(|e| e.eq_ignore_ascii_case("raw")).unwrap_or(false) {
        return Err("only a .raw file".to_string());
    }
    let total: u64 = spans.iter().map(|s| u64::from(s.1)).sum();
    if spans.len() > RANGES_MAX || total > RANGES_BYTES {
        return Err("too much in one go".to_string());
    }
    let mut f = std::fs::File::open(&p).map_err(|e| e.to_string())?;
    let mut out = vec![0u8; spans.len() * 4];
    out.reserve(total as usize);
    for (i, &(off, len)) in spans.iter().enumerate() {
        let at = out.len();
        out.resize(at + len as usize, 0);
        f.seek(SeekFrom::Start(off)).map_err(|e| e.to_string())?;
        let mut n = 0;
        while n < len as usize {
            match f.read(&mut out[at + n..]) {
                Ok(0) => break,
                Ok(k) => n += k,
                Err(e) if e.kind() == ErrorKind::Interrupted => {}
                Err(e) => return Err(e.to_string()),
            }
        }
        out.truncate(at + n);
        out[i * 4..i * 4 + 4].copy_from_slice(&(n as u32).to_le_bytes());
    }
    Ok(out)
}

/// OpenKneeboard: only where it is, nothing else. `settings` is its settings folder when it is installed (the SettingsPath it writes in the
/// registry at start, else Saved Games\OpenKneeboard), `saved` the Saved Games folder of the user (where the pages are written by default).
/// Returned as [settings, saved].
#[tauri::command]
fn find_okb() -> (Option<String>, Option<String>) {
    let saved = std::env::var("USERPROFILE").ok().map(|h| PathBuf::from(h).join("Saved Games")).filter(|p| p.is_dir());
    let mut settings: Option<String> = None;
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let out = std::process::Command::new("reg")
            .args(["query", r"HKCU\Software\Fred Emmott\OpenKneeboard", "/v", "SettingsPath"])
            .creation_flags(0x08000000) // no console window
            .output();
        if let Ok(o) = out {
            let text = String::from_utf8_lossy(&o.stdout).to_string();
            for line in text.lines() {
                if let Some(pos) = line.find("REG_SZ") {
                    let v = line[pos + 6..].trim().trim_end_matches('\\').to_string();
                    if !v.is_empty() && PathBuf::from(&v).is_dir() {
                        settings = Some(v);
                    }
                }
            }
        }
    }
    if settings.is_none() {
        settings = saved.as_ref().map(|s| s.join("OpenKneeboard")).filter(|p| p.is_dir()).map(|p| p.to_string_lossy().to_string());
    }
    (settings, saved.map(|p| p.to_string_lossy().to_string()))
}

/// Looks for a Falcon BMS installation: first the installer's registry entry, then the usual folders.
/// Returns the folder that contains "Data" (e.g. C:\Falcon BMS 4.38), or nothing.
#[tauri::command]
fn detect_bms() -> Option<String> {
    let valid = |p: &str| {
        let d = PathBuf::from(p.trim());
        !p.trim().is_empty() && d.join("Data").is_dir() && d.join("Data").join("Campaign").is_dir()
    };
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        for key in [
            r"HKLM\SOFTWARE\WOW6432Node\Benchmark Sims\Falcon BMS 4.38",
            r"HKLM\SOFTWARE\Benchmark Sims\Falcon BMS 4.38",
            r"HKLM\SOFTWARE\WOW6432Node\Benchmark Sims\Falcon BMS 4.37",
        ] {
            let out = std::process::Command::new("reg")
                .args(["query", key, "/v", "baseDir"])
                .creation_flags(0x08000000) // no console window
                .output();
            if let Ok(o) = out {
                let text = String::from_utf8_lossy(&o.stdout).to_string();
                for line in text.lines() {
                    if let Some(pos) = line.find("REG_SZ") {
                        let v = line[pos + 6..].trim().trim_end_matches('\\').to_string();
                        if valid(&v) { return Some(v); }
                    }
                }
            }
        }
    }
    for drive in ["C", "D", "E", "F", "G"] {
        for sub in [
            r"Falcon BMS 4.38",
            r"Games\Falcon BMS 4.38",
            r"Program Files (x86)\Falcon BMS 4.38",
            r"Program Files\Falcon BMS 4.38",
            r"Program Files (x86)\Steam\steamapps\common\Falcon BMS",
            r"Falcon BMS",
        ] {
            let p = format!("{}:\\{}", drive, sub);
            if valid(&p) { return Some(p); }
        }
    }
    None
}

/// The folder can be written: created when missing, and a small file can be written there and removed again.
fn writable(dir: &std::path::Path) -> bool {
    if std::fs::create_dir_all(dir).is_err() {
        return false;
    }
    let probe = dir.join("write-test.tmp");
    let ok = std::fs::write(&probe, b"ok").is_ok();
    let _ = std::fs::remove_file(&probe);
    ok
}

fn main() {
    // Keep the web view's own data (cache, local storage) inside the program folder so that
    // deleting or moving the folder removes/moves everything. In a folder that cannot be written
    // (Program Files, a read-only folder) the web view could not start: it then keeps its data in
    // the user's own folder, and the program says at start that its folder cannot be written.
    if let Some(dir) = exe_dir() {
        let wv = dir.join("data").join("webview");
        if writable(&wv) {
            std::env::set_var("WEBVIEW2_USER_DATA_FOLDER", wv);
        }
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![app_dir, detect_bms, find_okb, read_exe_range, read_ranges])
        .run(tauri::generate_context!())
        .expect("error while running BMS Cards");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pieces_of_a_raw_file() {
        let dir = std::env::temp_dir().join(format!("bmscards-ranges-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let p = dir.join("HeightMap.RAW");
        let data: Vec<u8> = (0..1000u32).flat_map(|k| (k as u16).to_le_bytes()).collect();
        std::fs::write(&p, &data).unwrap();
        let path = p.to_string_lossy().to_string();
        // two pieces in the file, one that ends after it, one past its end, an empty one
        let r = ranges(&path, &[(10, 4), (0, 2), (1996, 100), (5000, 8), (6, 0)]).unwrap();
        let n: Vec<u32> = (0..5).map(|i| u32::from_le_bytes(r[i * 4..i * 4 + 4].try_into().unwrap())).collect();
        assert_eq!(n, [4, 2, 4, 0, 0]);
        let mut want = data[10..14].to_vec();
        want.extend_from_slice(&data[0..2]);
        want.extend_from_slice(&data[1996..2000]);
        assert_eq!(&r[20..], &want[..]);
        assert!(ranges(&path, &[]).unwrap().is_empty());
        // only a .raw file, not too much, a file that is not there
        assert!(ranges(&path.replace("RAW", "ini"), &[(0, 2)]).is_err());
        assert!(ranges(&path, &[(0, 16_777_216), (0, 1)]).is_err());
        assert!(ranges(&dir.join("none.raw").to_string_lossy(), &[(0, 2)]).is_err());
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
