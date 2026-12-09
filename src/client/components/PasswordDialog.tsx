import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Flame, LockKeyhole, ShieldOff } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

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
      <DialogContent
        onEscapeKeyDown={(event) => {
          if (submitting) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (submitting) event.preventDefault();
        }}
        showCloseButton={!submitting}
      >
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-lg bg-muted text-foreground">
            <LockKeyhole className="size-5" />
          </div>
          <DialogTitle>
            {mode === 'manage' ? (hasPassword ? '管理访问密码' : '设置访问密码') : '输入访问密码'}
          </DialogTitle>
          <DialogDescription>
            {mode === 'manage'
              ? '设置后，读写与删除该剪切板均会通过独立派生的鉴权令牌验证。'
              : '这个名称下的内容已加密保护，请输入密码后查看。'}
          </DialogDescription>
        </DialogHeader>

        {mode === 'unlock' && burnAfterRead ? (
          <Alert variant="destructive">
            <Flame />
            <AlertDescription>阅后即焚：解锁查看后，服务端将立即销毁该内容。</AlertDescription>
          </Alert>
        ) : null}

        <form className="flex flex-col gap-4" onSubmit={submit}>
          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold text-muted-foreground" htmlFor="password-dialog-note-id">
              当前名称
            </Label>
            <Input className="bg-muted font-mono" id="password-dialog-note-id" readOnly value={noteId} />
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold text-muted-foreground" htmlFor="password-dialog-input">
              {mode === 'manage' && hasPassword ? '新密码' : '密码'}
            </Label>
            <InputGroup>
              <InputGroupInput
                autoFocus
                disabled={submitting}
                id="password-dialog-input"
                onChange={(event) => {
                  setPassword(event.target.value);
                  setLocalError('');
                }}
                placeholder="请输入密码"
                type={inputType}
                value={password}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  aria-label={showPassword ? '隐藏密码' : '显示密码'}
                  onClick={() => setShowPassword((value) => !value)}
                  size="icon-xs"
                  variant="ghost"
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </div>

          {mode === 'manage' ? (
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold text-muted-foreground" htmlFor="password-dialog-confirm">
                确认密码
              </Label>
              <Input
                disabled={submitting}
                id="password-dialog-confirm"
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setLocalError('');
                }}
                placeholder="请再次输入密码"
                type={inputType}
                value={confirmPassword}
              />
            </div>
          ) : null}

          {displayError ? (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{displayError}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            {onCancel ? (
              <Button disabled={submitting} onClick={onCancel} type="button" variant="outline">
                取消
              </Button>
            ) : null}
            <Button disabled={submitting} type="submit">
              {submitting
                ? '处理中...'
                : mode === 'manage'
                  ? hasPassword
                    ? '更新密码并重新加密'
                    : '保存密码并加密'
                  : '解锁查看'}
            </Button>
          </DialogFooter>

          {mode === 'manage' && hasPassword && onRemove ? (
            <>
              <Separator />
              {confirmRemove ? (
                <Alert variant="destructive">
                  <ShieldOff />
                  <AlertDescription className="space-y-3">
                    <p className="text-xs font-semibold">
                      移除密码后，知道该名称的人即可直接读写此剪切板，确定移除吗？
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        disabled={submitting}
                        onClick={() => setConfirmRemove(false)}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        取消
                      </Button>
                      <Button
                        disabled={submitting}
                        onClick={onRemove}
                        size="sm"
                        type="button"
                        variant="destructive"
                      >
                        确认移除密码
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : (
                <Button
                  className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={submitting}
                  onClick={() => setConfirmRemove(true)}
                  type="button"
                  variant="ghost"
                >
                  <ShieldOff data-icon="inline-start" />
                  移除访问密码
                </Button>
              )}
            </>
          ) : null}
        </form>
      </DialogContent>
    </Dialog>
  );
}
