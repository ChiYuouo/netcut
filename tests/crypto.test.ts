import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  clearDerivedKeyCache,
  createNoteId,
  decryptWithKey,
  decryptWorkspaceText,
  deriveUnlockMaterials,
  encryptWorkspaceText,
} from '../src/client/utils/crypto.ts';

describe('crypto utilities', () => {
  beforeEach(() => {
    clearDerivedKeyCache();
  });

  it('encrypts and decrypts unicode text without a password', async () => {
    const noteId = 'sync-demo_1';
    const plainText = '你好 NetCut!\nLine 2 🚀\n{"v":1}';

    const encrypted = await encryptWorkspaceText(plainText, noteId);
    assert.equal(encrypted.authToken, undefined);
    assert.equal(encrypted.salt.length, 22);
    assert.equal(encrypted.kdfIterations, 600_000);

    const decrypted = await decryptWorkspaceText(encrypted.ciphertext, encrypted.iv, noteId, {
      salt: encrypted.salt,
      kdfIterations: encrypted.kdfIterations,
    });
    assert.equal(decrypted, plainText);
  });

  it('encrypts and decrypts with password and derives authToken', async () => {
    const noteId = 'secret-room';
    const password = 'correct horse battery staple';
    const plainText = 'top secret payload';

    const encrypted = await encryptWorkspaceText(plainText, noteId, { password });
    assert.equal(typeof encrypted.authToken, 'string');
    assert.equal(encrypted.authToken?.length, 43);

    const materials = await deriveUnlockMaterials(noteId, password, encrypted.salt, encrypted.kdfIterations);
    assert.equal(materials.authToken, encrypted.authToken);

    const decrypted = await decryptWithKey(encrypted.ciphertext, encrypted.iv, noteId, materials.encKey);
    assert.equal(decrypted, plainText);
  });

  it('rejects wrong password, mismatched noteId (AAD), and tampered ciphertext', async () => {
    const noteId = 'aad-check';
    const encrypted = await encryptWorkspaceText('sensitive text', noteId, { password: 'right-password' });

    await assert.rejects(() =>
      decryptWorkspaceText(
        encrypted.ciphertext,
        encrypted.iv,
        noteId,
        { salt: encrypted.salt, kdfIterations: encrypted.kdfIterations },
        'wrong-password',
      ),
    );

    await assert.rejects(() =>
      decryptWorkspaceText(
        encrypted.ciphertext,
        encrypted.iv,
        'other-note-id',
        { salt: encrypted.salt, kdfIterations: encrypted.kdfIterations },
        'right-password',
      ),
    );

    const tampered = `${encrypted.ciphertext.slice(0, -1)}${encrypted.ciphertext.endsWith('A') ? 'B' : 'A'}`;
    await assert.rejects(() =>
      decryptWorkspaceText(
        tampered,
        encrypted.iv,
        noteId,
        { salt: encrypted.salt, kdfIterations: encrypted.kdfIterations },
        'right-password',
      ),
    );
  });

  it('caches derived keys and evicts them via clearDerivedKeyCache', async () => {
    const noteId = 'cache-test';
    const encrypted = await encryptWorkspaceText('hello cache', noteId, { password: 'pw-1' });

    const first = await deriveUnlockMaterials(noteId, 'pw-1', encrypted.salt, encrypted.kdfIterations);
    const second = await deriveUnlockMaterials(noteId, 'pw-1', encrypted.salt, encrypted.kdfIterations);

    assert.equal(first.encKey, second.encKey);
    assert.equal(first.authToken, second.authToken);

    clearDerivedKeyCache(noteId);
    const third = await deriveUnlockMaterials(noteId, 'pw-1', encrypted.salt, encrypted.kdfIterations);
    assert.notEqual(first.encKey, third.encKey);
    assert.equal(first.authToken, third.authToken);
  });

  it('validates salt length, kdf iterations, and note id format', async () => {
    const noteId = createNoteId();
    assert.match(noteId, /^[A-Za-z0-9_-]{22}$/);

    await assert.rejects(() => deriveUnlockMaterials(noteId, 'pw', 'AAAA', 600_000), /Invalid encryption salt/);

    const validSalt = 'AAAAAAAAAAAAAAAAAAAAAA';
    await assert.rejects(
      () => deriveUnlockMaterials(noteId, 'pw', validSalt, 100_000),
      /Unsupported key derivation parameters/,
    );
  });
});
