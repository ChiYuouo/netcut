import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Check,
  ClipboardCopy,
  Download,
  Flame,
  Link2,
  LockKeyhole,
  QrCode,
  RefreshCw,
  Save,
  Tag,
  Trash2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { ttlOptions, type NoteTab, type TtlPreset } from '../store/noteStore';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from './liquid-glass/glass-dialog';

type MobileActionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: NoteTab;
  countdown: string;
  canEdit: boolean;
  canSave: boolean;
  canDestroy: boolean;
  refreshing?: boolean;
  copiedText?: boolean;
  copiedLink?: boolean;
  onSave: () => void;
  onRefresh: () => void;
  onCopyText: () => void;
  onCopyLink: () => void;
  onDownload: () => void;
  onPassword: () => void;
  onClear: () => void;
  onDestroy: () => void;
  onTitleChange: (title: string) => void;
  onTtlChange: (ttl: TtlPreset) => void;
};

export function MobileActionSheet({
  open,
  onOpenChange,
  tab,
  countdown,
  canEdit,
  canSave,
  canDestroy,
  refreshing = false,
  copiedText = false,
  copiedLink = false,
  onSave,
  onRefresh,
  onCopyText,
  onCopyLink,
  onDownload,
  onPassword,
  onClear,
  onDestroy,
  onTitleChange,
  onTtlChange,
}: MobileActionSheetProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      setShowQr(false);
    }
  }, [open]);

  return (
    <GlassDialog onOpenChange={onOpenChange} open={open}>
      <GlassDialogContent className="lg:hidden">
        <GlassDialogTitle>便签操作</GlassDialogTitle>
        <GlassDialogDescription>{tab.title || '未命名便签'}</GlassDialogDescription>

        <div className="-mx-2 min-h-0 flex-1 space-y-3 overflow-y-auto px-2 py-1">
          <label className="grid gap-1.5 text-xs font-semibold opacity-70">
            便签名称
            <div className="relative">
              <Tag className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 opacity-50" />
              <input
                className="h-11 w-full rounded-full bg-current/8 pl-10 pr-4 text-sm font-medium outline-none placeholder:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!canEdit}
                maxLength={40}
                onChange={(event) => onTitleChange(event.target.value)}
                placeholder="未命名便签"
                value={tab.title}
              />
            </div>
          </label>

          <div className="rounded-2xl bg-current/6 p-3">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold opacity-75">
              <span>保存时长</span>
              {tab.ttl === 'burn' ? (
                <span className="text-[#ff383c]">阅后即焚</span>
              ) : (
                <span className="text-amber-700">{tab.expiresAt ? countdown : '保存后生效'}</span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {ttlOptions.map((option) => {
                const selected = option.value === tab.ttl;
                return (
                  <button
                    className={`h-9 cursor-pointer rounded-full px-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      selected
                        ? 'bg-[#0088ff] text-white'
                        : 'bg-current/8 hover:bg-current/12'
                    }`}
                    disabled={!canEdit}
                    key={option.value}
                    onClick={() => {
                      onTtlChange(option.value);
                      onOpenChange(false);
                    }}
                    type="button"
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0088ff] px-5 text-[15px] font-semibold text-white transition hover:brightness-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            disabled={!canSave}
            onClick={() => {
              onSave();
              onOpenChange(false);
            }}
            type="button"
          >
            <Save className="size-4" />
            立即保存
          </button>

          <div className="grid grid-cols-2 gap-2">
            <SheetAction
              icon={copiedText ? <Check className="icon-pop size-4 text-emerald-600" /> : <ClipboardCopy className="size-4" />}
              label={copiedText ? '已复制' : '复制内容'}
              onClick={() => {
                onCopyText();
                onOpenChange(false);
              }}
            />
            <SheetAction
              icon={copiedLink ? <Check className="icon-pop size-4 text-emerald-600" /> : <Link2 className="size-4" />}
              label={copiedLink ? '已复制' : '复制链接'}
              onClick={() => {
                onCopyLink();
                onOpenChange(false);
              }}
            />
            <SheetAction
              disabled={!canEdit}
              icon={<LockKeyhole className="size-4" />}
              label={tab.passwordProtected ? '管理密码' : '设置密码'}
              onClick={onPassword}
            />
            <SheetAction
              icon={<Download className="size-4" />}
              label="下载文本"
              onClick={() => {
                onDownload();
                onOpenChange(false);
              }}
            />
            <SheetAction
              disabled={refreshing}
              icon={<RefreshCw className={`size-4 ${refreshing ? 'animate-spin' : ''}`} />}
              label="刷新同步"
              onClick={() => {
                onRefresh();
                onOpenChange(false);
              }}
            />
            <SheetAction
              icon={<QrCode className="size-4" />}
              label={showQr ? '收起二维码' : '分享二维码'}
              onClick={() => setShowQr((value) => !value)}
            />
          </div>

          {showQr && tab.shareUrl ? (
            <div className="grid place-items-center rounded-2xl bg-current/6 p-4">
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <QRCodeSVG bgColor="#ffffff" fgColor="#0f172a" level="M" size={168} value={tab.shareUrl} />
              </div>
              <p className="mt-2 text-xs opacity-70">扫码在另一台设备打开此工作区</p>
            </div>
          ) : null}

          {confirmClear ? (
            <div className="rounded-2xl border border-red-200/80 bg-red-500/10 p-3">
              <p className="text-sm font-semibold text-red-700">确定要清空当前便签内容吗？</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  className="h-10 cursor-pointer rounded-full bg-current/10 text-sm font-semibold transition hover:bg-current/15"
                  onClick={() => setConfirmClear(false)}
                  type="button"
                >
                  取消
                </button>
                <button
                  className="h-10 cursor-pointer rounded-full bg-[#ff383c] text-sm font-semibold text-white transition hover:brightness-95"
                  onClick={() => {
                    onClear();
                    onOpenChange(false);
                  }}
                  type="button"
                >
                  确认清空
                </button>
              </div>
            </div>
          ) : (
            <button
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-semibold text-[#ff383c] transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!canEdit || !tab.content}
              onClick={() => setConfirmClear(true)}
              type="button"
            >
              <Trash2 className="size-4" />
              清空当前便签
            </button>
          )}

          {canDestroy ? (
            <button
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-red-500/10 text-sm font-semibold text-[#ff383c] transition hover:bg-red-500/15"
              onClick={() => {
                onOpenChange(false);
                onDestroy();
              }}
              type="button"
            >
              <Flame className="size-4" />
              销毁云端剪切板
            </button>
          ) : null}
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>关闭</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}

function SheetAction({
  icon,
  label,
  disabled = false,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-current/8 px-3 text-sm font-semibold transition hover:bg-current/12 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}
