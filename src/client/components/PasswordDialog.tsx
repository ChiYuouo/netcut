import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Flame, LockKeyhole, ShieldOff } from 'lucide-react';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogIcon,
  GlassDialogTitle,
} from './liquid-glass/glass-dialog';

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
    <GlassDialog
      dismissible={!submitting}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !submitting) {
          onCancel?.();
        }
      }}
      open={open}
    >
      <GlassDialogContent>
        <GlassDialogIcon className="bg-blue-500/12 text-primary">
          <LockKeyhole />
        </GlassDialogIcon>

        <GlassDialogTitle>
          {mode === 'manage' ? (hasPassword ? '管理访问密码' : '设置访问密码') : '输入访问密码'}
        </GlassDialogTitle>
        <GlassDialogDescription>
          {mode === 'manage'
            ? '设置后，读写与删除该剪切板均会通过独立派生的鉴权令牌验证。'
            : '这个名称下的内容已加密保护，请输入密码后查看。'}
        </GlassDialogDescription>

        {mode === 'unlock' && burnAfterRead ? (
          <div className="flex items-start gap-2 rounded-2xl border border-red-200/80 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-700">
            <Flame className="mt-0.5 size-4 shrink-0" />
            <span>阅后即焚：解锁查看后，服务端将立即销毁该内容。</span>
          </div>
        ) : null}

        <form className="flex flex-col gap-3" onSubmit={submit}>
          <label className="grid gap-1.5 text-xs font-semibold opacity-70">
            当前名称
            <input
              className="h-11 rounded-full bg-current/8 px-4 text-sm font-medium outline-none opacity-80"
              readOnly
              value={noteId}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-semibold opacity-70">
            {mode === 'manage' && hasPassword ? '新密码' : '密码'}
            <div className="relative">
              <input
                autoFocus
                className="h-11 w-full rounded-full bg-current/8 pl-4 pr-11 text-sm font-medium outline-none placeholder:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:opacity-50"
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
                className="absolute right-2.5 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full opacity-60 transition hover:bg-current/10 hover:opacity-100"
                onClick={() => setShowPassword((value) => !value)}
                type="button"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </label>

          {mode === 'manage' ? (
            <label className="grid gap-1.5 text-xs font-semibold opacity-70">
              确认密码
              <input
                className="h-11 w-full rounded-full bg-current/8 px-4 text-sm font-medium outline-none placeholder:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:opacity-50"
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
            <div
              className="rounded-2xl border border-red-200/80 bg-red-500/10 px-3.5 py-2 text-sm font-medium text-red-700"
              role="alert"
            >
              {displayError}
            </div>
          ) : null}

          <GlassDialogFooter>
            {onCancel ? <GlassDialogClose disabled={submitting}>取消</GlassDialogClose> : null}
            <GlassDialogClose disabled={submitting} type="submit" variant="solid">
              {submitting
                ? '处理中...'
                : mode === 'manage'
                  ? hasPassword
                    ? '更新密码并重新加密'
                    : '保存密码并加密'
                  : '解锁查看'}
            </GlassDialogClose>
          </GlassDialogFooter>

          {mode === 'manage' && hasPassword && onRemove ? (
            confirmRemove ? (
              <div className="rounded-2xl border border-red-200/80 bg-red-500/10 p-3">
                <p className="text-xs font-semibold text-red-700">
                  移除密码后，知道该名称的人即可直接读写此剪切板，确定移除吗？
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    className="h-10 cursor-pointer rounded-full bg-current/10 text-xs font-semibold transition hover:bg-current/15 disabled:opacity-50"
                    disabled={submitting}
                    onClick={() => setConfirmRemove(false)}
                    type="button"
                  >
                    取消
                  </button>
                  <button
                    className="h-10 cursor-pointer rounded-full bg-[#ff383c] text-xs font-semibold text-white transition hover:brightness-95 disabled:opacity-50"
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
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full text-sm font-semibold text-[#ff383c] transition hover:bg-red-500/10 disabled:opacity-50"
                disabled={submitting}
                onClick={() => setConfirmRemove(true)}
                type="button"
              >
                <ShieldOff className="size-4" />
                移除访问密码
              </button>
            )
          ) : null}
        </form>
      </GlassDialogContent>
    </GlassDialog>
  );
}
