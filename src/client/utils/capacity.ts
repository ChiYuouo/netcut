import type { SavedWorkspace } from '../store/noteStore';

export const MAX_CIPHERTEXT_LENGTH = 512 * 1024;
export const MAX_PLAIN_PAYLOAD_BYTES = Math.floor((MAX_CIPHERTEXT_LENGTH * 3) / 4) - 16;

export type CapacityLevel = 'normal' | 'warning' | 'danger';

export type WorkspaceCapacity = {
  plainBytes: number;
  estimatedCipherLength: number;
  maxPlainBytes: number;
  ratio: number;
  level: CapacityLevel;
  isOverLimit: boolean;
};

const encoder = new TextEncoder();

export function estimateWorkspaceCapacity(payload: SavedWorkspace): WorkspaceCapacity {
  const serialized = JSON.stringify(payload);
  const plainBytes = encoder.encode(serialized).byteLength;
  const estimatedCipherLength = Math.ceil(((plainBytes + 16) * 4) / 3);
  const ratio = estimatedCipherLength / MAX_CIPHERTEXT_LENGTH;
  const isOverLimit = estimatedCipherLength > MAX_CIPHERTEXT_LENGTH;
  const level: CapacityLevel = isOverLimit || ratio >= 0.95 ? 'danger' : ratio >= 0.75 ? 'warning' : 'normal';

  return {
    plainBytes,
    estimatedCipherLength,
    maxPlainBytes: MAX_PLAIN_PAYLOAD_BYTES,
    ratio,
    level,
    isOverLimit,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb >= 10 ? Math.round(kb) : kb.toFixed(1)} KB`;
  }
  return `${(kb / 1024).toFixed(2)} MB`;
}
