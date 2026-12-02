import type { Permission } from './store/noteStore';

type NoteBase = {
  success: boolean;
  message?: string;
  id: string;
  salt: string;
  crypto_version: number;
  kdf_iterations: number;
  permission: Permission;
  burn_after_read: boolean;
  password_protected: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  expires_at: string | null;
};

export type NoteMetadataResponse = NoteBase & {
  locked: true;
};

export type FullNoteResponse = NoteBase & {
  locked: false;
  ciphertext: string;
  iv: string;
  burned?: boolean;
};

export type FetchNoteResponse = NoteMetadataResponse | FullNoteResponse;

export type SaveNoteRequest = {
  ciphertext: string;
  iv: string;
  salt: string;
  crypto_version: number;
  kdf_iterations: number;
  ttl_seconds: number | null;
  permission: Permission;
  burn_after_read: boolean;
  password_protected: boolean;
  auth_token?: string;
  expected_version?: number;
  force?: boolean;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly currentVersion?: number;

  constructor(status: number, message: string, code?: string, currentVersion?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.currentVersion = currentVersion;
  }
}

async function parseApiResponse<T extends { success?: boolean; message?: string; code?: string; current_version?: number }>(
  response: Response,
  fallbackMessage: string,
): Promise<T> {
  let body: Partial<T> | null = null;

  try {
    body = (await response.json()) as Partial<T>;
  } catch {
    body = null;
  }

  if (!response.ok || !body?.success) {
    throw new ApiError(
      response.status,
      body?.message || `${fallbackMessage} (${response.status})`,
      typeof body?.code === 'string' ? body.code : undefined,
      typeof body?.current_version === 'number' ? body.current_version : undefined,
    );
  }

  return body as T;
}

export async function fetchNote(id: string, signal?: AbortSignal): Promise<FetchNoteResponse> {
  const response = await fetch(`/api/notes/${encodeURIComponent(id)}`, { signal });
  return parseApiResponse<FetchNoteResponse>(response, '读取失败');
}

export async function accessNote(id: string, authToken?: string, signal?: AbortSignal): Promise<FullNoteResponse> {
  const headers: Record<string, string> = {};
  if (authToken) {
    headers['X-Auth-Token'] = authToken;
  }
  const response = await fetch(`/api/notes/${encodeURIComponent(id)}/access`, {
    method: 'POST',
    headers,
    signal,
  });
  return parseApiResponse<FullNoteResponse>(response, '解锁失败');
}

export async function saveNote(id: string, payload: SaveNoteRequest, authToken?: string): Promise<FullNoteResponse> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) {
    headers['X-Auth-Token'] = authToken;
  }
  const response = await fetch(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  return parseApiResponse<FullNoteResponse>(response, '保存失败');
}

export async function burnNote(id: string, authToken?: string): Promise<void> {
  const headers: Record<string, string> = {};
  if (authToken) {
    headers['X-Auth-Token'] = authToken;
  }
  const response = await fetch(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  await parseApiResponse<{ success: boolean; message?: string }>(response, '删除失败');
}
