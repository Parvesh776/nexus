use std::collections::HashMap;
use std::process::Stdio;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::Command;
use tokio::sync::Mutex;

pub struct McpState(pub Arc<Mutex<HashMap<String, McpProcess>>>);

pub struct McpProcess {
    pub stdin: tokio::process::ChildStdin,
    pub pid: Option<u32>,
}

#[tauri::command]
pub async fn mcp_spawn(
    app: AppHandle,
    state: State<'_, McpState>,
    id: String,
    command: String,
    args: Vec<String>,
    env: Option<HashMap<String, String>>,
) -> Result<u32, String> {
    // Kill existing process with same ID if any
    {
        let mut map = state.0.lock().await;
        map.remove(&id);
    }

    let mut cmd = Command::new(&command);
    cmd.args(&args)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    if let Some(env_vars) = env {
        for (k, v) in env_vars {
            cmd.env(k, v);
        }
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to spawn '{}': {}", command, e))?;

    let pid = child.id().unwrap_or(0);
    let stdin = child.stdin.take().ok_or("Failed to get stdin")?;
    let stdout = child.stdout.take().ok_or("Failed to get stdout")?;
    let stderr = child.stderr.take().ok_or("Failed to get stderr")?;

    // Store process stdin
    {
        let mut map = state.0.lock().await;
        map.insert(id.clone(), McpProcess { stdin, pid: Some(pid) });
    }

    // Background: read stdout line by line, emit events
    let app_out = app.clone();
    let id_out = id.clone();
    tokio::spawn(async move {
        let mut lines = BufReader::new(stdout).lines();
        while let Ok(Some(line)) = lines.next_line().await {
            let _ = app_out.emit(&format!("mcp-stdout:{}", id_out), line);
        }
        let _ = app_out.emit(&format!("mcp-exit:{}", id_out), ());
    });

    // Background: read stderr, emit events
    let app_err = app.clone();
    let id_err = id.clone();
    tokio::spawn(async move {
        let mut lines = BufReader::new(stderr).lines();
        while let Ok(Some(line)) = lines.next_line().await {
            let _ = app_err.emit(&format!("mcp-stderr:{}", id_err), line);
        }
    });

    // Reap child in background
    tokio::spawn(async move { let _ = child.wait().await; });

    Ok(pid)
}

#[tauri::command]
pub async fn mcp_write(
    state: State<'_, McpState>,
    id: String,
    data: String,
) -> Result<(), String> {
    let mut map = state.0.lock().await;
    let process = map
        .get_mut(&id)
        .ok_or_else(|| format!("MCP process '{}' not found", id))?;

    process
        .stdin
        .write_all(data.as_bytes())
        .await
        .map_err(|e| format!("Write failed: {}", e))?;

    process
        .stdin
        .write_all(b"\n")
        .await
        .map_err(|e| format!("Newline write failed: {}", e))?;

    process
        .stdin
        .flush()
        .await
        .map_err(|e| format!("Flush failed: {}", e))?;

    Ok(())
}

#[tauri::command]
pub async fn mcp_kill(
    state: State<'_, McpState>,
    id: String,
) -> Result<(), String> {
    let mut map = state.0.lock().await;
    if let Some(process) = map.remove(&id) {
        if let Some(pid) = process.pid {
            // Force-kill by PID on Windows
            #[cfg(target_os = "windows")]
            {
                let _ = Command::new("taskkill")
                    .args(["/PID", &pid.to_string(), "/F"])
                    .spawn();
            }
            #[cfg(not(target_os = "windows"))]
            {
                let _ = Command::new("kill")
                    .args(["-9", &pid.to_string()])
                    .spawn();
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn mcp_list(state: State<'_, McpState>) -> Result<Vec<String>, String> {
    let map = state.0.lock().await;
    Ok(map.keys().cloned().collect())
}
