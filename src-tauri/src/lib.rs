mod commands;
use commands::mcp::{McpState, mcp_spawn, mcp_write, mcp_kill, mcp_list};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::Mutex;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_sql::Builder::new().build())
    .plugin(tauri_plugin_shell::init())
    .manage(McpState(Arc::new(Mutex::new(HashMap::new()))))
    .invoke_handler(tauri::generate_handler![
      mcp_spawn,
      mcp_write,
      mcp_kill,
      mcp_list,
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
