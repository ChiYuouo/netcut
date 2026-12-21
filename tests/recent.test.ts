import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  clearRecentWorkspaces,
  MAX_RECENT_WORKSPACES,
  readRecentWorkspaces,
  RECENT_WORKSPACES_KEY,
  recordRecentWorkspace,
  removeRecentWorkspace,
} from '../src/client/utils/recent.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  const storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  } satisfies Storage;

  return { store, storage };
}

describe('recent workspaces utility', () => {
  let backingStore: Map<string, string>;

  beforeEach(() => {
    const mock = createMemoryStorage();
    backingStore = mock.store;
    Object.defineProperty(globalThis, 'localStorage', {
      value: mock.storage,
      configurable: true,
      writable: true,
    });
  });

  it('records, deduplicates, orders by latest visit, and caps list length', () => {
    for (let i = 1; i <= MAX_RECENT_WORKSPACES + 2; i += 1) {
      recordRecentWorkspace(`note-${i}`, { now: i * 1000, passwordProtected: i % 2 === 0 });
    }

    const list = readRecentWorkspaces();
    assert.equal(list.length, MAX_RECENT_WORKSPACES);
    assert.equal(list[0].noteId, `note-${MAX_RECENT_WORKSPACES + 2}`);
    assert.equal(list[0].passwordProtected, true);

    recordRecentWorkspace('note-5', { now: 99_999 });
    const updated = readRecentWorkspaces();
    assert.equal(updated.length, MAX_RECENT_WORKSPACES);
    assert.equal(updated[0].noteId, 'note-5');
    assert.equal(updated[0].passwordProtected, false);
  });

  it('ignores invalid IDs and corrupted storage values', () => {
    backingStore.set(RECENT_WORKSPACES_KEY, '{not json');
    assert.deepEqual(readRecentWorkspaces(), []);

    backingStore.set(
      RECENT_WORKSPACES_KEY,
      JSON.stringify([
        { noteId: 'bad id!', lastVisitedAt: 1000 },
        { noteId: 'good-id', lastVisitedAt: 2000, passwordProtected: true },
        { noteId: 'good-id', lastVisitedAt: 1500, passwordProtected: false },
      ]),
    );
    const list = readRecentWorkspaces();
    assert.equal(list.length, 1);
    assert.equal(list[0].noteId, 'good-id');
    assert.equal(list[0].passwordProtected, true);
  });

  it('removes individual entries and clears all entries', () => {
    recordRecentWorkspace('alpha', { now: 1000 });
    recordRecentWorkspace('beta', { now: 2000 });

    const remaining = removeRecentWorkspace('beta');
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].noteId, 'alpha');

    clearRecentWorkspaces();
    assert.deepEqual(readRecentWorkspaces(), []);
    assert.equal(backingStore.has(RECENT_WORKSPACES_KEY), false);
  });
});
