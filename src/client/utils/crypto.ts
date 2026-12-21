export type EncryptedPayload = {
  ciphertext: string;
  iv: string;
  salt: string;
  kdfIterations: number;
  authToken?: string;
};

export type UnlockMaterials = {
  encKey: CryptoKey;
  authToken: string;
};

const AES_PARAMS = { name: 'AES-GCM', length: 256 } as const;
const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const MAX_DERIVED_KEY_CACHE_SIZE = 8;
const encoder = new TextEncoder();
const derivedKeyCache = new Map<string, { noteId: string; materials: UnlockMaterials }>();

export async function encryptWorkspaceText(
  plainText: string,
  noteId: string,
  options?: { password?: string; reuseSalt?: string },
): Promise<EncryptedPayload> {
  const saltBytes = resolveSaltBytes(options?.reuseSalt);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const password = options?.password;
  const { encKey, authToken } = await deriveWorkspaceSecrets(
    workspaceSecret(noteId, password),
    saltBytes.buffer,
    noteId,
    PBKDF2_ITERATIONS,
  );
  const ciphertext = await crypto.subtle.encrypt(encryptionParams(iv.buffer, noteId), encKey, encoder.encode(plainText));

  return {
    ciphertext: toBase64Url(ciphertext),
    iv: toBase64Url(iv),
    salt: toBase64Url(saltBytes),
    kdfIterations: PBKDF2_ITERATIONS,
    authToken: password ? authToken : undefined,
  };
}

export async function deriveUnlockMaterials(
  noteId: string,
  password: string,
  saltBase64Url: string,
  kdfIterations: number,
): Promise<UnlockMaterials> {
  const salt = fromBase64Url(saltBase64Url);
  if (salt.byteLength !== SALT_BYTES) {
    throw new Error('Invalid encryption salt');
  }
  return deriveWorkspaceSecrets(workspaceSecret(noteId, password), salt, noteId, kdfIterations);
}

export async function decryptWithKey(ciphertext: string, iv: string, noteId: string, key: CryptoKey): Promise<string> {
  const decrypted = await crypto.subtle.decrypt(
    encryptionParams(fromBase64Url(iv), noteId),
    key,
    fromBase64Url(ciphertext),
  );
  return new TextDecoder().decode(decrypted);
}

export async function decryptWorkspaceText(
  ciphertext: string,
  iv: string,
  noteId: string,
  metadata: { salt: string; kdfIterations: number },
  password?: string,
): Promise<string> {
  const salt = fromBase64Url(metadata.salt);
  if (salt.byteLength !== SALT_BYTES) {
    throw new Error('Invalid encryption salt');
  }

  const { encKey } = await deriveWorkspaceSecrets(
    workspaceSecret(noteId, password),
    salt,
    noteId,
    metadata.kdfIterations,
  );
  return decryptWithKey(ciphertext, iv, noteId, encKey);
}

export function workspaceSecret(noteId: string, password?: string): string {
  return password ? `${noteId}\n${password}` : noteId;
}

export function createNoteId(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(16))).slice(0, 22);
}

export function buildShareUrl(noteId: string, key: string): string {
  const url = new URL(window.location.href);
  url.pathname = `/${noteId}`;
  url.search = '';
  url.hash = key ? `key=${encodeURIComponent(key)}` : '';
  return url.toString();
}

function resolveSaltBytes(reuseSalt?: string): Uint8Array<ArrayBuffer> {
  if (reuseSalt) {
    try {
      const decoded = fromBase64Url(reuseSalt);
      if (decoded.byteLength === SALT_BYTES) {
        return new Uint8Array(decoded);
      }
    } catch {
      // Fall back to generating a fresh random salt.
    }
  }
  return crypto.getRandomValues(new Uint8Array(SALT_BYTES));
}

function encryptionParams(iv: ArrayBuffer, noteId: string): AesGcmParams {
  return {
    name: 'AES-GCM',
    iv,
    additionalData: encoder.encode(`netcut:workspace:${noteId}`),
    tagLength: 128,
  };
}

export function clearDerivedKeyCache(noteId?: string): void {
  if (!noteId) {
    derivedKeyCache.clear();
    return;
  }
  for (const [key, entry] of derivedKeyCache.entries()) {
    if (entry.noteId === noteId) {
      derivedKeyCache.delete(key);
    }
  }
}

async function deriveWorkspaceSecrets(
  secret: string,
  salt: ArrayBuffer,
  noteId: string,
  iterations: number,
): Promise<UnlockMaterials> {
  if (!Number.isInteger(iterations) || iterations < 300_000 || iterations > 1_000_000) {
    throw new Error('Unsupported key derivation parameters');
  }

  const cacheKey = await buildDerivedKeyCacheKey(secret, salt, noteId, iterations);
  const cached = derivedKeyCache.get(cacheKey);
  if (cached) {
    // Refresh insertion order for lightweight LRU eviction.
    derivedKeyCache.delete(cacheKey);
    derivedKeyCache.set(cacheKey, cached);
    return cached.materials;
  }

  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(secret), 'PBKDF2', false, ['deriveBits']);
  const masterBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations,
      salt,
    },
    baseKey,
    256,
  );

  const hkdfKey = await crypto.subtle.importKey('raw', masterBits, 'HKDF', false, ['deriveKey', 'deriveBits']);

  const encKey = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: encoder.encode(`netcut:enc:${noteId}`),
    },
    hkdfKey,
    AES_PARAMS,
    false,
    ['encrypt', 'decrypt'],
  );

  const authBits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: encoder.encode(`netcut:auth:${noteId}`),
    },
    hkdfKey,
    256,
  );

  const materials: UnlockMaterials = {
    encKey,
    authToken: toBase64Url(authBits),
  };

  if (derivedKeyCache.size >= MAX_DERIVED_KEY_CACHE_SIZE) {
    const oldestKey = derivedKeyCache.keys().next().value;
    if (oldestKey !== undefined) {
      derivedKeyCache.delete(oldestKey);
    }
  }
  derivedKeyCache.set(cacheKey, { noteId, materials });

  return materials;
}

async function buildDerivedKeyCacheKey(
  secret: string,
  salt: ArrayBuffer,
  noteId: string,
  iterations: number,
): Promise<string> {
  const secretDigest = await crypto.subtle.digest('SHA-256', encoder.encode(secret));
  return `${noteId}\0${iterations}\0${toBase64Url(salt)}\0${toBase64Url(secretDigest)}`;
}

function toBase64Url(value: ArrayBuffer | Uint8Array): string {
  const bytes = value instanceof ArrayBuffer ? new Uint8Array(value) : value;
  const chunkSize = 0x8000;
  const chunks: string[] = [];

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + chunkSize)));
  }

  return btoa(chunks.join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): ArrayBuffer {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes.buffer.slice(0);
}
