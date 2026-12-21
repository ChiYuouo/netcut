import type { TtlPreset } from '../store/noteStore';

export type DraftTab = {
  pageId: string;
  title: string;
  content: string;
};

export type WorkspaceDraft = {
  v: 1;
  savedAt: number;
  baseVersion: number;
  ttl: TtlPreset;
  activePageId?: string;
  tabs: DraftTab[];
};

export const DRAFT_KEY_PREFIX = 'netcut:draft:v1:';
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const DRAFT_MAX_BYTES = 512 * 1024;

const textEncoder = new TextEncoder();

export function readDraft(noteId: string): WorkspaceDraft | null {
  const storage = getStorage();
  if (!storage || !noteId) return null;

  const key = draftKey(noteId);
  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }

  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<WorkspaceDraft>;
    if (!isValidDraft(parsed)) {
      removeDraft(noteId);
      return null;
    }

    if (Date.now() - parsed.savedAt > DRAFT_MAX_AGE_MS) {
      removeDraft(noteId);
      return null;
    }

    return parsed;
  } catch {
    removeDraft(noteId);
    return null;
  }
}

export function writeDraft(
  noteId: string,
  draft: Omit<WorkspaceDraft, 'v' | 'savedAt'> & { savedAt?: number },
): boolean {
  const storage = getStorage();
  if (!storage || !noteId) return false;

  if (draft.ttl === 'burn') {
    removeDraft(noteId);
    return false;
  }

  if (isEmptyDefaultDraft(draft)) {
    removeDraft(noteId);
    return false;
  }

  const record: WorkspaceDraft = {
    v: 1,
    savedAt: draft.savedAt ?? Date.now(),
    baseVersion: draft.baseVersion,
    ttl: draft.ttl,
    activePageId: draft.activePageId,
    tabs: draft.tabs.map((tab) => ({
      pageId: tab.pageId,
      title: tab.title,
      content: tab.content,
    })),
  };

  try {
    const serialized = JSON.stringify(record);
    if (textEncoder.encode(serialized).byteLength > DRAFT_MAX_BYTES) {
      return false;
    }
    storage.setItem(draftKey(noteId), serialized);
    return true;
  } catch {
    return false;
  }
}

export function removeDraft(noteId: string): void {
  const storage = getStorage();
  if (!storage || !noteId) return;

  try {
    storage.removeItem(draftKey(noteId));
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions).
  }
}

export function isDraftDifferentFromWorkspace(
  draft: WorkspaceDraft,
  workspace: { ttl: TtlPreset; tabs: DraftTab[] },
): boolean {
  if (draft.ttl !== workspace.ttl) return true;
  if (draft.tabs.length !== workspace.tabs.length) return true;

  for (let index = 0; index < draft.tabs.length; index += 1) {
    const a = draft.tabs[index];
    const b = workspace.tabs[index];
    if (a.pageId !== b.pageId || a.title !== b.title || a.content !== b.content) {
      return true;
    }
  }

  return false;
}

export function isEmptyDefaultDraft(draft: { baseVersion: number; tabs: DraftTab[] }): boolean {
  if (draft.baseVersion > 0) return false;
  if (draft.tabs.length !== 1) return false;
  const only = draft.tabs[0];
  return only.content.length === 0 && (only.title === '' || only.title === '标签 1');
}

export function formatDraftTime(timestamp: number): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

function draftKey(noteId: string): string {
  return `${DRAFT_KEY_PREFIX}${noteId}`;
}

function isValidDraft(value: Partial<WorkspaceDraft> | null): value is WorkspaceDraft {
  if (!value || value.v !== 1) return false;
  if (typeof value.savedAt !== 'number' || !Number.isFinite(value.savedAt)) return false;
  if (typeof value.baseVersion !== 'number' || !Number.isInteger(value.baseVersion) || value.baseVersion < 0) {
    return false;
  }
  if (!isTtlPreset(value.ttl)) return false;
  if (!Array.isArray(value.tabs) || value.tabs.length === 0) return false;

  return value.tabs.every(
    (tab) =>
      Boolean(tab) &&
      typeof tab.pageId === 'string' &&
      typeof tab.title === 'string' &&
      typeof tab.content === 'string',
  );
}

function isTtlPreset(value: unknown): value is TtlPreset {
  return value === 'burn' || value === '1h' || value === '1d' || value === '3d' || value === '7d';
}

function getStorage(): Storage | null {
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}
