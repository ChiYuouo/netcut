import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Flame, LockKeyhole, ShieldOff, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/Dialog';

type PasswordDialogProps = {
  open: boolean;
  mode: 'manage' | 'unlock';
  noteId: string;
  hasPassword?: boolean;
  burnAfterRead?: boolean;
  submitting?: boolean;
  error?: string;
  onCancel?: () => void;
  onSubmit: (password: string) => void;
  onRemove?: () => void;
};

export function PasswordDialog({
  open,
  mode,
  noteId,
  hasPassword = false,
  burnAfterRead = false,
  submitting = false,
  error,
  onCancel,
  onSubmit,
  onRemove,
}: PasswordDialogProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setLocalError('');
    setConfirmRemove(false);
  }, [open, mode, noteId]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!password) {
      setLocalError('请输入密码');
      return;
    }

    if (mode === 'manage' && password !== confirmPassword) {
      setLocalError('两次输入的密码不一致');
      return;
    }

    setLocalError('');
    onSubmit(password);
  }

  const displayError = localError || error;
  const inputType = showPassword ? 'text' : 'password';

  return (
    <Dialog
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !submitting) {
          onCancel?.();
        }
      }}
      open={open}
    >
      <DialogContent preventDismiss={submitting}>
        <form onSubmit={submit}>
          <div className="mb-5 flex items-start justify-between gap-4">
            <div className="grid size-12 place-items-center rounded-xl bg-blue-50 text-primary">
              <LockKeyhole size={24} />
            </div>
            {onCancel ? (
              <button
                aria-label="关闭弹窗"
                className="glass-button grid size-9 place-items-center rounded-lg text-slate-500 hover:text-slate-800 disabled:opacity-50"
                disabled={submitting}
                onClick={onCancel}
                type="button"
              >
                <X size={18} />
              </button>
            ) : null}
          </div>

          <DialogTitle>{mode === 'manage' ? (hasPassword ? '管理访问密码' : '设置访问密码') : '输入访问密码'}</DialogTitle>
          <DialogDescription>
            {mode === 'manage'
              ? '设置后，读写与删除该剪切板均会通过独立派生的鉴权令牌验证。'
              : '这个名称下的内容已加密保护，请输入密码后查看。'}
          </DialogDescription>

          {mode === 'unlock' && burnAfterRead ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">
              <Flame className="mt-0.5 shrink-0" size={16} />
              <span>阅后即焚：解锁查看后，服务端将立即销毁该内容。</span>
            </div>
          ) : null}

          <label className="mt-5 grid gap-2 text-sm text-slate-500">
            当前名称
            <input className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-600 outline-none" readOnly value={noteId} />
          </label>

          <label className="mt-3 grid gap-2 text-sm text-slate-500">
            {mode === 'manage' && hasPassword ? '新密码' : '密码'}
            <div className="relative">
              <input
                autoFocus
                className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-3 pr-10 text-slate-900 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                disabled={submitting}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setLocalError('');
                }}
                placeholder="请输入密码"
                type={inputType}
                value={password}
              />
              <button
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                onClick={() => setShowPassword((value) => !value)}
                type="button"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          {mode === 'manage' ? (
            <label className="mt-3 grid gap-2 text-sm text-slate-500">
              确认密码
              <input
                className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-slate-900 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                disabled={submitting}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setLocalError('');
                }}
                placeholder="请再次输入密码"
                type={inputType}
                value={confirmPassword}
              />
            </label>
          ) : null}

          {displayError ? (
            <div className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {displayError}
            </div>
          ) : null}

          <button
            className="mt-5 h-11 w-full rounded-lg bg-primary font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            disabled={submitting}
            type="submit"
          >
            {submitting
              ? '处理中...'
              : mode === 'manage'
                ? hasPassword
                  ? '更新密码并重新加密'
                  : '保存密码并加密'
                : '解锁查看'}
          </button>

          {mode === 'manage' && hasPassword && onRemove ? (
            confirmRemove ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3">
                <p className="text-xs font-semibold text-red-700">移除密码后，知道该名称的人即可直接读写此剪切板，确定移除吗？</p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    className="h-9 rounded-lg bg-white text-xs font-semibold text-slate-600"
                    disabled={submitting}
                    onClick={() => setConfirmRemove(false)}
                    type="button"
                  >
                    取消
                  </button>
                  <button
                    className="h-9 rounded-lg bg-red-600 text-xs font-semibold text-white disabled:opacity-60"
                    disabled={submitting}
                    onClick={onRemove}
                    type="button"
                  >
                    确认移除密码
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                disabled={submitting}
                onClick={() => setConfirmRemove(true)}
                type="button"
              >
                <ShieldOff size={15} />
                移除访问密码
              </button>
            )
          ) : null}
        </form>
      </DialogContent>
    </Dialog>
  );
}
