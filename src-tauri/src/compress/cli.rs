use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{Emitter, AppHandle};
use std::io::{BufRead, BufReader};
#[cfg(windows)]
use std::os::windows::process::CommandExt;

use std::path::PathBuf;

pub fn run_cli_compress(
    app: &AppHandle,
    exe_path: &str,
    args: Vec<String>,
    work_dir: Option<PathBuf>,
    cancel_flag: Arc<AtomicBool>,
) -> Result<(), String> {
    
    let mut cmd = Command::new(exe_path);
    cmd.args(&args);
    if let Some(dir) = work_dir {
        cmd.current_dir(dir);
    }
    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());
    
    #[cfg(windows)]
    cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW

    let mut child = cmd.spawn().map_err(|e| format!("Failed to spawn {}: {}", exe_path, e))?;
    
    let stdout = child.stdout.take().ok_or("Failed to open stdout")?;
    let stderr = child.stderr.take().ok_or("Failed to open stderr")?;

    let app_clone = app.clone();
    let app_clone2 = app.clone();

    // Stream stdout
    std::thread::spawn(move || {
        let reader = BufReader::new(stdout);
        for line in reader.lines() {
            if let Ok(l) = line {
                app_clone.emit("ziplift://log", l).ok();
            }
        }
    });

    // Stream stderr
    std::thread::spawn(move || {
        let reader = BufReader::new(stderr);
        for line in reader.lines() {
            if let Ok(l) = line {
                app_clone2.emit("ziplift://log", format!("STDERR: {}", l)).ok();
            }
        }
    });

    // Loop to check cancel status while waiting
    loop {
        if cancel_flag.load(Ordering::Relaxed) {
            let _ = child.kill();
            return Err("Cancelled".to_string());
        }
        
        match child.try_wait() {
            Ok(Some(status)) => {
                if status.success() {
                    return Ok(());
                } else {
                    return Err(format!("Process exited with code {}", status));
                }
            }
            Ok(None) => {
                std::thread::sleep(std::time::Duration::from_millis(100));
            }
            Err(e) => return Err(e.to_string()),
        }
    }
}
