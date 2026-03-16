import Database from "@tauri-apps/plugin-sql";
import { runMigrations } from "./migrations";

let db: Database | null = null;

export async function getDb(): Promise<Database> {
  if (!db) {
    db = await Database.load("sqlite:nexus.db");
    await runMigrations(db);
  }
  return db;
}
