import { useEffect, useState, type ReactNode } from 'react';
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
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ttlOptions, type NoteTab, type TtlPreset } from '../store/noteStore';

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
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className="flex max-h-[85svh] flex-col rounded-t-xl lg:hidden" side="bottom">
        <SheetHeader>
          <SheetTitle>便签操作</SheetTitle>
          <SheetDescription>{tab.title || '未命名便签'}</SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-1">
          <div className="grid gap-2">
            <Label className="text-xs font-semibold text-muted-foreground" htmlFor="mobile-tab-title">
              便签名称
            </Label>
            <InputGroup>
              <InputGroupAddon align="inline-start">
                <Tag />
              </InputGroupAddon>
              <InputGroupInput
                disabled={!canEdit}
                id="mobile-tab-title"
                maxLength={40}
                onChange={(event) => onTitleChange(event.target.value)}
                placeholder="未命名便签"
                value={tab.title}
              />
              {canEdit && tab.title ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    aria-label="清空便签名称"
                    onClick={() => onTitleChange('')}
                    size="icon-xs"
                    variant="ghost"
                  >
                    <X />
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">保存时长</span>
              {tab.ttl === 'burn' ? (
                <Badge variant="destructive">阅后即焚</Badge>
              ) : (
                <Badge variant="secondary">{tab.expiresAt ? countdown : '保存后生效'}</Badge>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {ttlOptions.map((option) => {
                const selected = option.value === tab.ttl;
                return (
                  <Button
                    disabled={!canEdit}
                    key={option.value}
                    onClick={() => {
                      onTtlChange(option.value);
                      onOpenChange(false);
                    }}
                    size="sm"
                    type="button"
                    variant={selected ? 'default' : 'outline'}
                  >
                    {option.label}
                  </Button>
                );
              })}
            </div>
          </div>

          <Button
            className="w-full"
            disabled={!canSave}
            onClick={() => {
              onSave();
              onOpenChange(false);
            }}
            size="lg"
            type="button"
          >
            <Save data-icon="inline-start" />
            立即保存
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <SheetAction
              icon={copiedText ? <Check className="text-emerald-600" data-icon="inline-start" /> : <ClipboardCopy data-icon="inline-start" />}
              label={copiedText ? '已复制' : '复制内容'}
              onClick={() => {
                onCopyText();
                onOpenChange(false);
              }}
            />
            <SheetAction
              icon={copiedLink ? <Check className="text-emerald-600" data-icon="inline-start" /> : <Link2 data-icon="inline-start" />}
              label={copiedLink ? '已复制' : '复制链接'}
              onClick={() => {
                onCopyLink();
                onOpenChange(false);
              }}
            />
            <SheetAction
              disabled={!canEdit}
              icon={<LockKeyhole data-icon="inline-start" />}
              label={tab.passwordProtected ? '管理密码' : '设置密码'}
              onClick={onPassword}
            />
            <SheetAction
              icon={<Download data-icon="inline-start" />}
              label="下载文本"
              onClick={() => {
                onDownload();
                onOpenChange(false);
              }}
            />
            <SheetAction
              disabled={refreshing}
              icon={<RefreshCw className={refreshing ? 'animate-spin' : ''} data-icon="inline-start" />}
              label="刷新同步"
              onClick={() => {
                onRefresh();
                onOpenChange(false);
              }}
            />
            <SheetAction
              icon={<QrCode data-icon="inline-start" />}
              label={showQr ? '收起二维码' : '分享二维码'}
              onClick={() => setShowQr((value) => !value)}
            />
          </div>

          {showQr && tab.shareUrl ? (
            <div className="grid place-items-center rounded-lg border bg-muted/30 p-4">
              <div className="rounded-lg border bg-white p-3 shadow-xs">
                <QRCodeSVG bgColor="#ffffff" fgColor="#0f172a" level="M" size={168} value={tab.shareUrl} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">扫码在另一台设备打开此工作区</p>
            </div>
          ) : null}

          <Separator />

          {confirmClear ? (
            <Alert variant="destructive">
              <Trash2 />
              <AlertTitle>确定要清空当前便签内容吗？</AlertTitle>
              <AlertDescription className="mt-2 grid grid-cols-2 gap-2">
                <Button onClick={() => setConfirmClear(false)} size="sm" type="button" variant="outline">
                  取消
                </Button>
                <Button
                  onClick={() => {
                    onClear();
                    onOpenChange(false);
                  }}
                  size="sm"
                  type="button"
                  variant="destructive"
                >
                  确认清空
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <Button
              className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={!canEdit || !tab.content}
              onClick={() => setConfirmClear(true)}
              type="button"
              variant="ghost"
            >
              <Trash2 data-icon="inline-start" />
              清空当前便签
            </Button>
          )}

          {canDestroy ? (
            <Button
              className="w-full"
              onClick={() => {
                onOpenChange(false);
                onDestroy();
              }}
              type="button"
              variant="destructive"
            >
              <Flame data-icon="inline-start" />
              销毁云端剪切板
            </Button>
          ) : null}
        </div>

        <SheetFooter>
          <SheetClose asChild>
            <Button className="w-full" type="button" variant="outline">
              关闭
            </Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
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
    <Button className="w-full justify-center" disabled={disabled} onClick={onClick} type="button" variant="outline">
      {icon}
      <span>{label}</span>
    </Button>
  );
}
