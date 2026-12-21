import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../src/index.ts';

type StoredRow = {
  id: string;
  content: string;
  iv: string;
  salt: string;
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

function nowSqlite(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function isExpired(row: StoredRow): boolean {
  return row.expires_at !== null && row.expires_at <= nowSqlite();
}

function createMockD1() {
  const rows = new Map<string, StoredRow>();

  const db = {
    rows,
    prepare(sql: string) {
      const normalized = sql.replace(/\s+/g, ' ').trim();
      let bound: unknown[] = [];

      const statement = {
        bind(...values: unknown[]) {
          bound = values;
          return statement;
        },

        async first<T>() {
          if (normalized.startsWith('SELECT id, content, iv, salt')) {
            const id = String(bound[0]);
            const row = rows.get(id);
            if (!row || isExpired(row)) return null;
            return { ...row } as T;
          }

          if (normalized.startsWith('SELECT auth_hash, version, password_protected FROM notes WHERE id = ?')) {
            const id = String(bound[0]);
            const row = rows.get(id);
            if (!row) return null;
            return {
              auth_hash: row.auth_hash,
              version: row.version,
              password_protected: row.password_protected,
            } as T;
          }

          if (normalized.startsWith('SELECT version FROM notes WHERE id = ?')) {
            const id = String(bound[0]);
            const row = rows.get(id);
            return row ? ({ version: row.version } as T) : null;
          }

          if (normalized.startsWith('DELETE FROM notes WHERE id = ? AND version = ? AND auth_hash = ?')) {
            const [id, version, authHash] = bound as [string, number, string];
            const row = rows.get(id);
            if (!row || row.version !== version || row.auth_hash !== authHash || isExpired(row)) {
              return null;
            }
            rows.delete(id);
            return { ...row } as T;
          }

          throw new Error(`Unhandled first() SQL: ${normalized}`);
        },

        async run() {
          if (normalized.startsWith('DELETE FROM notes WHERE id = ? AND expires_at IS NOT NULL')) {
            const id = String(bound[0]);
            const row = rows.get(id);
            if (row && isExpired(row)) {
              rows.delete(id);
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 0 } };
          }

          if (normalized.startsWith('DELETE FROM notes WHERE expires_at IS NOT NULL')) {
            let changes = 0;
            for (const [id, row] of rows.entries()) {
              if (isExpired(row)) {
                rows.delete(id);
                changes += 1;
              }
            }
            return { success: true, meta: { changes } };
          }

          if (normalized.startsWith('DELETE FROM notes WHERE id = ? AND auth_hash = ?')) {
            const [id, authHash] = bound as [string, string];
            const row = rows.get(id);
            if (row && row.auth_hash === authHash) {
              rows.delete(id);
              return { success: true, meta: { changes: 1 } };
            }
            return { success: true, meta: { changes: 0 } };
          }

          if (normalized.startsWith('INSERT INTO notes')) {
            const [id, content, iv, salt, kdfIterations, permission, burnAfterRead, passwordProtected, authHash, expiresAt] =
              bound as [string, string, string, string, number, 'readonly' | 'editable', number, number, string, string];
            if (rows.has(id)) {
              throw new Error('UNIQUE constraint failed: notes.id');
            }
            const ts = nowSqlite();
            rows.set(id, {
              id,
              content,
              iv,
              salt,
              kdf_iterations: kdfIterations,
              permission,
              burn_after_read: burnAfterRead,
              password_protected: passwordProtected,
              auth_hash: authHash,
              version: 1,
              created_at: ts,
              updated_at: ts,
              expires_at: expiresAt,
            });
            return { success: true, meta: { changes: 1 } };
          }

          if (normalized.includes('WHERE id = ? AND version = ? AND auth_hash = ?')) {
            const [
              content,
              iv,
              salt,
              kdfIterations,
              permission,
              burnAfterRead,
              passwordProtected,
              authHash,
              expiresAt,
              id,
              expectedVersion,
              expectedAuthHash,
            ] = bound as [
              string,
              string,
              string,
              number,
              'readonly' | 'editable',
              number,
              number,
              string,
              string,
              string,
              number,
              string,
            ];
            const row = rows.get(id);
            if (!row || row.version !== expectedVersion || row.auth_hash !== expectedAuthHash) {
              return { success: true, meta: { changes: 0 } };
            }
            rows.set(id, {
              ...row,
              content,
              iv,
              salt,
              kdf_iterations: kdfIterations,
              permission,
              burn_after_read: burnAfterRead,
              password_protected: passwordProtected,
              auth_hash: authHash,
              version: row.version + 1,
              updated_at: nowSqlite(),
              expires_at: expiresAt,
            });
            return { success: true, meta: { changes: 1 } };
          }

          if (normalized.includes('WHERE id = ? AND auth_hash = ?')) {
            const [
              content,
              iv,
              salt,
              kdfIterations,
              permission,
              burnAfterRead,
              passwordProtected,
              authHash,
              expiresAt,
              id,
              expectedAuthHash,
            ] = bound as [
              string,
              string,
              string,
              number,
              'readonly' | 'editable',
              number,
              number,
              string,
              string,
              string,
              string,
            ];
            const row = rows.get(id);
            if (!row || row.auth_hash !== expectedAuthHash) {
              return { success: true, meta: { changes: 0 } };
            }
            rows.set(id, {
              ...row,
              content,
              iv,
              salt,
              kdf_iterations: kdfIterations,
              permission,
              burn_after_read: burnAfterRead,
              password_protected: passwordProtected,
              auth_hash: authHash,
              version: row.version + 1,
              updated_at: nowSqlite(),
              expires_at: expiresAt,
            });
            return { success: true, meta: { changes: 1 } };
          }

          throw new Error(`Unhandled run() SQL: ${normalized}`);
        },
      };

      return statement;
    },
  };

  return db;
}

function createEnv() {
  const db = createMockD1();
  const env = {
    DB: db,
    ASSETS: {
      async fetch(req: Request) {
        const url = new URL(req.url);
        if (url.pathname === '/') {
          return new Response('<html>SPA</html>', { status: 200, headers: { 'content-type': 'text/html' } });
        }
        return new Response('Not found', { status: 404 });
      },
    },
  };
  return { db, env };
}

function makePayload(overrides: Record<string, unknown> = {}) {
  return {
    ciphertext: 'ZW5jcnlwdGVk',
    iv: 'aXZ2dnZ2dnZ2dnZ2',
    salt: 'AAAAAAAAAAAAAAAAAAAAAA',
    kdf_iterations: 600_000,
    ttl_seconds: 3600,
    permission: 'editable',
    burn_after_read: false,
    password_protected: false,
    ...overrides,
  };
}

const VALID_TOKEN = 'B'.repeat(43);
const WRONG_TOKEN = 'C'.repeat(43);
const ctx = {} as ExecutionContext;

async function callApi(
  env: ReturnType<typeof createEnv>['env'],
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const request = new Request(`https://netcut.local${path}`, init);
  return worker.fetch(request, env as never, ctx);
}

describe('worker API', () => {
  it('returns health status and security headers', async () => {
    const { env } = createEnv();
    const res = await callApi(env, '/api/health');

    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { success: true });
    assert.equal(res.headers.get('Referrer-Policy'), 'no-referrer');
    assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(res.headers.get('X-Frame-Options'), 'DENY');
    assert.ok(res.headers.get('Content-Security-Policy')?.includes("default-src 'self'"));
  });

  it('creates, fetches, rejects duplicate POST, and enforces optimistic locking', async () => {
    const { env } = createEnv();

    const created = await callApi(env, '/api/notes/demo-1', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(makePayload({ expected_version: 0 })),
    });
    assert.equal(created.status, 200);
    const createdBody = (await created.json()) as { version: number; locked: boolean };
    assert.equal(createdBody.version, 1);
    assert.equal(createdBody.locked, false);

    const dup = await callApi(env, '/api/notes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(makePayload({ id: 'demo-1' })),
    });
    assert.equal(dup.status, 409);

    const fetched = await callApi(env, '/api/notes/demo-1');
    assert.equal(fetched.status, 200);
    const fetchedBody = (await fetched.json()) as { ciphertext: string; locked: boolean };
    assert.equal(fetchedBody.locked, false);
    assert.equal(fetchedBody.ciphertext, 'ZW5jcnlwdGVk');

    const conflict = await callApi(env, '/api/notes/demo-1', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(makePayload({ ciphertext: 'bmV3', expected_version: 0 })),
    });
    assert.equal(conflict.status, 409);
    const conflictBody = (await conflict.json()) as { code: string; current_version: number };
    assert.equal(conflictBody.code, 'VERSION_CONFLICT');
    assert.equal(conflictBody.current_version, 1);

    const forced = await callApi(env, '/api/notes/demo-1', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(makePayload({ ciphertext: 'Zm9yY2Vk', force: true })),
    });
    assert.equal(forced.status, 200);
    const forcedBody = (await forced.json()) as { version: number; ciphertext: string };
    assert.equal(forcedBody.version, 2);
    assert.equal(forcedBody.ciphertext, 'Zm9yY2Vk');
  });

  it('enforces auth token on read, update, and delete for password-protected notes', async () => {
    const { env } = createEnv();

    const saveRes = await callApi(env, '/api/notes/locked-note', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(
        makePayload({
          password_protected: true,
          auth_token: VALID_TOKEN,
          expected_version: 0,
        }),
      ),
    });
    assert.equal(saveRes.status, 200);

    const metaRes = await callApi(env, '/api/notes/locked-note');
    assert.equal(metaRes.status, 200);
    const metaBody = (await metaRes.json()) as { locked: boolean; ciphertext?: string; password_protected: boolean };
    assert.equal(metaBody.locked, true);
    assert.equal(metaBody.password_protected, true);
    assert.equal(metaBody.ciphertext, undefined);

    const wrongAccess = await callApi(env, '/api/notes/locked-note/access', {
      method: 'POST',
      headers: { 'X-Auth-Token': WRONG_TOKEN },
    });
    assert.equal(wrongAccess.status, 403);

    const okAccess = await callApi(env, '/api/notes/locked-note/access', {
      method: 'POST',
      headers: { 'X-Auth-Token': VALID_TOKEN },
    });
    assert.equal(okAccess.status, 200);
    const okBody = (await okAccess.json()) as { locked: boolean; burned: boolean; ciphertext: string };
    assert.equal(okBody.locked, false);
    assert.equal(okBody.burned, false);
    assert.equal(okBody.ciphertext, 'ZW5jcnlwdGVk');

    const badPut = await callApi(env, '/api/notes/locked-note', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'X-Auth-Token': WRONG_TOKEN },
      body: JSON.stringify(makePayload({ expected_version: 1 })),
    });
    assert.equal(badPut.status, 403);

    const badDelete = await callApi(env, '/api/notes/locked-note', {
      method: 'DELETE',
      headers: { 'X-Auth-Token': WRONG_TOKEN },
    });
    assert.equal(badDelete.status, 403);

    const okDelete = await callApi(env, '/api/notes/locked-note', {
      method: 'DELETE',
      headers: { 'X-Auth-Token': VALID_TOKEN },
    });
    assert.equal(okDelete.status, 200);

    const afterDelete = await callApi(env, '/api/notes/locked-note');
    assert.equal(afterDelete.status, 404);
  });

  it('burns burn-after-read notes atomically even under concurrent access', async () => {
    const { env } = createEnv();

    const saveRes = await callApi(env, '/api/notes/burn-note', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(makePayload({ burn_after_read: true, expected_version: 0 })),
    });
    assert.equal(saveRes.status, 200);

    const preview = await callApi(env, '/api/notes/burn-note');
    assert.equal(preview.status, 200);
    const previewBody = (await preview.json()) as { locked: boolean; burn_after_read: boolean; ciphertext?: string };
    assert.equal(previewBody.locked, true);
    assert.equal(previewBody.burn_after_read, true);
    assert.equal(previewBody.ciphertext, undefined);

    const [first, second] = await Promise.all([
      callApi(env, '/api/notes/burn-note/access', { method: 'POST' }),
      callApi(env, '/api/notes/burn-note/access', { method: 'POST' }),
    ]);

    const statuses = [first.status, second.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 404]);

    const winner = first.status === 200 ? first : second;
    const winnerBody = (await winner.json()) as { burned: boolean; ciphertext: string };
    assert.equal(winnerBody.burned, true);
    assert.equal(winnerBody.ciphertext, 'ZW5jcnlwdGVk');

    const afterBurn = await callApi(env, '/api/notes/burn-note');
    assert.equal(afterBurn.status, 404);
  });

  it('hides expired notes and cleans them up in scheduled()', async () => {
    const { db, env } = createEnv();

    await callApi(env, '/api/notes/expired-note', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(makePayload({ expected_version: 0 })),
    });
    await callApi(env, '/api/notes/active-note', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(makePayload({ expected_version: 0 })),
    });

    const expired = db.rows.get('expired-note');
    assert.ok(expired);
    expired.expires_at = '2000-01-01 00:00:00';

    const getExpired = await callApi(env, '/api/notes/expired-note');
    assert.equal(getExpired.status, 404);

    await worker.scheduled({} as ScheduledEvent, env as never, ctx);
    assert.equal(db.rows.has('expired-note'), false);
    assert.equal(db.rows.has('active-note'), true);
  });

  it('rejects invalid input parameters and falls back SPA routes to root', async () => {
    const { env } = createEnv();

    assert.equal((await callApi(env, '/api/notes/bad%20id')).status, 400);

    const badKdf = await callApi(env, '/api/notes/bad-kdf', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(makePayload({ kdf_iterations: 1000 })),
    });
    assert.equal(badKdf.status, 400);

    const tooLarge = await callApi(env, '/api/notes/too-large', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(makePayload({ ciphertext: 'A'.repeat(600 * 1024) })),
    });
    assert.equal(tooLarge.status, 413);

    const spaRes = await callApi(env, '/some-workspace-id');
    assert.equal(spaRes.status, 200);
    assert.equal(await spaRes.text(), '<html>SPA</html>');
    assert.equal(spaRes.headers.get('X-Frame-Options'), 'DENY');
  });
});
