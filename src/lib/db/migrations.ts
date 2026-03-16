import type Database from "@tauri-apps/plugin-sql";

const MIGRATIONS = [
  {
    version: 1,
    description: "Phase 1 - Foundation tables",
    sql: `
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        llm_provider_id TEXT,
        active_model TEXT,
        active_tool_profile_id TEXT,
        active_knowledge_ids TEXT
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK(role IN ('user','assistant','system','tool')),
        content TEXT NOT NULL,
        tool_calls TEXT,
        tool_call_id TEXT,
        created_at INTEGER NOT NULL,
        token_count INTEGER
      );

      CREATE INDEX IF NOT EXISTS idx_messages_conversation
        ON messages(conversation_id, created_at);

      CREATE TABLE IF NOT EXISTS llm_providers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        base_url TEXT,
        api_key_encrypted TEXT,
        models TEXT NOT NULL DEFAULT '[]',
        active_model TEXT,
        settings TEXT
      );
    `,
  },
  {
    version: 2,
    description: "Phase 3 - MCP tables",
    sql: `
      CREATE TABLE IF NOT EXISTS mcp_servers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('local-stdio','remote-http')),
        command TEXT,
        args TEXT,
        env TEXT,
        url TEXT,
        server_path TEXT,
        enabled INTEGER NOT NULL DEFAULT 1,
        transport TEXT,
        last_connected_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS tool_call_logs (
        id TEXT PRIMARY KEY,
        conversation_id TEXT,
        message_id TEXT,
        server_id TEXT NOT NULL,
        server_name TEXT NOT NULL,
        tool_name TEXT NOT NULL,
        input TEXT NOT NULL,
        output TEXT,
        error TEXT,
        duration_ms INTEGER,
        transport TEXT,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_tool_logs_conversation
        ON tool_call_logs(conversation_id, created_at);
    `,
  },
  {
    version: 3,
    description: "Phase 5 - Knowledge/RAG tables",
    sql: `
      CREATE TABLE IF NOT EXISTS knowledge_collections (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        created_at INTEGER NOT NULL,
        rag_mode TEXT NOT NULL DEFAULT 'simple' CHECK(rag_mode IN ('simple','vector'))
      );

      CREATE TABLE IF NOT EXISTS knowledge_documents (
        id TEXT PRIMARY KEY,
        collection_id TEXT NOT NULL REFERENCES knowledge_collections(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('pdf','docx','txt','md','url','note')),
        source TEXT,
        content TEXT,
        chunk_count INTEGER NOT NULL DEFAULT 0,
        last_indexed_at INTEGER,
        created_at INTEGER NOT NULL,
        is_stale INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_docs_collection ON knowledge_documents(collection_id);

      CREATE TABLE IF NOT EXISTS knowledge_chunks (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
        chunk_index INTEGER NOT NULL,
        content TEXT NOT NULL,
        embedding BLOB,
        token_count INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_chunks_doc ON knowledge_chunks(document_id);
    `,
  },
  {
    version: 4,
    description: "Phase 6 - Tool Profiles",
    sql: `
      CREATE TABLE IF NOT EXISTS tool_profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        server_ids TEXT NOT NULL,
        tool_filter TEXT,
        is_default INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
    `,
  },
];

export async function runMigrations(db: Database): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS _migrations (
      version INTEGER PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )
  `);

  const applied = await db.select<{ version: number }[]>(
    "SELECT version FROM _migrations"
  );
  const appliedVersions = new Set(applied.map((r) => r.version));

  for (const migration of MIGRATIONS) {
    if (!appliedVersions.has(migration.version)) {
      const statements = migration.sql
        .split(";")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      for (const stmt of statements) {
        await db.execute(stmt);
      }

      await db.execute(
        "INSERT INTO _migrations (version, applied_at) VALUES ($1, $2)",
        [migration.version, Date.now()]
      );
      console.log(`Migration v${migration.version} applied: ${migration.description}`);
    }
  }
}
