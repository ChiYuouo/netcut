import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  estimateWorkspaceCapacity,
  formatBytes,
  MAX_PLAIN_PAYLOAD_BYTES,
} from '../src/client/utils/capacity.ts';

describe('capacity utility', () => {
  it('classifies normal, warning, danger, and over-limit payloads', () => {
    const small = estimateWorkspaceCapacity({
      v: 1,
      tabs: [{ pageId: 'p1', title: '标题', content: 'hello' }],
    });
    assert.equal(small.level, 'normal');
    assert.equal(small.isOverLimit, false);
    assert.equal(small.maxPlainBytes, MAX_PLAIN_PAYLOAD_BYTES);

    const warning = estimateWorkspaceCapacity({
      v: 1,
      tabs: [{ pageId: 'p1', title: '标题', content: 'a'.repeat(Math.floor(MAX_PLAIN_PAYLOAD_BYTES * 0.8)) }],
    });
    assert.equal(warning.level, 'warning');
    assert.equal(warning.isOverLimit, false);

    const danger = estimateWorkspaceCapacity({
      v: 1,
      tabs: [{ pageId: 'p1', title: '标题', content: 'a'.repeat(Math.floor(MAX_PLAIN_PAYLOAD_BYTES * 0.96)) }],
    });
    assert.equal(danger.level, 'danger');
    assert.equal(danger.isOverLimit, false);

    const over = estimateWorkspaceCapacity({
      v: 1,
      tabs: [{ pageId: 'p1', title: '标题', content: 'a'.repeat(MAX_PLAIN_PAYLOAD_BYTES + 100) }],
    });
    assert.equal(over.level, 'danger');
    assert.equal(over.isOverLimit, true);
  });

  it('formats byte sizes cleanly', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(2048), '2.0 KB');
    assert.equal(formatBytes(12 * 1024), '12 KB');
    assert.equal(formatBytes(MAX_PLAIN_PAYLOAD_BYTES), '384 KB');
  });
});
