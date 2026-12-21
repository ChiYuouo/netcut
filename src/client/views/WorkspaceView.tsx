import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Flame, GitMerge, History, RotateCw } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { accessNote, ApiError, burnNote, fetchNote, saveNote, type NoteMetadataResponse } from '../api';
import { EditorPane } from '../components/EditorPane';
import { Header } from '../components/Header';
import { MobileActionSheet } from '../components/MobileActionSheet';
import { PasswordDialog } from '../components/PasswordDialog';
import { Sidebar } from '../components/Sidebar';
import { ttlOptions, useNoteStore, type SavedWorkspace, type TtlPreset } from '../store/noteStore';
import { estimateWorkspaceCapacity } from '../utils/capacity';
import {
  clearDerivedKeyCache,
  decryptWithKey,
  decryptWorkspaceText,
  deriveUnlockMaterials,
  encryptWorkspaceText,
} from '../utils/crypto';
import {
  formatDraftTime,
  isDraftDifferentFromWorkspace,
  readDraft,
  removeDraft,
  writeDraft,
  type WorkspaceDraft,
} from '../utils/draft';
import { navigateWithTransition } from '../utils/navigation';
import { recordRecentWorkspace, removeRecentWorkspace } from '../utils/recent';
import { formatRemaining } from '../utils/time';

type SaveOptions = {
  passwordOverride?: string;
  passwordProtectedOverride?: boolean;
  ttlOverride?: TtlPreset;
  force?: boolean;
};

type WorkspaceLoadState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'burn-confirm'; meta: NoteMetadataResponse }
  | { status: 'locked'; meta: NoteMetadataResponse }
  | { status: 'error'; message: string };

type ConflictState = {
  message: string;
  currentVersion?: number;
};

type PasswordDialogState = {
  open: boolean;
  mode: 'manage' | 'unlock';
};

const NOTE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const LOAD_TOAST_ID = 'workspace-load';
const SAVE_TOAST_ID = 'workspace-save';

export function WorkspaceView() {
  const { noteId = '' } = useParams();
  const navigate = useNavigate();
  const {
    tabs,
    activeId,
    addTab,
    closeTab,
    ensureWorkspace,
    replaceWorkspace,
    reset,
    setActive,
    updateActive,
    updateWorkspace,
  } = useNoteStore();
  const workspaceTabs = tabs.filter((tab) => tab.noteId === noteId);
  const active = workspaceTabs.find((tab) => tab.localId === activeId) || workspaceTabs[0];
  const [loadStates, setLoadStates] = useState<Record<string, WorkspaceLoadState>>({});
  const [conflictState, setConflictState] = useState<ConflictState | null>(null);
  const [pendingDraft, setPendingDraft] = useState<WorkspaceDraft | null>(null);
  const [passwordDialog, setPasswordDialog] = useState<PasswordDialogState>({ open: false, mode: 'manage' });
  const [passwordError, setPasswordError] = useState('');
  const [dialogSubmitting, setDialogSubmitting] = useState(false);
  const [consumingBurn, setConsumingBurn] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [refreshConfirmOpen, setRefreshConfirmOpen] = useState(false);
  const [destroyConfirmOpen, setDestroyConfirmOpen] = useState(false);
  const [destroying, setDestroying] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [saveSignal, setSaveSignal] = useState<{ kind: 'success' | 'error'; seq: number } | null>(null);
  const [tick, setTick] = useState(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const loadSeqRef = useRef(0);
  const saveActionRef = useRef<() => void>(() => {});
  const copyTextTimerRef = useRef<number | null>(null);
  const copyLinkTimerRef = useRef<number | null>(null);

  const loadState: WorkspaceLoadState = loadStates[noteId] ?? { status: 'loading' };
  const isWorkspaceReady = loadState.status === 'ready';
  const activeTtl = useMemo(() => ttlOptions.find((option) => option.value === active?.ttl) || ttlOptions[2], [active]);
  const countdown = useMemo(() => {
    void tick;
    return formatRemaining(active?.expiresAt);
  }, [active?.expiresAt, tick]);
  const canEdit = Boolean(active) && isWorkspaceReady;
  const canSave = canEdit && active?.saveState !== 'saving';
  const hasUnsavedChanges = isWorkspaceReady && workspaceTabs.some((tab) => tab.saveState === 'dirty');
  const workspaceCapacity = useMemo(() => {
    if (!active) return undefined;
    return estimateWorkspaceCapacity({
      v: 1,
      activePageId: active.pageId,
      passwordProtected: active.passwordProtected,
      ttl: active.ttl,
      tabs: workspaceTabs.map((tab) => ({
        pageId: tab.pageId,
        title: tab.title,
        content: tab.content,
      })),
    });
  }, [active?.pageId, active?.passwordProtected, active?.ttl, workspaceTabs]);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 30_000);
    return () => {
      window.clearInterval(timer);
      if (copyTextTimerRef.current) window.clearTimeout(copyTextTimerRef.current);
      if (copyLinkTimerRef.current) window.clearTimeout(copyLinkTimerRef.current);
    };
  }, []);

  const canDraftPersist =
    Boolean(active) &&
    isWorkspaceReady &&
    !active?.passwordProtected &&
    !active?.burnAfterRead &&
    active?.ttl !== 'burn';

  function persistCurrentDraft() {
    if (!canDraftPersist) return;
    const storeState = useNoteStore.getState();
    const currentTabs = storeState.tabs.filter((tab) => tab.noteId === noteId);
    const currentActive = currentTabs.find((tab) => tab.localId === storeState.activeId) || currentTabs[0];
    if (!currentActive || currentActive.passwordProtected || currentActive.burnAfterRead || currentActive.ttl === 'burn') {
      return;
    }
    writeDraft(noteId, {
      baseVersion: currentActive.version,
      ttl: currentActive.ttl,
      activePageId: currentActive.pageId,
      tabs: currentTabs.map((tab) => ({
        pageId: tab.pageId,
        title: tab.title,
        content: tab.content,
      })),
    });
  }

  useEffect(() => {
    if (!noteId || !NOTE_ID_PATTERN.test(noteId)) {
      navigate('/', { replace: true });
      return;
    }

    setConflictState(null);
    setPendingDraft(null);
    setLeaveConfirmOpen(false);
    setRefreshConfirmOpen(false);
    setDestroyConfirmOpen(false);
    setCopiedText(false);
    setCopiedLink(false);
    setPasswordDialog((current) => ({ ...current, open: false }));
    setPasswordError('');
    setMobileSheetOpen(false);
    setSaveSignal(null);
    ensureWorkspace(noteId);

    if (loadStates[noteId]?.status === 'ready') {
      return;
    }

    const controller = new AbortController();
    void loadWorkspace(noteId, undefined, controller.signal);
    return () => {
      controller.abort();
      toast.dismiss(LOAD_TOAST_ID);
    };
  }, [noteId]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      persistCurrentDraft();
      event.preventDefault();
      event.returnValue = '';
    }

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges, canDraftPersist, noteId]);

  useEffect(() => {
    if (!hasUnsavedChanges || !canDraftPersist) return;

    const timer = window.setTimeout(() => {
      persistCurrentDraft();
      setPendingDraft(null);
    }, 500);

    return () => window.clearTimeout(timer);
  }, [
    hasUnsavedChanges,
    canDraftPersist,
    noteId,
    active?.localId,
    active?.ttl,
    active?.version,
    workspaceTabs,
  ]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveActionRef.current();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!active) {
    return (
      <div className="grid min-h-screen place-items-center bg-muted/30 text-muted-foreground">
        正在打开工作台...
      </div>
    );
  }

  const activeTab = active;

  function setNoteLoadState(targetNoteId: string, nextState: WorkspaceLoadState) {
    setLoadStates((current) => ({ ...current, [targetNoteId]: nextState }));
  }

  function openPasswordDialog(mode: 'manage' | 'unlock') {
    setPasswordError('');
    setPasswordDialog({ open: true, mode });
  }

  function closePasswordDialog() {
    setPasswordDialog((current) => ({ ...current, open: false }));
  }

  async function loadWorkspace(targetNoteId: string, password?: string, externalSignal?: AbortSignal) {
    abortControllerRef.current?.abort();
    const localController = externalSignal ? null : new AbortController();
    const signal = externalSignal ?? localController?.signal;
    if (localController) {
      abortControllerRef.current = localController;
    }

    const seq = ++loadSeqRef.current;
    const isStale = () => Boolean(signal?.aborted) || loadSeqRef.current !== seq;

    setNoteLoadState(targetNoteId, { status: 'loading' });
    setConflictState(null);
    setPendingDraft(null);
    setPasswordError('');
    const loadingTimer = window.setTimeout(() => {
      if (!isStale()) {
        toast.loading('正在读取云端剪切板...', { id: LOAD_TOAST_ID });
      }
    }, 250);

    let lockedMeta: NoteMetadataResponse | null = null;

    try {
      const note = await fetchNote(targetNoteId, signal);
      if (isStale()) return;

      if (note.locked) {
        removeDraft(targetNoteId);
        setPendingDraft(null);
        if (note.password_protected) {
          lockedMeta = note;
          if (!password) {
            setNoteLoadState(targetNoteId, { status: 'locked', meta: note });
            openPasswordDialog('unlock');
            toast.info('该剪切板需要密码', { id: LOAD_TOAST_ID });
            return;
          }

          const { encKey, authToken } = await deriveUnlockMaterials(
            targetNoteId,
            password,
            note.salt,
            note.kdf_iterations,
          );
          if (isStale()) return;

          const unlocked = await accessNote(targetNoteId, authToken, signal);
          if (isStale()) return;

          const decrypted = await decryptWithKey(unlocked.ciphertext, unlocked.iv, targetNoteId, encKey);
          if (isStale()) return;

          const payload = parseWorkspacePayload(decrypted, targetNoteId);
          replaceWorkspace(targetNoteId, payload, {
            password,
            passwordProtected: true,
            authToken: unlocked.burned ? undefined : authToken,
            salt: unlocked.burned ? undefined : unlocked.salt,
            version: unlocked.burned ? 0 : unlocked.version,
            ttl: unlocked.burn_after_read ? 'burn' : payload.ttl || inferTtlFromDates(unlocked.expires_at, unlocked.updated_at),
            permission: unlocked.permission,
            burnAfterRead: unlocked.burn_after_read,
            createdAt: unlocked.created_at,
            updatedAt: unlocked.updated_at,
            expiresAt: unlocked.expires_at,
            isOwner: true,
          });
          if (unlocked.burned) {
            removeRecentWorkspace(targetNoteId);
          } else {
            recordRecentWorkspace(targetNoteId, { passwordProtected: true });
          }
          setNoteLoadState(targetNoteId, { status: 'ready' });
          closePasswordDialog();
          toast.success(unlocked.burned ? '已读取，服务端内容已自动焚毁' : '已读取最新保存内容', { id: LOAD_TOAST_ID });
          return;
        }

        if (note.burn_after_read) {
          setNoteLoadState(targetNoteId, { status: 'burn-confirm', meta: note });
          toast.warning('该剪切板为阅后即焚，确认后查看', { id: LOAD_TOAST_ID });
          return;
        }
      }

      if (note.locked) {
        return;
      }

      const decrypted = await decryptWorkspaceText(note.ciphertext, note.iv, targetNoteId, {
        salt: note.salt,
        kdfIterations: note.kdf_iterations,
      });
      if (isStale()) return;

      const payload = parseWorkspacePayload(decrypted, targetNoteId);
      const nextTtl = payload.ttl || inferTtlFromDates(note.expires_at, note.updated_at);
      replaceWorkspace(targetNoteId, payload, {
        password: undefined,
        passwordProtected: false,
        authToken: undefined,
        salt: note.salt,
        version: note.version,
        ttl: nextTtl,
        permission: note.permission,
        burnAfterRead: note.burn_after_read,
        createdAt: note.created_at,
        updatedAt: note.updated_at,
        expiresAt: note.expires_at,
        isOwner: true,
      });
      if (!note.burn_after_read && nextTtl !== 'burn') {
        recordRecentWorkspace(targetNoteId, { passwordProtected: false });
        const draft = readDraft(targetNoteId);
        if (draft && isDraftDifferentFromWorkspace(draft, { ttl: nextTtl, tabs: payload.tabs })) {
          setPendingDraft(draft);
        } else if (draft) {
          removeDraft(targetNoteId);
        }
      } else {
        removeDraft(targetNoteId);
      }
      setNoteLoadState(targetNoteId, { status: 'ready' });
      closePasswordDialog();
      toast.success('已读取保存内容', { id: LOAD_TOAST_ID });
    } catch (error) {
      if (isStale() || (error instanceof DOMException && error.name === 'AbortError')) {
        return;
      }

      if (error instanceof ApiError && error.status === 404) {
        updateWorkspace(targetNoteId, {
          version: 0,
          salt: undefined,
          authToken: undefined,
          password: undefined,
          passwordProtected: false,
        });
        const currentTabs = useNoteStore.getState().tabs.filter((tab) => tab.noteId === targetNoteId);
        const currentTtl = currentTabs[0]?.ttl || '1d';
        const draft = readDraft(targetNoteId);
        if (draft && isDraftDifferentFromWorkspace(draft, { ttl: currentTtl, tabs: currentTabs })) {
          setPendingDraft(draft);
        } else if (draft) {
          removeDraft(targetNoteId);
        }
        setNoteLoadState(targetNoteId, { status: 'ready' });
        toast.success('已新建云端剪切板', { id: LOAD_TOAST_ID, description: targetNoteId });
        return;
      }

      if (password && lockedMeta) {
        setNoteLoadState(targetNoteId, { status: 'locked', meta: lockedMeta });
        openPasswordDialog('unlock');
        if (error instanceof ApiError && error.status === 403) {
          setPasswordError('云端密码已变更，请输入最新密码');
          toast.error('云端密码已变更', { id: LOAD_TOAST_ID });
          return;
        }
        const msg =
          error instanceof ApiError || error instanceof TypeError ? '网络或服务端异常，请稍后重试' : '密码不正确，请重新输入';
        setPasswordError(msg);
        toast.error(msg, { id: LOAD_TOAST_ID });
        return;
      }

      const errorMessage =
        error instanceof ApiError
          ? `读取失败 (${error.status})：${error.message}`
          : error instanceof TypeError
            ? '网络连接异常，无法读取云端内容，请重试'
            : '读取失败：该名称下的数据无法解密，已锁定编辑以防覆盖';

      setPasswordError('');
      setNoteLoadState(targetNoteId, { status: 'error', message: errorMessage });
      toast.error(errorMessage, { id: LOAD_TOAST_ID });
    } finally {
      window.clearTimeout(loadingTimer);
    }
  }

  async function consumeBurnNote() {
    if (loadState.status !== 'burn-confirm' || consumingBurn) return;
    setConsumingBurn(true);
    toast.loading('正在读取并销毁服务端内容...', { id: LOAD_TOAST_ID });

    try {
      const unlocked = await accessNote(noteId);
      const decrypted = await decryptWorkspaceText(unlocked.ciphertext, unlocked.iv, noteId, {
        salt: unlocked.salt,
        kdfIterations: unlocked.kdf_iterations,
      });
      const payload = parseWorkspacePayload(decrypted, noteId);

      replaceWorkspace(noteId, payload, {
        password: undefined,
        passwordProtected: false,
        authToken: undefined,
        salt: undefined,
        version: 0,
        ttl: 'burn',
        permission: unlocked.permission,
        burnAfterRead: true,
        createdAt: unlocked.created_at,
        updatedAt: unlocked.updated_at,
        expiresAt: unlocked.expires_at,
        isOwner: true,
      });
      removeRecentWorkspace(noteId);
      setNoteLoadState(noteId, { status: 'ready' });
      toast.success('已读取，服务端内容已自动焚毁', { id: LOAD_TOAST_ID });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        removeRecentWorkspace(noteId);
        setNoteLoadState(noteId, { status: 'error', message: '该阅后即焚内容已被他人查看销毁或已过期' });
        toast.error('内容已被查看销毁或已过期', { id: LOAD_TOAST_ID });
      } else {
        const message = error instanceof Error ? error.message : '读取失败，请重试';
        setNoteLoadState(noteId, { status: 'error', message });
        toast.error(message, { id: LOAD_TOAST_ID });
      }
    } finally {
      setConsumingBurn(false);
    }
  }

  async function unlockWorkspace(password: string) {
    if (loadState.status !== 'locked' || dialogSubmitting) return;
    const meta = loadState.meta;

    setDialogSubmitting(true);
    setPasswordError('');

    try {
      const { encKey, authToken } = await deriveUnlockMaterials(noteId, password, meta.salt, meta.kdf_iterations);
      const unlocked = await accessNote(noteId, authToken);
      const decrypted = await decryptWithKey(unlocked.ciphertext, unlocked.iv, noteId, encKey);
      const payload = parseWorkspacePayload(decrypted, noteId);

      replaceWorkspace(noteId, payload, {
        password,
        passwordProtected: true,
        authToken: unlocked.burned ? undefined : authToken,
        salt: unlocked.burned ? undefined : unlocked.salt,
        version: unlocked.burned ? 0 : unlocked.version,
        ttl: unlocked.burn_after_read ? 'burn' : payload.ttl || inferTtlFromDates(unlocked.expires_at, unlocked.updated_at),
        permission: unlocked.permission,
        burnAfterRead: unlocked.burn_after_read,
        createdAt: unlocked.created_at,
        updatedAt: unlocked.updated_at,
        expiresAt: unlocked.expires_at,
        isOwner: true,
      });
      if (unlocked.burned) {
        removeRecentWorkspace(noteId);
      } else {
        recordRecentWorkspace(noteId, { passwordProtected: true });
      }
      setNoteLoadState(noteId, { status: 'ready' });
      closePasswordDialog();
      toast.success(unlocked.burned ? '已解锁读取，服务端内容已自动焚毁' : '已解锁并读取内容', { id: LOAD_TOAST_ID });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        removeRecentWorkspace(noteId);
        closePasswordDialog();
        setNoteLoadState(noteId, { status: 'error', message: '该剪切板已被销毁或已过期' });
        toast.error('剪切板不存在或已过期', { id: LOAD_TOAST_ID });
      } else if (error instanceof ApiError && error.status === 403) {
        setPasswordError('密码不正确，请重新输入');
        toast.error('密码不正确', { id: LOAD_TOAST_ID });
      } else if (error instanceof ApiError || error instanceof TypeError) {
        setPasswordError('网络或服务端异常，请稍后重试');
        toast.error('网络或服务端异常', { id: LOAD_TOAST_ID });
      } else {
        setPasswordError('密码不正确，请重新输入');
        toast.error('密码不正确', { id: LOAD_TOAST_ID });
      }
    } finally {
      setDialogSubmitting(false);
    }
  }

  function updateContent(content: string) {
    if (!canEdit) return;
    updateActive({
      content,
      saveState: 'dirty',
      error: undefined,
    });
  }

  function updateTitle(title: string) {
    if (!canEdit) return;
    updateActive({ title: title.slice(0, 40), saveState: 'dirty', error: undefined });
  }

  async function saveWorkspace(options: SaveOptions = {}): Promise<{ ok: boolean; error?: string }> {
    if (!canEdit) {
      const error = '工作区尚未就绪，暂不可保存';
      toast.warning(error);
      return { ok: false, error };
    }

    const storeState = useNoteStore.getState();
    const currentTabs = storeState.tabs.filter((tab) => tab.noteId === noteId);
    const currentActive = currentTabs.find((tab) => tab.localId === storeState.activeId) || currentTabs[0];
    if (!currentActive || currentActive.saveState === 'saving') {
      return { ok: false, error: '当前正在保存中，请稍候' };
    }

    const ttlValue = options.ttlOverride || currentActive.ttl;
    const ttl = ttlOptions.find((option) => option.value === ttlValue) || activeTtl;
    const permission = 'editable';
    const isPasswordChange = options.passwordProtectedOverride !== undefined || options.passwordOverride !== undefined;
    const nextPasswordProtected = options.passwordProtectedOverride ?? currentActive.passwordProtected;
    const nextPassword =
      options.passwordOverride !== undefined ? options.passwordOverride || undefined : currentActive.password;
    const reuseSalt = !isPasswordChange && currentActive.version > 0 ? currentActive.salt : undefined;

    const payload: SavedWorkspace = {
      v: 1,
      activePageId: currentActive.pageId,
      passwordProtected: nextPasswordProtected,
      ttl: ttlValue,
      tabs: currentTabs.map((tab) => ({
        pageId: tab.pageId,
        title: tab.title,
        content: tab.content,
      })),
    };
    const serializedPayload = JSON.stringify(payload);
    const capacity = estimateWorkspaceCapacity(payload);
    if (capacity.isOverLimit) {
      const error = '内容超过单次保存上限（约 384 KB），请精简或拆分后再保存';
      setSaveSignal((prev) => ({ kind: 'error', seq: (prev?.seq ?? 0) + 1 }));
      toast.error(error);
      return { ok: false, error };
    }

    updateWorkspace(currentActive.noteId, { saveState: 'saving', error: undefined });
    const savingTimer = window.setTimeout(() => {
      toast.loading('正在保存当前名称下的所有标签...', { id: SAVE_TOAST_ID });
    }, 250);

    try {
      if (isPasswordChange) {
        clearDerivedKeyCache(currentActive.noteId);
      }
      const encrypted = await encryptWorkspaceText(serializedPayload, currentActive.noteId, {
        password: nextPassword,
        reuseSalt,
      });
      const saved = await saveNote(
        currentActive.noteId,
        {
          ciphertext: encrypted.ciphertext,
          iv: encrypted.iv,
          salt: encrypted.salt,
          kdf_iterations: encrypted.kdfIterations,
          ttl_seconds: ttl.seconds,
          permission,
          burn_after_read: ttl.burn,
          password_protected: nextPasswordProtected,
          auth_token: encrypted.authToken,
          expected_version: options.force ? undefined : currentActive.version,
          force: options.force,
        },
        currentActive.authToken,
      );

      removeDraft(currentActive.noteId);
      setPendingDraft(null);
      if (ttl.burn) {
        removeRecentWorkspace(currentActive.noteId);
      } else {
        recordRecentWorkspace(currentActive.noteId, { passwordProtected: nextPasswordProtected });
      }
      setConflictState(null);
      updateWorkspace(currentActive.noteId, {
        password: nextPassword,
        passwordProtected: nextPasswordProtected,
        authToken: encrypted.authToken,
        salt: encrypted.salt,
        version: saved.version,
        saveState: 'saved',
        burnAfterRead: saved.burn_after_read,
        createdAt: saved.created_at,
        updatedAt: saved.updated_at,
        expiresAt: saved.expires_at,
        ttl: ttlValue,
        permission,
      });
      setSaveSignal((prev) => ({ kind: 'success', seq: (prev?.seq ?? 0) + 1 }));
      toast.success('保存成功', { id: SAVE_TOAST_ID });
      return { ok: true };
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setConflictState({
          message: error.message,
          currentVersion: error.currentVersion,
        });
        updateWorkspace(currentActive.noteId, {
          saveState: 'error',
          error: error.message,
        });
        setSaveSignal((prev) => ({ kind: 'error', seq: (prev?.seq ?? 0) + 1 }));
        toast.warning(error.message, { id: SAVE_TOAST_ID });
        return { ok: false, error: error.message };
      }

      if (error instanceof ApiError && error.status === 403) {
        const message = '密码验证失败，可能已在其他设备更改密码，请重新加载';
        updateWorkspace(currentActive.noteId, {
          saveState: 'error',
          error: message,
        });
        setSaveSignal((prev) => ({ kind: 'error', seq: (prev?.seq ?? 0) + 1 }));
        toast.error(message, { id: SAVE_TOAST_ID });
        return { ok: false, error: message };
      }

      const message = error instanceof Error ? error.message : '保存失败';
      updateWorkspace(currentActive.noteId, {
        saveState: 'error',
        error: message,
      });
      setSaveSignal((prev) => ({ kind: 'error', seq: (prev?.seq ?? 0) + 1 }));
      toast.error(message, { id: SAVE_TOAST_ID });
      return { ok: false, error: message };
    } finally {
      window.clearTimeout(savingTimer);
    }
  }

  saveActionRef.current = () => {
    if (canSave) {
      void saveWorkspace();
    }
  };

  async function saveManagedPassword(password: string) {
    if (!canEdit || dialogSubmitting) return;
    setDialogSubmitting(true);
    setPasswordError('');
    try {
      const result = await saveWorkspace({ passwordOverride: password, passwordProtectedOverride: true });
      if (!result.ok) {
        setPasswordError(result.error || '密码保存失败，请稍后重试');
        return;
      }
      closePasswordDialog();
      toast.success('访问密码已保存并生效', { id: SAVE_TOAST_ID });
    } finally {
      setDialogSubmitting(false);
    }
  }

  async function removePassword() {
    if (!canEdit || dialogSubmitting) return;
    setDialogSubmitting(true);
    setPasswordError('');
    try {
      const result = await saveWorkspace({ passwordOverride: '', passwordProtectedOverride: false });
      if (!result.ok) {
        setPasswordError(result.error || '移除密码失败，请稍后重试');
        return;
      }
      closePasswordDialog();
      toast.success('访问密码已移除', { id: SAVE_TOAST_ID });
    } finally {
      setDialogSubmitting(false);
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(activeTab.content);
      setCopiedText(true);
      if (copyTextTimerRef.current) window.clearTimeout(copyTextTimerRef.current);
      copyTextTimerRef.current = window.setTimeout(() => setCopiedText(false), 1600);
      toast.success('内容已复制');
    } catch {
      toast.error('复制失败，请检查浏览器剪贴板权限或手动复制');
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(activeTab.shareUrl);
      setCopiedLink(true);
      if (copyLinkTimerRef.current) window.clearTimeout(copyLinkTimerRef.current);
      copyLinkTimerRef.current = window.setTimeout(() => setCopiedLink(false), 1600);
      toast.success('完整链接已复制');
    } catch {
      toast.error('复制链接失败，请手动复制分享框中的地址');
    }
  }

  function download() {
    const blob = new Blob([activeTab.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `netcut-${activeTab.noteId}-${activeTab.pageId.slice(0, 6)}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success('已下载 .txt');
  }

  function addWorkspaceTab() {
    if (!canEdit) return;
    const tab = addTab(activeTab.noteId);
    setActive(tab.localId);
    toast.info('已在当前名称下新建标签');
  }

  function updateTtl(ttl: TtlPreset) {
    if (!canEdit) return;
    if (ttl === activeTab.ttl) return;
    const option = ttlOptions.find((item) => item.value === ttl);
    if (option?.burn) {
      removeDraft(activeTab.noteId);
      setPendingDraft(null);
    }
    const hasPersistedOrContent = activeTab.version > 0 || workspaceTabs.some((tab) => tab.content.length > 0);
    updateWorkspace(activeTab.noteId, {
      ttl,
      burnAfterRead: Boolean(option?.burn),
      ...(hasPersistedOrContent ? { saveState: 'dirty' as const, error: undefined } : {}),
    });
    if (option) {
      toast.info(`已切换为「${option.label}」，保存后生效`);
    }
  }

  function restoreDraft() {
    if (!pendingDraft || !canEdit || activeTab.passwordProtected) return;
    replaceWorkspace(
      noteId,
      {
        v: 1,
        ttl: pendingDraft.ttl,
        activePageId: pendingDraft.activePageId,
        tabs: pendingDraft.tabs,
      },
      {
        password: undefined,
        passwordProtected: false,
        authToken: undefined,
        salt: activeTab.salt,
        version: activeTab.version,
        ttl: pendingDraft.ttl,
        permission: activeTab.permission,
        burnAfterRead: false,
        createdAt: activeTab.createdAt,
        updatedAt: activeTab.updatedAt,
        expiresAt: activeTab.expiresAt,
        isOwner: true,
      },
    );
    updateWorkspace(noteId, { saveState: 'dirty', error: undefined });
    setPendingDraft(null);
    toast.success('已恢复本地草稿，记得保存至云端');
  }

  function discardDraft() {
    removeDraft(noteId);
    setPendingDraft(null);
    toast.info('已丢弃本地草稿');
  }

  function handleRefresh(skipConfirm = false) {
    if (loadState.status === 'loading') return;
    if (!skipConfirm && hasUnsavedChanges) {
      setRefreshConfirmOpen(true);
      return;
    }
    setRefreshConfirmOpen(false);
    void loadWorkspace(noteId, activeTab.password);
  }

  async function destroyWorkspace() {
    if (destroying) return;
    setDestroying(true);
    toast.loading('正在销毁云端剪切板...', { id: SAVE_TOAST_ID });

    try {
      await burnNote(noteId, activeTab.authToken);
      clearDerivedKeyCache(noteId);
      removeDraft(noteId);
      removeRecentWorkspace(noteId);
      setPendingDraft(null);
      setDestroyConfirmOpen(false);
      abortControllerRef.current?.abort();
      toast.dismiss(LOAD_TOAST_ID);
      toast.success('云端剪切板已彻底销毁', { id: SAVE_TOAST_ID });
      navigateWithTransition(navigate, '/', undefined, () => reset());
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 403
          ? '密码验证失败，无权销毁该剪切板'
          : error instanceof Error
            ? error.message
            : '销毁失败，请稍后重试';
      toast.error(message, { id: SAVE_TOAST_ID });
    } finally {
      setDestroying(false);
    }
  }

  function backHome(skipConfirm = false) {
    if (!skipConfirm && hasUnsavedChanges) {
      setLeaveConfirmOpen(true);
      return;
    }
    clearDerivedKeyCache();
    setLeaveConfirmOpen(false);
    abortControllerRef.current?.abort();
    toast.dismiss(LOAD_TOAST_ID);
    toast.dismiss(SAVE_TOAST_ID);
    navigateWithTransition(navigate, '/', undefined, () => reset());
  }

  const editorPlaceholder =
    loadState.status === 'loading'
      ? '正在读取云端内容...'
      : loadState.status === 'locked'
        ? '请输入访问密码后查看并编辑内容'
        : loadState.status === 'burn-confirm'
          ? '阅后即焚内容尚未读取，确认后将立即销毁服务端备份'
          : loadState.status === 'error'
            ? '加载失败，已锁定编辑以防止覆盖云端数据'
            : '在此输入或粘贴内容...';

  return (
    <div className="min-h-screen bg-muted/30 text-foreground">
      <div className="mx-auto flex min-h-[100svh] w-full max-w-7xl flex-col gap-4 px-3 py-3 sm:gap-6 sm:px-6 sm:py-4 lg:px-8 lg:pb-8">
        <div className="sticky top-2 z-30 sm:top-4 animate-in fade-in-0 duration-200 motion-reduce:animate-none">
          <Header
            activeId={active.localId}
            canEdit={canEdit}
            canSave={canSave}
            onAdd={addWorkspaceTab}
            onBack={() => backHome()}
            onClear={() => updateContent('')}
            onClose={closeTab}
            onMore={() => setMobileSheetOpen(true)}
            onPassword={() => {
              if (!canEdit) return;
              setMobileSheetOpen(false);
              openPasswordDialog('manage');
            }}
            onRefresh={() => handleRefresh()}
            onSave={() => void saveWorkspace()}
            onSelect={setActive}
            refreshing={loadState.status === 'loading'}
            saveSignal={saveSignal}
            tabs={workspaceTabs}
          />
        </div>

        {loadState.status === 'error' ? (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>加载异常</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{loadState.message}</span>
              <div className="flex items-center gap-2">
                <Button onClick={() => void loadWorkspace(noteId)} size="sm" type="button" variant="destructive">
                  <RotateCw data-icon="inline-start" />
                  重试加载
                </Button>
                <Button onClick={() => backHome(true)} size="sm" type="button" variant="outline">
                  返回首页
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        ) : null}

        {pendingDraft && isWorkspaceReady ? (
          <Alert className="border-sky-300 bg-sky-50/70 text-sky-950">
            <History className="text-sky-600" />
            <AlertTitle>发现未保存的本地草稿</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-sky-900">
              <span>
                本地暂存于 {formatDraftTime(pendingDraft.savedAt)}，共 {pendingDraft.tabs.length} 个标签。
                {activeTab.version > pendingDraft.baseVersion
                  ? `（云端已更新至 v${activeTab.version}，恢复后保存时可处理冲突）`
                  : ''}
              </span>
              <div className="flex items-center gap-2">
                <Button onClick={discardDraft} size="sm" type="button" variant="outline">
                  丢弃草稿
                </Button>
                <Button onClick={restoreDraft} size="sm" type="button">
                  恢复草稿
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        ) : null}

        {conflictState ? (
          <Alert className="border-amber-300 bg-amber-50/70 text-amber-950">
            <GitMerge className="text-amber-600" />
            <AlertTitle>保存冲突</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-amber-900">
              <span>
                {conflictState.message}
                {conflictState.currentVersion ? `（云端版本 v${conflictState.currentVersion}）` : ''}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => void loadWorkspace(noteId, activeTab.password)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  拉取云端最新
                </Button>
                <Button onClick={() => void saveWorkspace({ force: true })} size="sm" type="button">
                  覆盖云端（强制保存）
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        ) : null}

        <main className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-6">
          <div className="min-w-0 animate-in fade-in-0 slide-in-from-bottom-2 duration-300 fill-mode-both motion-reduce:animate-none">
            <EditorPane
              capacity={workspaceCapacity}
              content={activeTab.content}
              loading={loadState.status === 'loading'}
              onContentChange={updateContent}
              placeholder={editorPlaceholder}
              readonly={!canEdit}
            />
          </div>
          <div className="hidden lg:block animate-in fade-in-0 slide-in-from-bottom-2 delay-75 duration-300 fill-mode-both motion-reduce:animate-none">
            <Sidebar
              canDestroy={canEdit && activeTab.version > 0}
              canEdit={canEdit}
              canSave={canSave}
              copiedLink={copiedLink}
              copiedText={copiedText}
              countdown={countdown}
              onCopyLink={copyLink}
              onCopyText={copyText}
              onDestroy={() => setDestroyConfirmOpen(true)}
              onDownload={download}
              onSave={() => saveWorkspace()}
              onTitleChange={updateTitle}
              onTtlChange={updateTtl}
              tab={activeTab}
              tabCount={workspaceTabs.length}
            />
          </div>
        </main>
      </div>

      <AlertDialog open={loadState.status === 'burn-confirm'}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Flame />
            </AlertDialogMedia>
            <AlertDialogTitle>阅后即焚内容</AlertDialogTitle>
            <AlertDialogDescription>
              剪切板 <span className="font-mono font-semibold text-foreground">{noteId}</span> 已设置为阅后即焚。点击查看后，服务端将立即销毁该记录，其他人或刷新后将无法再次读取。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:flex-col sm:items-stretch">
            <AlertDialogCancel disabled={consumingBurn} onClick={() => backHome(true)}>
              暂不查看，返回首页
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={consumingBurn}
              onClick={(event) => {
                event.preventDefault();
                void consumeBurnNote();
              }}
              variant="destructive"
            >
              {consumingBurn ? '正在读取并销毁...' : '查看内容（查看后将立即销毁）'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog onOpenChange={setLeaveConfirmOpen} open={leaveConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-amber-500/10 text-amber-600">
              <AlertTriangle />
            </AlertDialogMedia>
            <AlertDialogTitle>有未保存的修改</AlertDialogTitle>
            <AlertDialogDescription>
              当前工作区仍有未保存到云端的改动，离开后这些修改将丢失。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>继续编辑</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                removeDraft(noteId);
                setPendingDraft(null);
                backHome(true);
              }}
              variant="destructive"
            >
              放弃并返回首页
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog onOpenChange={setRefreshConfirmOpen} open={refreshConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-amber-500/10 text-amber-600">
              <RotateCw />
            </AlertDialogMedia>
            <AlertDialogTitle>放弃未保存修改并刷新？</AlertDialogTitle>
            <AlertDialogDescription>
              从云端拉取最新内容会覆盖当前尚未保存的本地修改。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                removeDraft(noteId);
                setPendingDraft(null);
                handleRefresh(true);
              }}
              variant="destructive"
            >
              放弃并刷新
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        onOpenChange={(open) => {
          if (!destroying) setDestroyConfirmOpen(open);
        }}
        open={destroyConfirmOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Flame />
            </AlertDialogMedia>
            <AlertDialogTitle>彻底销毁云端剪切板</AlertDialogTitle>
            <AlertDialogDescription>
              确定要立即删除云端工作区 <span className="font-mono font-semibold text-foreground">{noteId}</span>（含全部标签页）吗？此操作不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={destroying}>取消</AlertDialogCancel>
            <AlertDialogAction
              disabled={destroying}
              onClick={(event) => {
                event.preventDefault();
                void destroyWorkspace();
              }}
              variant="destructive"
            >
              {destroying ? '销毁中...' : '确认彻底销毁'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <MobileActionSheet
        canDestroy={canEdit && activeTab.version > 0}
        canEdit={canEdit}
        canSave={canSave}
        copiedLink={copiedLink}
        copiedText={copiedText}
        countdown={countdown}
        onClear={() => updateContent('')}
        onCopyLink={() => void copyLink()}
        onCopyText={() => void copyText()}
        onDestroy={() => setDestroyConfirmOpen(true)}
        onDownload={download}
        onOpenChange={setMobileSheetOpen}
        onPassword={() => {
          setMobileSheetOpen(false);
          openPasswordDialog('manage');
        }}
        onRefresh={() => handleRefresh()}
        onSave={() => void saveWorkspace()}
        onTitleChange={updateTitle}
        onTtlChange={updateTtl}
        open={mobileSheetOpen}
        refreshing={loadState.status === 'loading'}
        tab={activeTab}
      />

      <PasswordDialog
        burnAfterRead={loadState.status === 'locked' ? loadState.meta.burn_after_read : activeTab.burnAfterRead}
        error={passwordError}
        hasPassword={activeTab.passwordProtected}
        mode={passwordDialog.mode}
        noteId={activeTab.noteId}
        onCancel={passwordDialog.mode === 'manage' ? closePasswordDialog : () => backHome(true)}
        onRemove={passwordDialog.mode === 'manage' ? () => void removePassword() : undefined}
        onSubmit={
          passwordDialog.mode === 'manage'
            ? (password) => void saveManagedPassword(password)
            : (password) => void unlockWorkspace(password)
        }
        open={passwordDialog.open}
        submitting={dialogSubmitting}
      />
    </div>
  );
}

function parseWorkspacePayload(text: string, noteId: string): SavedWorkspace {
  try {
    const parsed = JSON.parse(text) as Partial<SavedWorkspace>;
    if (parsed.v === 1 && Array.isArray(parsed.tabs)) {
      return {
        v: 1,
        passwordProtected: Boolean(parsed.passwordProtected),
        ttl: isTtlPreset(parsed.ttl) ? parsed.ttl : undefined,
        activePageId: parsed.activePageId,
        tabs: parsed.tabs.map((tab, index) => ({
          pageId: typeof tab.pageId === 'string' ? tab.pageId : `${noteId}-${index + 1}`,
          title: typeof tab.title === 'string' ? tab.title : `标签 ${index + 1}`,
          content: typeof tab.content === 'string' ? tab.content : '',
        })),
      };
    }
  } catch {
    // Older saves were a single encrypted text value.
  }

  return {
    v: 1,
    tabs: [{ pageId: `${noteId}-legacy`, title: firstLineTitle(text, '标签 1'), content: text }],
  };
}

function isTtlPreset(value: unknown): value is TtlPreset {
  return value === 'burn' || value === '1h' || value === '1d' || value === '3d' || value === '7d';
}

function inferTtlFromDates(expiresAt: string | null, updatedAt: string): TtlPreset {
  if (!expiresAt) return '7d';
  const expiresMs = Date.parse(`${expiresAt.replace(' ', 'T')}Z`);
  const updatedMs = Date.parse(`${updatedAt.replace(' ', 'T')}Z`);
  if (!Number.isFinite(expiresMs) || !Number.isFinite(updatedMs)) return '1d';

  const duration = Math.max(0, expiresMs - updatedMs);
  const candidates: Array<{ preset: TtlPreset; milliseconds: number }> = [
    { preset: '1h', milliseconds: 60 * 60 * 1000 },
    { preset: '1d', milliseconds: 24 * 60 * 60 * 1000 },
    { preset: '3d', milliseconds: 3 * 24 * 60 * 60 * 1000 },
    { preset: '7d', milliseconds: 7 * 24 * 60 * 60 * 1000 },
  ];

  return candidates.reduce((closest, candidate) =>
    Math.abs(candidate.milliseconds - duration) < Math.abs(closest.milliseconds - duration) ? candidate : closest,
  ).preset;
}

function firstLineTitle(content: string, fallback: string): string {
  const first = content.split(/\r\n|\r|\n/).find((line) => line.trim());
  if (!first) return fallback;
  return first.replace(/^#+\s*/, '').slice(0, 30);
}
