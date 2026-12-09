import {
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  Download,
  ExternalLink,
  Flame,
  History,
  Link2,
  QrCode,
  Save,
  Settings,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ttlOptions, type NoteTab, type SaveState, type TtlPreset } from '../store/noteStore';
import { countWords, formatDateTime, formatRemaining } from '../utils/time';

type SidebarProps = {
  tab: NoteTab;
  tabCount: number;
  countdown: string;
  canEdit: boolean;
  canSave: boolean;
  canDestroy: boolean;
  copiedText?: boolean;
  copiedLink?: boolean;
  onCopyText: () => void;
  onCopyLink: () => void;
  onDownload: () => void;
  onDestroy: () => void;
  onSave: () => void;
  onTitleChange: (title: string) => void;
  onTtlChange: (ttl: TtlPreset) => void;
};

const syncStatusStyles: Record<
  SaveState,
  { label: string; variant: 'outline' | 'secondary' | 'destructive'; dotClass: string }
> = {
  idle: {
    label: '待保存',
    variant: 'outline',
    dotClass: 'bg-muted-foreground',
  },
  dirty: {
    label: '未保存',
    variant: 'outline',
    dotClass: 'bg-amber-500',
  },
  saving: {
    label: '同步中',
    variant: 'secondary',
    dotClass: 'bg-blue-500',
  },
  saved: {
    label: '已同步',
    variant: 'secondary',
    dotClass: 'bg-emerald-500',
  },
  error: {
    label: '同步失败',
    variant: 'destructive',
    dotClass: 'bg-destructive',
  },
};

export function Sidebar({
  tab,
  tabCount,
  countdown,
  canEdit,
  canSave,
  canDestroy,
  copiedText = false,
  copiedLink = false,
  onCopyText,
  onCopyLink,
  onDownload,
  onDestroy,
  onSave,
  onTitleChange,
  onTtlChange,
}: SidebarProps) {
  const lines = tab.content ? tab.content.split(/\r\n|\r|\n/).length : 0;
  const words = countWords(tab.content);
  const syncStatus = syncStatusStyles[tab.saveState];

  return (
    <aside className="hidden w-full shrink-0 lg:block lg:w-84">
      <div className="space-y-4 lg:space-y-5">
        <Card aria-label="设置" className="shadow-xs">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2.5 text-base font-bold">
              <div className="grid size-7 place-items-center rounded-md bg-muted text-muted-foreground">
                <Settings className="size-4" />
              </div>
              <span>设置</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <Label className="text-xs font-semibold text-muted-foreground" htmlFor="sidebar-tab-title">
                便签名称
              </Label>
              <InputGroup>
                <InputGroupAddon align="inline-start">
                  <Tag />
                </InputGroupAddon>
                <InputGroupInput
                  aria-label="便签名称"
                  disabled={!canEdit}
                  id="sidebar-tab-title"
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

            <DurationPicker disabled={!canEdit} onChange={onTtlChange} value={tab.ttl} />

            {tab.ttl === 'burn' ? (
              <Alert variant="destructive">
                <Flame />
                <AlertDescription>阅后即焚：首次读取后自动删除。</AlertDescription>
              </Alert>
            ) : (
              <Alert>
                <Clock />
                <AlertDescription>
                  过期时间：{tab.expiresAt ? countdown : describePendingTtl(tab.ttl)}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card aria-label="信息统计" className="shadow-xs">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2.5 text-base font-bold">
              <div className="grid size-7 place-items-center rounded-md bg-muted text-muted-foreground">
                <BarChart3 className="size-4" />
              </div>
              <span>信息统计</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">同步状态</span>
              </div>
              <Badge className="gap-1.5" variant={syncStatus.variant}>
                <span className={cn('size-1.5 rounded-full', syncStatus.dotClass)} />
                <span>{syncStatus.label}</span>
              </Badge>
            </div>

            <dl className="grid grid-cols-3 gap-2.5 text-center">
              <Stat label="页数" value={tabCount.toString()} />
              <Stat label="行数" value={lines.toString()} />
              <Stat label="字数" value={tab.content.length.toString()} />
            </dl>

            <div className="rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              估算词数：{words}
            </div>

            <Separator />

            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                最后同步
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-sm font-medium tabular-nums text-foreground">
                  {formatDateTime(tab.updatedAt)}
                </span>
                <History className="size-4 shrink-0 text-muted-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card aria-label="快捷操作" className="shadow-xs">
          <CardHeader className="pb-0">
            <CardTitle className="text-base font-bold">快捷操作</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Button
              className={cn(
                'w-full',
                copiedText && 'bg-emerald-600 text-white hover:bg-emerald-600/90',
              )}
              onClick={onCopyText}
              type="button"
            >
              {copiedText ? <Check data-icon="inline-start" /> : <ClipboardCopy data-icon="inline-start" />}
              {copiedText ? '已复制内容' : '复制内容'}
            </Button>

            <div className="grid grid-cols-2 gap-2">
              <Button className="w-full" onClick={onDownload} type="button" variant="outline">
                <Download data-icon="inline-start" />
                下载
              </Button>
              <Button
                className="w-full"
                disabled={!canSave}
                onClick={onSave}
                title="保存 (Ctrl+S)"
                type="button"
                variant="outline"
              >
                <Save data-icon="inline-start" />
                保存
              </Button>
            </div>

            {canDestroy ? (
              <Button className="w-full" onClick={onDestroy} type="button" variant="destructive">
                <Trash2 data-icon="inline-start" />
                销毁云端剪切板
              </Button>
            ) : null}
          </CardContent>
        </Card>

        <Card aria-label="分享" className="shadow-xs">
          <CardHeader className="pb-0">
            <CardTitle className="text-base font-bold">分享</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <Label className="text-xs text-muted-foreground" htmlFor="sidebar-share-url">
                当前完整链接
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  aria-label="当前完整链接"
                  className="min-w-0 flex-1 bg-muted/40 font-mono text-xs text-muted-foreground"
                  id="sidebar-share-url"
                  readOnly
                  value={tab.shareUrl}
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      aria-label="复制链接"
                      className="shrink-0"
                      onClick={onCopyLink}
                      size="icon"
                      type="button"
                      variant="outline"
                    >
                      {copiedLink ? <Check className="text-emerald-600" /> : <Link2 />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>复制链接</TooltipContent>
                </Tooltip>
              </div>
            </div>

            <div className="grid aspect-square place-items-center rounded-lg border border-dashed bg-muted/30 p-4 text-center text-sm text-muted-foreground">
              {tab.shareUrl ? (
                <div className="rounded-lg border bg-white p-3 shadow-xs">
                  <QRCodeSVG bgColor="#ffffff" fgColor="#0f172a" level="M" size={176} value={tab.shareUrl} />
                </div>
              ) : (
                <div>
                  <QrCode className="mx-auto mb-2 size-8" />
                  保存后生成二维码
                </div>
              )}
            </div>

            {tab.shareUrl ? (
              <Button asChild className="w-full" size="sm" variant="outline">
                <a href={tab.shareUrl} rel="noreferrer" target="_blank">
                  <ExternalLink data-icon="inline-start" />
                  新窗口打开
                </a>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </aside>
  );
}

export function DurationPicker({
  value,
  disabled = false,
  onChange,
}: {
  value: TtlPreset;
  disabled?: boolean;
  onChange: (value: TtlPreset) => void;
}) {
  return (
    <div className="grid gap-2">
      <Label className="text-xs font-semibold text-muted-foreground" htmlFor="sidebar-ttl-select">
        保存时长
      </Label>
      <Select
        disabled={disabled}
        onValueChange={(nextValue) => {
          if (nextValue) onChange(nextValue as TtlPreset);
        }}
        value={value}
      >
        <SelectTrigger className="w-full" id="sidebar-ttl-select">
          <SelectValue placeholder="选择保存时长" />
        </SelectTrigger>
        <SelectContent>
          {ttlOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 px-2 py-3">
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-xl font-bold tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

function describePendingTtl(ttl: TtlPreset): string {
  if (ttl === '1h') return '保存后约 1 小时过期';
  if (ttl === '1d') return '保存后约 1 天过期';
  if (ttl === '3d') return '保存后约 3 天过期';
  if (ttl === '7d') return '保存后约 7 天过期';
  return formatRemaining(null);
}
