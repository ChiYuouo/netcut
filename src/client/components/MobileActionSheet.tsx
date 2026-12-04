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
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { NoteTab, TtlPreset } from '../store/noteStore';
import { DurationPicker } from './Sidebar';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from './ui/Drawer';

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
    <Drawer onOpenChange={onOpenChange} open={open}>
      <DrawerContent className="max-h-[85svh] overflow-y-auto lg:hidden">
        <header className="mb-4 flex items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <DrawerTitle>便签操作</DrawerTitle>
            <DrawerDescription>{tab.title || '未命名便签'}</DrawerDescription>
          </div>
          <button
            aria-label="关闭"
            className="glass-button grid size-9 shrink-0 place-items-center rounded-xl text-slate-500"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            <X size={18} />
          </button>
        </header>

        <div className="grid gap-3">
          <label className="grid gap-1.5 rounded-2xl border border-slate-200/70 bg-white/60 p-3 text-xs font-semibold text-slate-500">
            便签名称
            <span className="relative">
              <Tag className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                className="h-11 w-full rounded-xl border border-slate-200/70 bg-white/80 pl-10 pr-3 text-sm font-semibold text-slate-700 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={!canEdit}
                maxLength={40}
                onChange={(event) => onTitleChange(event.target.value)}
                placeholder="未命名便签"
                value={tab.title}
              />
            </span>
          </label>

          <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-3">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
              <span>保存时长</span>
              {tab.ttl === 'burn' ? (
                <span className="text-red-600">阅后即焚</span>
              ) : (
                <span className="text-amber-700">{tab.expiresAt ? countdown : '保存后生效'}</span>
              )}
            </div>
            <DurationPicker
              disabled={!canEdit}
              onChange={(ttl) => {
                onTtlChange(ttl);
                onOpenChange(false);
              }}
              value={tab.ttl}
            />
          </div>

          <button
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 disabled:opacity-60"
            disabled={!canSave}
            onClick={() => {
              onSave();
              onOpenChange(false);
            }}
            type="button"
          >
            <Save size={17} />
            立即保存
          </button>

          <div className="grid grid-cols-2 gap-2">
            <SheetAction
              icon={copiedText ? <Check className="icon-pop text-emerald-600" size={17} /> : <ClipboardCopy size={17} />}
              label={copiedText ? '已复制' : '复制内容'}
              onClick={() => {
                onCopyText();
                onOpenChange(false);
              }}
            />
            <SheetAction
              icon={copiedLink ? <Check className="icon-pop text-emerald-600" size={17} /> : <Link2 size={17} />}
              label={copiedLink ? '已复制' : '复制链接'}
              onClick={() => {
                onCopyLink();
                onOpenChange(false);
              }}
            />
            <SheetAction
              disabled={!canEdit}
              icon={<LockKeyhole size={17} />}
              label={tab.passwordProtected ? '管理密码' : '设置密码'}
              onClick={onPassword}
            />
            <SheetAction
              icon={<Download size={17} />}
              label="下载文本"
              onClick={() => {
                onDownload();
                onOpenChange(false);
              }}
            />
            <SheetAction
              disabled={refreshing}
              icon={<RefreshCw className={refreshing ? 'animate-spin' : ''} size={17} />}
              label="刷新同步"
              onClick={() => {
                onRefresh();
                onOpenChange(false);
              }}
            />
            <SheetAction
              icon={<QrCode size={17} />}
              label={showQr ? '收起二维码' : '分享二维码'}
              onClick={() => setShowQr((value) => !value)}
            />
          </div>

          {showQr && tab.shareUrl ? (
            <div className="grid place-items-center rounded-2xl border border-slate-200/70 bg-white/80 p-4">
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <QRCodeSVG bgColor="#ffffff" fgColor="#0f172a" level="M" size={168} value={tab.shareUrl} />
              </div>
              <p className="mt-2 text-xs text-slate-500">扫码在另一台设备打开此工作区</p>
            </div>
          ) : null}

          {confirmClear ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3">
              <p className="text-sm font-semibold text-red-700">确定要清空当前便签内容吗？</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  className="h-10 rounded-xl bg-white text-sm font-semibold text-slate-600"
                  onClick={() => setConfirmClear(false)}
                  type="button"
                >
                  取消
                </button>
                <button
                  className="h-10 rounded-xl bg-red-600 text-sm font-semibold text-white"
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
              className="flex h-11 items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
              disabled={!canEdit || !tab.content}
              onClick={() => setConfirmClear(true)}
              type="button"
            >
              <Trash2 size={16} />
              清空当前便签
            </button>
          )}

          {canDestroy ? (
            <button
              className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-red-200/80 bg-red-50/70 text-sm font-semibold text-red-600 transition hover:bg-red-100/80"
              onClick={() => {
                onOpenChange(false);
                onDestroy();
              }}
              type="button"
            >
              <Flame size={16} />
              销毁云端剪切板
            </button>
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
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
      className="glass-button flex h-11 items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-slate-700 disabled:opacity-50"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}
