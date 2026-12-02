import { Hono } from 'hono';
import type { Context } from 'hono';

type SaveNoteBody = {
  id?: unknown;
  ciphertext?: unknown;
  iv?: unknown;
  salt?: unknown;
  crypto_version?: unknown;
  kdf_iterations?: unknown;
  ttl_seconds?: unknown;
  permission?: unknown;
  burn_after_read?: unknown;
  password_protected?: unknown;
  auth_token?: unknown;
  expected_version?: unknown;
  force?: unknown;
};

type NoteRow = {
  id: string;
  content: string;
  iv: string;
  salt: string;
  crypto_version: number;
  kdf_iterations: number;
  permission: 'readonly' | 'editable';
  burn_after_read: number;
  password_protected: number;
  auth_hash: string;
  version: number;
  created_at: string;
  updated_at: string;
  expires_at: string | null;
};

type ExistingAuthRow = {
  auth_hash: string;
  version: number;
  password_protected: number;
};

const app = new Hono<{ Bindings: Env }>();
const MAX_TTL_SECONDS = 60 * 60 * 24 * 7;
const MAX_CIPHERTEXT_LENGTH = 512 * 1024;
const MAX_REQUEST_BODY_BYTES = 600 * 1024;
const MAX_IV_LENGTH = 64;
const CRYPTO_VERSION = 3;
const PBKDF2_ITERATIONS = 600_000;
const AUTH_TOKEN_LENGTH = 43;
const textEncoder = new TextEncoder();

app.get('/api/health', (c) => c.json({ success: true }));

app.post('/api/notes', async (c) => {
  const parsed = await parseSaveNoteBody(c);
  if (!parsed.ok) return parsed.response;

  const id = typeof parsed.body.id === 'string' ? parsed.body.id.trim() : '';
  if (!isValidNoteId(id)) {
    return c.json({ success: false, message: 'id 必须是 1-64 位字母、数字、下划线或短横线' }, 400);
  }

  return writeNote(c.env.DB, id, parsed.body, false, c.req.header('x-auth-token'));
});

app.put('/api/notes/:id', async (c) => {
  const id = c.req.param('id');

  if (!isValidNoteId(id)) {
    return c.json({ success: false, message: 'id 格式不正确' }, 400);
  }

  const parsed = await parseSaveNoteBody(c);
  if (!parsed.ok) return parsed.response;

  return writeNote(c.env.DB, id, parsed.body, true, c.req.header('x-auth-token'));
});

app.get('/api/notes/:id', async (c) => {
  const id = c.req.param('id');

  if (!isValidNoteId(id)) {
    return c.json({ success: false, message: 'id 格式不正确' }, 400);
  }

  const note = await fetchActiveNote(c.env.DB, id);
  if (!note) {
    return c.json({ success: false, message: '文本不存在或已过期' }, 404);
  }

  if (note.password_protected || note.burn_after_read) {
    return c.json(toLockedNoteResponse(note));
  }

  return c.json(toNoteResponse(note));
});

app.post('/api/notes/:id/access', async (c) => {
  const id = c.req.param('id');

  if (!isValidNoteId(id)) {
    return c.json({ success: false, message: 'id 格式不正确' }, 400);
  }

  const note = await fetchActiveNote(c.env.DB, id);
  if (!note) {
    return c.json({ success: false, message: '文本不存在或已过期' }, 404);
  }

  if (note.password_protected) {
    const authorized = note.auth_hash ? await verifyAuthHeader(c.req.header('x-auth-token'), note.auth_hash) : false;
    if (!authorized) {
      return c.json({ success: false, message: '访问密码不正确' }, 403);
    }
  }

  if (note.burn_after_read) {
    const burned = await c.env.DB.prepare(
      `DELETE FROM notes
       WHERE id = ? AND version = ? AND auth_hash = ? AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
       RETURNING id, content, iv, salt, crypto_version, kdf_iterations, permission, burn_after_read, password_protected, auth_hash, version, created_at, updated_at, expires_at`,
    )
      .bind(id, note.version, note.auth_hash)
      .first<NoteRow>();

    if (!burned) {
      return c.json({ success: false, message: '文本已被查看销毁或已过期' }, 404);
    }

    return c.json({ ...toNoteResponse(burned), burned: true });
  }

  return c.json({ ...toNoteResponse(note), burned: false });
});

app.delete('/api/notes/:id', async (c) => {
  const id = c.req.param('id');

  if (!isValidNoteId(id)) {
    return c.json({ success: false, message: 'id 格式不正确' }, 400);
  }

  await purgeExpiredNote(c.env.DB, id);

  const existing = await c.env.DB.prepare('SELECT auth_hash, version, password_protected FROM notes WHERE id = ?')
    .bind(id)
    .first<ExistingAuthRow>();

  if (!existing) {
    return c.json({ success: true, id });
  }

  if (existing.auth_hash) {
    const authorized = await verifyAuthHeader(c.req.header('x-auth-token'), existing.auth_hash);
    if (!authorized) {
      return c.json({ success: false, message: '密码验证失败，无权删除该剪切板' }, 403);
    }
  }

  await c.env.DB.prepare('DELETE FROM notes WHERE id = ? AND auth_hash = ?').bind(id, existing.auth_hash).run();
  return c.json({ success: true, id });
});

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      return withSecurityHeaders(await app.fetch(request, env, ctx));
    }

    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status !== 404) {
      return withSecurityHeaders(assetResponse);
    }

    return withSecurityHeaders(await env.ASSETS.fetch(new Request(new URL('/', request.url), request)));
  },

  async scheduled(_event: ScheduledEvent, env: Env, _ctx: ExecutionContext) {
    await env.DB.prepare('DELETE FROM notes WHERE expires_at IS NOT NULL AND expires_at <= CURRENT_TIMESTAMP').run();
  },
};

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function fetchActiveNote(db: D1Database, id: string): Promise<NoteRow | null> {
  return db
    .prepare(
      `SELECT id, content, iv, salt, crypto_version, kdf_iterations, permission, burn_after_read, password_protected, auth_hash, version, created_at, updated_at, expires_at
       FROM notes
       WHERE id = ? AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)`,
    )
    .bind(id)
    .first<NoteRow>();
}

async function purgeExpiredNote(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM notes WHERE id = ? AND expires_at IS NOT NULL AND expires_at <= CURRENT_TIMESTAMP').bind(id).run();
}

async function parseSaveNoteBody(
  c: Context<{ Bindings: Env }>,
): Promise<{ ok: true; body: SaveNoteBody } | { ok: false; response: Response }> {
  const contentLengthHeader = c.req.header('content-length');
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
      return {
        ok: false,
        response: c.json({ success: false, message: '内容过大，单次保存请控制在 512 KB 以内' }, 413),
      };
    }
  }

  let raw: string;
  try {
    raw = await c.req.text();
  } catch {
    return {
      ok: false,
      response: c.json({ success: false, message: '请求体必须是 JSON' }, 400),
    };
  }

  if (textEncoder.encode(raw).byteLength > MAX_REQUEST_BODY_BYTES) {
    return {
      ok: false,
      response: c.json({ success: false, message: '内容过大，单次保存请控制在 512 KB 以内' }, 413),
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      response: c.json({ success: false, message: '请求体必须是 JSON' }, 400),
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      response: c.json({ success: false, message: '请求体必须是 JSON' }, 400),
    };
  }

  return { ok: true, body: parsed as SaveNoteBody };
}

async function writeNote(
  db: D1Database,
  id: string,
  body: SaveNoteBody,
  upsert: boolean,
  authHeader: string | undefined,
): Promise<Response> {
  const ciphertext = typeof body.ciphertext === 'string' ? body.ciphertext.trim() : '';
  const iv = typeof body.iv === 'string' ? body.iv.trim() : '';
  const salt = typeof body.salt === 'string' ? body.salt.trim() : '';
  const ttlSeconds = normalizeTtl(body.ttl_seconds);
  const permission = normalizePermission(body.permission);
  const burnAfterRead = body.burn_after_read === true;
  const passwordProtected = body.password_protected === true;
  const force = body.force === true;

  if (ciphertext.length > MAX_CIPHERTEXT_LENGTH) {
    return json({ success: false, message: '加密内容过大，单次保存请控制在 512 KB 以内' }, 413);
  }

  if (!isBase64Url(ciphertext)) {
    return json({ success: false, message: 'ciphertext 必须是 base64url 字符串' }, 400);
  }

  if (iv.length > MAX_IV_LENGTH || !isBase64Url(iv)) {
    return json({ success: false, message: 'iv 格式不正确' }, 400);
  }

  if (body.crypto_version !== CRYPTO_VERSION || body.kdf_iterations !== PBKDF2_ITERATIONS) {
    return json({ success: false, message: 'Unsupported encryption parameters' }, 400);
  }

  if (!isValidSalt(salt)) {
    return json({ success: false, message: 'salt must be base64url' }, 400);
  }

  if (ttlSeconds === false) {
    return json({ success: false, message: 'ttl_seconds 必须是正整数或 null' }, 400);
  }

  if (!permission) {
    return json({ success: false, message: 'permission 必须是 readonly 或 editable' }, 400);
  }

  const hasExpectedVersion = body.expected_version !== undefined && body.expected_version !== null;
  if (hasExpectedVersion && (typeof body.expected_version !== 'number' || !Number.isInteger(body.expected_version) || body.expected_version < 0)) {
    return json({ success: false, message: 'expected_version 必须是非负整数' }, 400);
  }
  const expectedVersion = hasExpectedVersion ? (body.expected_version as number) : 0;

  let newAuthHash = '';
  if (passwordProtected) {
    const rawToken = typeof body.auth_token === 'string' ? body.auth_token.trim() : '';
    if (!isValidAuthToken(rawToken)) {
      return json({ success: false, message: '设置密码时必须提供有效的 auth_token' }, 400);
    }
    newAuthHash = await sha256Hex(rawToken);
  }

  await purgeExpiredNote(db, id);

  const existing = await db
    .prepare('SELECT auth_hash, version, password_protected FROM notes WHERE id = ?')
    .bind(id)
    .first<ExistingAuthRow>();

  if (existing && !upsert) {
    return json({ success: false, message: 'id 已存在，请换一个短链接' }, 409);
  }

  if (existing?.auth_hash) {
    const authorized = await verifyAuthHeader(authHeader, existing.auth_hash);
    if (!authorized) {
      return json({ success: false, message: '密码验证失败，无权修改该剪切板' }, 403);
    }
  }

  const currentVersion = existing ? existing.version : 0;
  if (upsert && !force && expectedVersion !== currentVersion) {
    return json(
      {
        success: false,
        code: 'VERSION_CONFLICT',
        message: '云端已有更新版本，请拉取最新内容或选择强制覆盖',
        current_version: currentVersion,
      },
      409,
    );
  }

  const expiresAt = toSqliteTimestamp(new Date(Date.now() + ttlSeconds * 1000));

  try {
    if (!existing) {
      await db
        .prepare(
          `INSERT INTO notes (id, content, iv, salt, crypto_version, kdf_iterations, permission, burn_after_read, password_protected, auth_hash, version, expires_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, CURRENT_TIMESTAMP)`,
        )
        .bind(
          id,
          ciphertext,
          iv,
          salt,
          CRYPTO_VERSION,
          PBKDF2_ITERATIONS,
          permission,
          burnAfterRead ? 1 : 0,
          passwordProtected ? 1 : 0,
          newAuthHash,
          expiresAt,
        )
        .run();
    } else {
      const updateResult = force
        ? await db
            .prepare(
              `UPDATE notes
               SET content = ?, iv = ?, salt = ?, crypto_version = ?, kdf_iterations = ?, permission = ?, burn_after_read = ?, password_protected = ?, auth_hash = ?, version = version + 1, expires_at = ?, updated_at = CURRENT_TIMESTAMP
               WHERE id = ? AND auth_hash = ?`,
            )
            .bind(
              ciphertext,
              iv,
              salt,
              CRYPTO_VERSION,
              PBKDF2_ITERATIONS,
              permission,
              burnAfterRead ? 1 : 0,
              passwordProtected ? 1 : 0,
              newAuthHash,
              expiresAt,
              id,
              existing.auth_hash,
            )
            .run()
        : await db
            .prepare(
              `UPDATE notes
               SET content = ?, iv = ?, salt = ?, crypto_version = ?, kdf_iterations = ?, permission = ?, burn_after_read = ?, password_protected = ?, auth_hash = ?, version = version + 1, expires_at = ?, updated_at = CURRENT_TIMESTAMP
               WHERE id = ? AND version = ? AND auth_hash = ?`,
            )
            .bind(
              ciphertext,
              iv,
              salt,
              CRYPTO_VERSION,
              PBKDF2_ITERATIONS,
              permission,
              burnAfterRead ? 1 : 0,
              passwordProtected ? 1 : 0,
              newAuthHash,
              expiresAt,
              id,
              existing.version,
              existing.auth_hash,
            )
            .run();

      if (!updateResult.meta.changes) {
        const latest = await db.prepare('SELECT version FROM notes WHERE id = ?').bind(id).first<{ version: number }>();
        return json(
          {
            success: false,
            code: 'VERSION_CONFLICT',
            message: '云端已有更新版本，请拉取最新内容或选择强制覆盖',
            current_version: latest?.version,
          },
          409,
        );
      }
    }
  } catch (error) {
    if (isD1ConstraintError(error)) {
      if (upsert) {
        const latest = await db.prepare('SELECT version FROM notes WHERE id = ?').bind(id).first<{ version: number }>();
        return json(
          {
            success: false,
            code: 'VERSION_CONFLICT',
            message: '云端已有更新版本，请拉取最新内容或选择强制覆盖',
            current_version: latest?.version ?? 1,
          },
          409,
        );
      }
      return json({ success: false, message: 'id 已存在，请换一个短链接' }, 409);
    }

    console.error('Failed to save note', error);
    return json({ success: false, message: '保存失败' }, 500);
  }

  const note = await fetchActiveNote(db, id);
  if (!note) {
    return json({ success: false, message: '保存后读取失败' }, 500);
  }

  return json(toNoteResponse(note));
}

function toNoteResponse(note: NoteRow) {
  return {
    success: true,
    locked: false as const,
    id: note.id,
    ciphertext: note.content,
    iv: note.iv,
    salt: note.salt,
    crypto_version: note.crypto_version,
    kdf_iterations: note.kdf_iterations,
    permission: note.permission,
    burn_after_read: Boolean(note.burn_after_read),
    password_protected: Boolean(note.password_protected),
    version: note.version,
    created_at: note.created_at,
    updated_at: note.updated_at,
    expires_at: note.expires_at,
  };
}

function toLockedNoteResponse(note: NoteRow) {
  return {
    success: true,
    locked: true as const,
    id: note.id,
    salt: note.salt,
    crypto_version: note.crypto_version,
    kdf_iterations: note.kdf_iterations,
    permission: note.permission,
    burn_after_read: Boolean(note.burn_after_read),
    password_protected: Boolean(note.password_protected),
    version: note.version,
    created_at: note.created_at,
    updated_at: note.updated_at,
    expires_at: note.expires_at,
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json;charset=UTF-8' },
  });
}

async function verifyAuthHeader(headerValue: string | undefined, expectedHash: string): Promise<boolean> {
  if (!expectedHash) return true;
  const token = typeof headerValue === 'string' ? headerValue.trim() : '';
  if (!isValidAuthToken(token)) return false;
  const candidateHash = await sha256Hex(token);
  return constantTimeEqual(candidateHash, expectedHash);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

function normalizeTtl(value: unknown): number | false {
  if (value === undefined || value === null || value === '') {
    return MAX_TTL_SECONDS;
  }

  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > MAX_TTL_SECONDS) {
    return false;
  }

  return value;
}

function normalizePermission(value: unknown): 'readonly' | 'editable' | null {
  if (value === undefined || value === null || value === '') return 'readonly';
  return value === 'readonly' || value === 'editable' ? value : null;
}

function isValidNoteId(id: string): boolean {
  return /^[A-Za-z0-9_-]{1,64}$/.test(id);
}

function isBase64Url(value: string): boolean {
  return /^[A-Za-z0-9_-]+$/.test(value);
}

function isValidSalt(value: string): boolean {
  // A 16-byte value is encoded as exactly 22 unpadded base64url characters.
  return value.length === 22 && isBase64Url(value);
}

function isValidAuthToken(value: string): boolean {
  // A 32-byte value is encoded as exactly 43 unpadded base64url characters.
  return value.length === AUTH_TOKEN_LENGTH && isBase64Url(value);
}

function toSqliteTimestamp(date: Date): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function isD1ConstraintError(error: unknown): boolean {
  return error instanceof Error && error.message.toLowerCase().includes('unique');
}
