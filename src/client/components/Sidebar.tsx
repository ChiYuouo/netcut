import {
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  History,
  Link2,
  QrCode,
  Save,
  Settings,
  Tag,
  Trash2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { ttlOptions, type NoteTab, type SaveState, type TtlPreset } from '../store/noteStore';
import { countWords, formatDateTime, formatRemaining } from '../utils/time';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/Select';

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

const syncStatusStyles: Record<SaveState, { label: string; badgeClass: string; dotClass: string }> = {
  idle: {
    label: '待保存',
    badgeClass: 'border-slate-200 bg-slate-50 text-slate-600',
    dotClass: 'bg-slate-400',
  },
  dirty: {
    label: '未保存',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700',
    dotClass: 'bg-amber-500',
  },
  saving: {
    label: '同步中',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-700',
    dotClass: 'bg-blue-500',
  },
  saved: {
    label: '已同步',
    badgeClass: 'border-emerald-100 bg-emerald-50 text-emerald-700',
    dotClass: 'bg-emerald-500',
  },
  error: {
    label: '同步失败',
    badgeClass: 'border-red-200 bg-red-50 text-red-700',
    dotClass: 'bg-red-500',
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
    <aside className="motion-enter motion-enter-delayed hidden w-full shrink-0 lg:block lg:w-84">
      <div className="space-y-4 lg:space-y-5">
        <section className="glass-panel rounded-2xl p-4 sm:rounded-3xl sm:p-5">
          <div className="mb-5 flex items-center gap-3">
            <div className="grid size-8 place-items-center rounded-full border border-white bg-slate-100 text-slate-600">
              <Settings size={18} />
            </div>
            <h2 className="font-heading text-lg font-bold text-slate-900">设置</h2>
          </div>

          <label className="mb-4 grid gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            便签名称
            <span className="relative">
              <Tag className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                className="h-12 w-full rounded-2xl border border-slate-200/70 bg-white/75 pl-10 pr-4 text-sm font-semibold normal-case tracking-normal text-slate-700 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-blue-200 focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={!canEdit}
                maxLength={40}
                onChange={(event) => onTitleChange(event.target.value)}
                placeholder="未命名便签"
                value={tab.title}
              />
            </span>
          </label>

          <div className="grid gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>保存时长</span>
            <DurationPicker disabled={!canEdit} onChange={onTtlChange} value={tab.ttl} />
          </div>

          {tab.ttl === 'burn' ? (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
              阅后即焚：首次读取后自动删除。
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700">
              过期时间：{tab.expiresAt ? countdown : describePendingTtl(tab.ttl)}
            </div>
          )}
        </section>

        <section className="glass-panel rounded-2xl p-4 sm:rounded-3xl sm:p-5">
          <div className="mb-5 flex items-center gap-3">
            <div className="grid size-8 place-items-center rounded-full border border-white bg-slate-100 text-slate-600">
              <BarChart3 size={18} />
            </div>
            <h2 className="font-heading text-lg font-bold text-slate-900">信息统计</h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-white/70 bg-white/45 p-3 shadow-sm">
              <div className="flex items-center gap-2">
                <div className="grid size-6 place-items-center rounded-full bg-blue-100/70 text-blue-600">
                  <CheckCircle2 size={13} />
                </div>
                <span className="text-sm font-medium text-slate-600">同步状态</span>
              </div>
              <div className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 ${syncStatus.badgeClass}`}>
                <span className={`size-2 rounded-full ${syncStatus.dotClass}`} />
                <span className="text-xs font-semibold">{syncStatus.label}</span>
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-3 text-center">
              <Stat label="页数" value={tabCount.toString()} />
              <Stat label="行数" value={lines.toString()} />
              <Stat label="字数" value={tab.content.length.toString()} />
            </dl>

            <div className="rounded-xl border border-slate-200/70 bg-white/45 px-3 py-2 text-xs text-slate-500">
              估算词数：{words}
            </div>

            <div className="border-t border-slate-200/60 pt-4">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">最后同步</div>
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate font-mono text-sm text-slate-600">{formatDateTime(tab.updatedAt)}</span>
                <History size={16} className="shrink-0 text-slate-400" />
              </div>
            </div>
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-4 sm:rounded-3xl sm:p-5">
          <h2 className="mb-3 font-heading text-lg font-bold text-slate-900">快捷操作</h2>
          <div className="grid gap-2">
            <button
              className={`flex h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold text-white transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.98] ${
                copiedText ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-primary hover:bg-blue-700'
              }`}
              onClick={onCopyText}
              type="button"
            >
              {copiedText ? <Check className="icon-pop" size={17} /> : <ClipboardCopy size={17} />}
              {copiedText ? '已复制内容' : '复制内容'}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                className="glass-button flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-blue-600"
                onClick={onDownload}
                type="button"
              >
                <Download size={16} />
                下载
              </button>
              <button
                className="glass-button flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-blue-700 disabled:opacity-60"
                disabled={!canSave}
                onClick={onSave}
                title="保存 (Ctrl+S)"
                type="button"
              >
                <Save size={16} />
                保存
              </button>
            </div>
            {canDestroy ? (
              <button
                className="flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200/80 bg-red-50/70 text-sm font-semibold text-red-600 transition hover:bg-red-100/80"
                onClick={onDestroy}
                type="button"
              >
                <Trash2 size={15} />
                销毁云端剪切板
              </button>
            ) : null}
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-4 sm:rounded-3xl sm:p-5">
          <h2 className="mb-3 font-heading text-lg font-bold text-slate-900">分享</h2>
          <label className="grid gap-2 text-xs text-slate-500">
            当前完整链接
            <div className="flex gap-2">
              <input
                className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-slate-600 outline-none"
                readOnly
                value={tab.shareUrl}
              />
              <button
                className="glass-button grid size-10 shrink-0 place-items-center rounded-lg text-slate-600 hover:text-blue-600"
                onClick={onCopyLink}
                title="复制链接"
                type="button"
              >
                {copiedLink ? <Check className="icon-pop text-emerald-600" size={16} /> : <Link2 size={16} />}
              </button>
            </div>
          </label>

          <div className="mt-3 grid aspect-square place-items-center rounded-xl border border-dashed border-slate-300 bg-white/45 p-4 text-center text-slate-400">
            {tab.shareUrl ? (
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <QRCodeSVG bgColor="#ffffff" fgColor="#0f172a" level="M" size={176} value={tab.shareUrl} />
              </div>
            ) : (
              <div>
                <QrCode className="mx-auto mb-2" size={34} />
                保存后生成二维码
              </div>
            )}
          </div>

          {tab.shareUrl ? (
            <a
              className="mt-3 flex items-center justify-center gap-2 text-xs font-semibold text-primary hover:text-blue-700"
              href={tab.shareUrl}
              rel="noreferrer"
              target="_blank"
            >
              <ExternalLink size={14} />
              新窗口打开
            </a>
          ) : null}
        </section>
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
    <Select disabled={disabled} onValueChange={(nextValue) => onChange(nextValue as TtlPreset)} value={value}>
      <SelectTrigger aria-label="保存时长">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ttlOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/70 bg-white/75 px-2 py-3 shadow-sm">
      <dt className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">{label}</dt>
      <dd className="mt-1 font-mono text-2xl font-bold text-slate-900">{value}</dd>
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
