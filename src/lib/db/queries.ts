import { getDb } from "./index";
import type { Conversation, ChatMessage } from "../../types/chat";
import type { LLMProvider } from "../../types/llm";

// ── Conversations ──

export async function getAllConversations(): Promise<Conversation[]> {
  const db = await getDb();
  const rows = await db.select<Record<string, unknown>[]>(
    "SELECT * FROM conversations ORDER BY updated_at DESC"
  );
  return rows.map(mapConversation);
}

export async function getConversation(id: string): Promise<Conversation | null> {
  const db = await getDb();
  const rows = await db.select<Record<string, unknown>[]>(
    "SELECT * FROM conversations WHERE id = $1",
    [id]
  );
  return rows.length > 0 ? mapConversation(rows[0]) : null;
}

export async function insertConversation(conv: Conversation): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO conversations (id, title, created_at, updated_at, llm_provider_id, active_model)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [conv.id, conv.title, conv.createdAt, conv.updatedAt, conv.llmProviderId, conv.activeModel]
  );
}

export async function updateConversation(
  id: string,
  updates: Partial<Pick<Conversation, "title" | "updatedAt" | "activeModel">>
): Promise<void> {
  const db = await getDb();
  const fields: string[] = [];
  const values: unknown[] = [];
  let paramIdx = 1;

  if (updates.title !== undefined) {
    fields.push(`title = $${paramIdx++}`);
    values.push(updates.title);
  }
  if (updates.updatedAt !== undefined) {
    fields.push(`updated_at = $${paramIdx++}`);
    values.push(updates.updatedAt);
  }
  if (updates.activeModel !== undefined) {
    fields.push(`active_model = $${paramIdx++}`);
    values.push(updates.activeModel);
  }

  if (fields.length === 0) return;
  values.push(id);
  await db.execute(
    `UPDATE conversations SET ${fields.join(", ")} WHERE id = $${paramIdx}`,
    values
  );
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM messages WHERE conversation_id = $1", [id]);
  await db.execute("DELETE FROM conversations WHERE id = $1", [id]);
}

// ── Messages ──

export async function getMessages(conversationId: string): Promise<ChatMessage[]> {
  const db = await getDb();
  const rows = await db.select<Record<string, unknown>[]>(
    "SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC",
    [conversationId]
  );
  return rows.map(mapMessage);
}

export async function insertMessage(msg: ChatMessage): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO messages (id, conversation_id, role, content, tool_calls, tool_call_id, created_at, token_count)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      msg.id,
      msg.conversationId,
      msg.role,
      msg.content,
      msg.toolCalls ? JSON.stringify(msg.toolCalls) : null,
      msg.toolCallId ?? null,
      msg.createdAt,
      msg.tokenCount ?? null,
    ]
  );
}

export async function updateMessageContent(id: string, content: string): Promise<void> {
  const db = await getDb();
  await db.execute("UPDATE messages SET content = $1 WHERE id = $2", [content, id]);
}

// ── LLM Providers ──

export async function getAllProviders(): Promise<LLMProvider[]> {
  const db = await getDb();
  const rows = await db.select<Record<string, unknown>[]>("SELECT * FROM llm_providers");
  return rows.map(mapProvider);
}

export async function upsertProvider(provider: LLMProvider): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT OR REPLACE INTO llm_providers (id, name, type, base_url, models, active_model, settings)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      provider.id,
      provider.name,
      provider.type,
      provider.baseUrl ?? null,
      JSON.stringify(provider.models),
      provider.activeModel,
      null,
    ]
  );
}

export async function deleteProvider(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM llm_providers WHERE id = $1", [id]);
}

export async function getProviderApiKey(id: string): Promise<string | null> {
  const db = await getDb();
  const rows = await db.select<Record<string, unknown>[]>(
    "SELECT api_key_encrypted FROM llm_providers WHERE id = $1",
    [id]
  );
  if (rows.length === 0) return null;
  return (rows[0].api_key_encrypted as string) ?? null;
}

export async function setProviderApiKey(id: string, apiKey: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    "UPDATE llm_providers SET api_key_encrypted = $1 WHERE id = $2",
    [apiKey, id]
  );
}

// ── MCP Servers ──

export async function getAllMcpServers(): Promise<import("../../types/mcp").MCPServer[]> {
  const db = await getDb();
  const rows = await db.select<Record<string, unknown>[]>("SELECT * FROM mcp_servers");
  return rows.map(mapMcpServer);
}

export async function insertMcpServer(server: import("../../types/mcp").MCPServer): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO mcp_servers (id,name,type,command,args,env,url,server_path,enabled,transport)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      server.id, server.name, server.type,
      server.command ?? null,
      server.args ? JSON.stringify(server.args) : null,
      server.env ? JSON.stringify(server.env) : null,
      server.url ?? null, server.serverPath ?? null,
      server.enabled ? 1 : 0, server.transport ?? null,
    ]
  );
}

export async function deleteMcpServer(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM mcp_servers WHERE id = $1", [id]);
}

export async function updateMcpServer(
  id: string,
  updates: Partial<import("../../types/mcp").MCPServer>
): Promise<void> {
  const db = await getDb();
  if (updates.enabled !== undefined) {
    await db.execute("UPDATE mcp_servers SET enabled = $1 WHERE id = $2", [updates.enabled ? 1 : 0, id]);
  }
  if (updates.name !== undefined) {
    await db.execute("UPDATE mcp_servers SET name = $1 WHERE id = $2", [updates.name, id]);
  }
}

export async function updateMcpServerConnected(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("UPDATE mcp_servers SET last_connected_at = $1 WHERE id = $2", [Date.now(), id]);
}

// ── Tool Call Logs ──

export async function insertToolCallLog(log: import("../../types/mcp").ToolCallLog): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO tool_call_logs (id,conversation_id,message_id,server_id,server_name,
     tool_name,input,output,error,duration_ms,transport,created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [
      log.id, log.conversationId ?? null, log.messageId ?? null,
      log.serverId, log.serverName, log.toolName,
      JSON.stringify(log.input),
      log.output !== undefined ? JSON.stringify(log.output) : null,
      log.error ?? null, log.durationMs, log.transport, log.createdAt,
    ]
  );
}

export async function getToolCallLogs(conversationId?: string): Promise<import("../../types/mcp").ToolCallLog[]> {
  const db = await getDb();
  const rows = conversationId
    ? await db.select<Record<string, unknown>[]>(
        "SELECT * FROM tool_call_logs WHERE conversation_id=$1 ORDER BY created_at DESC LIMIT 100",
        [conversationId]
      )
    : await db.select<Record<string, unknown>[]>(
        "SELECT * FROM tool_call_logs ORDER BY created_at DESC LIMIT 100"
      );
  return rows.map((r) => ({
    id: r.id as string,
    conversationId: (r.conversation_id as string) ?? undefined,
    messageId: (r.message_id as string) ?? undefined,
    serverId: r.server_id as string,
    serverName: r.server_name as string,
    toolName: r.tool_name as string,
    input: JSON.parse((r.input as string) || "{}"),
    output: r.output ? JSON.parse(r.output as string) : undefined,
    error: (r.error as string) ?? undefined,
    durationMs: (r.duration_ms as number) ?? 0,
    transport: (r.transport as "stdio") ?? "stdio",
    createdAt: r.created_at as number,
  }));
}

function mapMcpServer(row: Record<string, unknown>): import("../../types/mcp").MCPServer {
  return {
    id: row.id as string, name: row.name as string,
    type: row.type as "local-stdio" | "remote-http",
    command: (row.command as string) ?? undefined,
    args: row.args ? JSON.parse(row.args as string) : undefined,
    env: row.env ? JSON.parse(row.env as string) : undefined,
    url: (row.url as string) ?? undefined,
    serverPath: (row.server_path as string) ?? undefined,
    enabled: (row.enabled as number) === 1,
    transport: (row.transport as "sse" | "streamable-http" | null) ?? null,
    lastConnectedAt: (row.last_connected_at as number) ?? undefined,
  };
}

// ── Tool Profiles ──

export async function getAllToolProfiles(): Promise<import("../../types/mcp").ToolProfile[]> {
  const db = await getDb();
  const rows = await db.select<Record<string, unknown>[]>(
    "SELECT * FROM tool_profiles ORDER BY created_at DESC"
  );
  return rows.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    description: (r.description as string) ?? undefined,
    serverIds: JSON.parse((r.server_ids as string) || "[]"),
    toolFilter: r.tool_filter ? JSON.parse(r.tool_filter as string) : undefined,
    isDefault: (r.is_default as number) === 1,
    createdAt: r.created_at as number,
  }));
}

export async function insertToolProfile(p: import("../../types/mcp").ToolProfile): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO tool_profiles (id,name,description,server_ids,tool_filter,is_default,created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [
      p.id, p.name, p.description ?? null,
      JSON.stringify(p.serverIds),
      p.toolFilter ? JSON.stringify(p.toolFilter) : null,
      p.isDefault ? 1 : 0, p.createdAt,
    ]
  );
}

export async function deleteToolProfile(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM tool_profiles WHERE id=$1", [id]);
}

export async function setDefaultToolProfile(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("UPDATE tool_profiles SET is_default=0");
  await db.execute("UPDATE tool_profiles SET is_default=1 WHERE id=$1", [id]);
}

// ── Knowledge Collections ──

export async function getAllCollections(): Promise<import("../../types/knowledge").KnowledgeCollection[]> {
  const db = await getDb();
  const rows = await db.select<Record<string, unknown>[]>(
    "SELECT * FROM knowledge_collections ORDER BY created_at DESC"
  );
  return rows.map(mapCollection);
}

export async function insertCollection(c: import("../../types/knowledge").KnowledgeCollection): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO knowledge_collections (id,name,description,created_at,rag_mode) VALUES ($1,$2,$3,$4,$5)`,
    [c.id, c.name, c.description ?? null, c.createdAt, c.ragMode]
  );
}

export async function deleteCollection(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM knowledge_collections WHERE id=$1", [id]);
}

export async function updateCollectionRagMode(id: string, ragMode: "simple" | "vector"): Promise<void> {
  const db = await getDb();
  await db.execute("UPDATE knowledge_collections SET rag_mode=$1 WHERE id=$2", [ragMode, id]);
}

// ── Knowledge Documents ──

export async function getDocuments(collectionId: string): Promise<import("../../types/knowledge").KnowledgeDocument[]> {
  const db = await getDb();
  const rows = await db.select<Record<string, unknown>[]>(
    "SELECT * FROM knowledge_documents WHERE collection_id=$1 ORDER BY created_at DESC",
    [collectionId]
  );
  return rows.map(mapDocument);
}

export async function insertDocument(doc: import("../../types/knowledge").KnowledgeDocument): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO knowledge_documents
     (id,collection_id,name,type,source,content,chunk_count,last_indexed_at,created_at,is_stale)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      doc.id, doc.collectionId, doc.name, doc.type,
      doc.source ?? null, doc.content ?? null,
      doc.chunkCount, doc.lastIndexedAt ?? null,
      doc.createdAt, doc.isStale ? 1 : 0,
    ]
  );
}

export async function updateDocumentIndexed(id: string, chunkCount: number): Promise<void> {
  const db = await getDb();
  await db.execute(
    "UPDATE knowledge_documents SET chunk_count=$1, last_indexed_at=$2, is_stale=0 WHERE id=$3",
    [chunkCount, Date.now(), id]
  );
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM knowledge_documents WHERE id=$1", [id]);
}

// ── Knowledge Chunks ──

export async function insertChunks(chunks: import("../../types/knowledge").KnowledgeChunk[]): Promise<void> {
  const db = await getDb();
  for (const chunk of chunks) {
    const embBlob = chunk.embedding
      ? new Uint8Array(chunk.embedding.buffer)
      : null;
    await db.execute(
      `INSERT INTO knowledge_chunks (id,document_id,chunk_index,content,embedding,token_count)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [chunk.id, chunk.documentId, chunk.chunkIndex, chunk.content, embBlob, chunk.tokenCount]
    );
  }
}

export async function deleteChunksForDocument(documentId: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM knowledge_chunks WHERE document_id=$1", [documentId]);
}

export async function getChunksForCollection(collectionId: string): Promise<import("../../types/knowledge").KnowledgeChunk[]> {
  const db = await getDb();
  const rows = await db.select<Record<string, unknown>[]>(
    `SELECT kc.* FROM knowledge_chunks kc
     JOIN knowledge_documents kd ON kd.id = kc.document_id
     WHERE kd.collection_id = $1`,
    [collectionId]
  );
  return rows.map(mapChunk);
}

function mapCollection(r: Record<string, unknown>): import("../../types/knowledge").KnowledgeCollection {
  return {
    id: r.id as string, name: r.name as string,
    description: (r.description as string) ?? undefined,
    createdAt: r.created_at as number,
    ragMode: (r.rag_mode as "simple" | "vector") ?? "simple",
  };
}

function mapDocument(r: Record<string, unknown>): import("../../types/knowledge").KnowledgeDocument {
  return {
    id: r.id as string, collectionId: r.collection_id as string,
    name: r.name as string,
    type: r.type as import("../../types/knowledge").KnowledgeDocument["type"],
    source: (r.source as string) ?? undefined,
    content: (r.content as string) ?? "",
    chunkCount: (r.chunk_count as number) ?? 0,
    lastIndexedAt: (r.last_indexed_at as number) ?? undefined,
    createdAt: r.created_at as number,
    isStale: (r.is_stale as number) === 1,
  };
}

function mapChunk(r: Record<string, unknown>): import("../../types/knowledge").KnowledgeChunk {
  let embedding: Float32Array | undefined;
  if (r.embedding) {
    const bytes = r.embedding as Uint8Array;
    embedding = new Float32Array(bytes.buffer);
  }
  return {
    id: r.id as string, documentId: r.document_id as string,
    chunkIndex: r.chunk_index as number,
    content: r.content as string,
    embedding,
    tokenCount: (r.token_count as number) ?? 0,
  };
}

function mapConversation(row: Record<string, unknown>): Conversation {
  return {
    id: row.id as string,
    title: row.title as string,
    createdAt: row.created_at as number,
    updatedAt: row.updated_at as number,
    llmProviderId: (row.llm_provider_id as string) ?? null,
    activeModel: (row.active_model as string) ?? null,
  };
}

function mapMessage(row: Record<string, unknown>): ChatMessage {
  return {
    id: row.id as string,
    conversationId: row.conversation_id as string,
    role: row.role as ChatMessage["role"],
    content: row.content as string,
    toolCalls: row.tool_calls ? JSON.parse(row.tool_calls as string) : undefined,
    toolCallId: (row.tool_call_id as string) ?? undefined,
    createdAt: row.created_at as number,
    tokenCount: (row.token_count as number) ?? undefined,
  };
}

function mapProvider(row: Record<string, unknown>): LLMProvider {
  return {
    id: row.id as string,
    name: row.name as string,
    type: row.type as LLMProvider["type"],
    baseUrl: (row.base_url as string) ?? undefined,
    apiKey: undefined,
    models: JSON.parse((row.models as string) || "[]"),
    activeModel: (row.active_model as string) ?? "",
    supportsTools: false,
    supportsVision: false,
    contextWindow: 4096,
  };
}
