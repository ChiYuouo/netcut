import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  DRAFT_KEY_PREFIX,
  DRAFT_MAX_AGE_MS,
  DRAFT_MAX_BYTES,
  isDraftDifferentFromWorkspace,
  readDraft,
  removeDraft,
  writeDraft,
} from '../src/client/utils/draft.ts';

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

describe('local draft utility', () => {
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

  it('writes, reads, and removes a valid draft', () => {
    const saved = writeDraft('demo-1', {
      baseVersion: 2,
      ttl: '3d',
      activePageId: 'p1',
      tabs: [{ pageId: 'p1', title: '草稿页', content: '未保存内容' }],
    });
    assert.equal(saved, true);

    const draft = readDraft('demo-1');
    assert.ok(draft);
    assert.equal(draft.v, 1);
    assert.equal(draft.baseVersion, 2);
    assert.equal(draft.ttl, '3d');
    assert.equal(draft.tabs[0].content, '未保存内容');

    removeDraft('demo-1');
    assert.equal(readDraft('demo-1'), null);
  });

  it('skips blank default drafts and burn-after-read drafts', () => {
    const emptySaved = writeDraft('new-note', {
      baseVersion: 0,
      ttl: '1d',
      tabs: [{ pageId: 'p1', title: '标签 1', content: '' }],
    });
    assert.equal(emptySaved, false);
    assert.equal(readDraft('new-note'), null);

    const burnSaved = writeDraft('burn-note', {
      baseVersion: 0,
      ttl: 'burn',
      tabs: [{ pageId: 'p1', title: '秘密', content: '阅后即焚' }],
    });
    assert.equal(burnSaved, false);
    assert.equal(readDraft('burn-note'), null);

    // Clearing an existing cloud note IS a meaningful local edit.
    const clearedExisting = writeDraft('existing-note', {
      baseVersion: 1,
      ttl: '1d',
      tabs: [{ pageId: 'p1', title: '标签 1', content: '' }],
    });
    assert.equal(clearedExisting, true);
    assert.ok(readDraft('existing-note'));
  });

  it('purges expired or corrupted drafts on read', () => {
    writeDraft('expired-note', {
      baseVersion: 1,
      ttl: '1d',
      savedAt: Date.now() - DRAFT_MAX_AGE_MS - 1000,
      tabs: [{ pageId: 'p1', title: '过期', content: 'old' }],
    });
    assert.equal(readDraft('expired-note'), null);
    assert.equal(backingStore.has(`${DRAFT_KEY_PREFIX}expired-note`), false);

    backingStore.set(`${DRAFT_KEY_PREFIX}broken-note`, '{bad json');
    assert.equal(readDraft('broken-note'), null);
    assert.equal(backingStore.has(`${DRAFT_KEY_PREFIX}broken-note`), false);
  });

  it('rejects oversized drafts exceeding DRAFT_MAX_BYTES', () => {
    const tooLarge = writeDraft('huge-note', {
      baseVersion: 1,
      ttl: '1d',
      tabs: [{ pageId: 'p1', title: '大文本', content: 'a'.repeat(DRAFT_MAX_BYTES + 10) }],
    });
    assert.equal(tooLarge, false);
    assert.equal(readDraft('huge-note'), null);
  });

  it('compares draft against current workspace accurately', () => {
    writeDraft('diff-note', {
      baseVersion: 1,
      ttl: '1d',
      tabs: [{ pageId: 'p1', title: '标题', content: '内容' }],
    });
    const draft = readDraft('diff-note');
    assert.ok(draft);

    assert.equal(
      isDraftDifferentFromWorkspace(draft, {
        ttl: '1d',
        tabs: [{ pageId: 'p1', title: '标题', content: '内容' }],
      }),
      false,
    );
    assert.equal(
      isDraftDifferentFromWorkspace(draft, {
        ttl: '1d',
        tabs: [{ pageId: 'p1', title: '标题', content: '云端已改' }],
      }),
      true,
    );
    assert.equal(
      isDraftDifferentFromWorkspace(draft, {
        ttl: '3d',
        tabs: [{ pageId: 'p1', title: '标题', content: '内容' }],
      }),
      true,
    );
  });
});
