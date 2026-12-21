export type RecentWorkspace = {
  noteId: string;
  lastVisitedAt: number;
  passwordProtected?: boolean;
};

export const RECENT_WORKSPACES_KEY = 'netcut:recent:v1';
export const MAX_RECENT_WORKSPACES = 8;

const NOTE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function readRecentWorkspaces(): RecentWorkspace[] {
  const storage = getStorage();
  if (!storage) return [];

  let raw: string | null = null;
  try {
    raw = storage.getItem(RECENT_WORKSPACES_KEY);
  } catch {
    return [];
  }

  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<string>();
    const valid: RecentWorkspace[] = [];

    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const candidate = item as Partial<RecentWorkspace>;
      if (typeof candidate.noteId !== 'string' || !NOTE_ID_PATTERN.test(candidate.noteId)) continue;
      if (typeof candidate.lastVisitedAt !== 'number' || !Number.isFinite(candidate.lastVisitedAt)) continue;
      if (seen.has(candidate.noteId)) continue;

      seen.add(candidate.noteId);
      valid.push({
        noteId: candidate.noteId,
        lastVisitedAt: candidate.lastVisitedAt,
        passwordProtected: Boolean(candidate.passwordProtected),
      });
    }

    return valid.sort((a, b) => b.lastVisitedAt - a.lastVisitedAt).slice(0, MAX_RECENT_WORKSPACES);
  } catch {
    return [];
  }
}

export function recordRecentWorkspace(
  noteId: string,
  options?: { passwordProtected?: boolean; now?: number },
): RecentWorkspace[] {
  if (!NOTE_ID_PATTERN.test(noteId)) return readRecentWorkspaces();

  const existingList = readRecentWorkspaces();
  const previous = existingList.find((item) => item.noteId === noteId);
  const nextEntry: RecentWorkspace = {
    noteId,
    lastVisitedAt: options?.now ?? Date.now(),
    passwordProtected:
      options?.passwordProtected !== undefined ? options.passwordProtected : Boolean(previous?.passwordProtected),
  };

  const nextList = [nextEntry, ...existingList.filter((item) => item.noteId !== noteId)].slice(
    0,
    MAX_RECENT_WORKSPACES,
  );
  persistRecentWorkspaces(nextList);
  return nextList;
}

export function removeRecentWorkspace(noteId: string): RecentWorkspace[] {
  const nextList = readRecentWorkspaces().filter((item) => item.noteId !== noteId);
  persistRecentWorkspaces(nextList);
  return nextList;
}

export function clearRecentWorkspaces(): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.removeItem(RECENT_WORKSPACES_KEY);
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions).
  }
}

function persistRecentWorkspaces(list: RecentWorkspace[]): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    if (list.length === 0) {
      storage.removeItem(RECENT_WORKSPACES_KEY);
      return;
    }
    storage.setItem(RECENT_WORKSPACES_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors (e.g. quota exceeded or private mode).
  }
}

function getStorage(): Storage | null {
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}
