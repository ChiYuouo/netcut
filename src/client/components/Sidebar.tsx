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
import { GlassButton, GlassCard, GlassInput, GlassSelect } from '@/components/liquid-glass';
import { GLASS_CARD_DEFAULTS, GLASS_CARD_OPTICS, GLASS_INPUT_OPTICS } from './glassTheme';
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

const syncStatusStyles: Record<SaveState, { label: string; badgeClass: string; dotClass: string }> = {
  idle: {
    label: '待保存',
    badgeClass: 'border-slate-200/80 bg-slate-900/[0.04] text-slate-700',
    dotClass: 'bg-slate-400',
  },
  dirty: {
    label: '未保存',
    badgeClass: 'border-amber-300/65 bg-amber-500/14 text-amber-800',
    dotClass: 'bg-amber-500',
  },
  saving: {
    label: '同步中',
    badgeClass: 'border-blue-300/65 bg-blue-500/14 text-blue-800',
    dotClass: 'bg-blue-500',
  },
  saved: {
    label: '已同步',
    badgeClass: 'border-emerald-300/65 bg-emerald-500/14 text-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  error: {
    label: '同步失败',
    badgeClass: 'border-red-300/65 bg-red-500/14 text-red-800',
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
    <aside className="hidden w-full shrink-0 lg:block lg:w-84">
      <div className="space-y-4 lg:space-y-5">
        <GlassCard
          aria-label="设置"
          blur={GLASS_CARD_DEFAULTS.blur}
          className="rounded-2xl p-4 sm:rounded-3xl sm:p-5"
          optics={GLASS_CARD_OPTICS}
          tint={GLASS_CARD_DEFAULTS.tint}
        >
          <div className="mb-5 flex items-center gap-3">
            <div className="grid size-8 place-items-center rounded-full border border-slate-200/75 bg-slate-900/[0.035] text-slate-700">
              <Settings size={18} />
            </div>
            <h2 className="font-heading text-lg font-bold text-slate-900">设置</h2>
          </div>

          <div className="mb-4 grid gap-2">
            <label
              className="text-xs font-semibold uppercase tracking-wider text-slate-600"
              htmlFor="sidebar-tab-title"
            >
              便签名称
            </label>
            <GlassInput
              aria-label="便签名称"
              className="w-full bg-white text-slate-800"
              clearLabel="清空便签名称"
              disabled={!canEdit}
              id="sidebar-tab-title"
              inputClassName="text-sm"
              material="tinted"
              maxLength={40}
              onValueChange={(nextValue) => onTitleChange(nextValue)}
              optics={GLASS_INPUT_OPTICS}
              placeholder="未命名便签"
              size="lg"
              start={<Tag />}
              value={tab.title}
            />
          </div>

          <DurationPicker disabled={!canEdit} onChange={onTtlChange} value={tab.ttl} />

          {tab.ttl === 'burn' ? (
            <div className="mt-4 rounded-xl border border-red-300/60 bg-red-500/12 px-3 py-2 text-sm font-semibold text-red-800">
              阅后即焚：首次读取后自动删除。
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-amber-300/60 bg-amber-500/14 px-3 py-2 text-sm font-semibold text-amber-800">
              过期时间：{tab.expiresAt ? countdown : describePendingTtl(tab.ttl)}
            </div>
          )}
        </GlassCard>

        <GlassCard
          aria-label="信息统计"
          blur={GLASS_CARD_DEFAULTS.blur}
          className="rounded-2xl p-4 sm:rounded-3xl sm:p-5"
          optics={GLASS_CARD_OPTICS}
          tint={GLASS_CARD_DEFAULTS.tint}
        >
          <div className="mb-5 flex items-center gap-3">
            <div className="grid size-8 place-items-center rounded-full border border-slate-200/75 bg-slate-900/[0.035] text-slate-700">
              <BarChart3 size={18} />
            </div>
            <h2 className="font-heading text-lg font-bold text-slate-900">信息统计</h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-200/75 bg-slate-900/[0.025] p-3">
              <div className="flex items-center gap-2">
                <div className="grid size-6 place-items-center rounded-full bg-blue-500/15 text-blue-700">
                  <CheckCircle2 size={13} />
                </div>
                <span className="text-sm font-medium text-slate-700">同步状态</span>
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

            <div className="rounded-xl border border-slate-200/75 bg-slate-900/[0.025] px-3 py-2 text-xs text-slate-600">
              估算词数：{words}
            </div>

            <div className="border-t border-slate-200/75 pt-4">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">最后同步</div>
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-sm font-medium tabular-nums text-slate-700">{formatDateTime(tab.updatedAt)}</span>
                <History size={16} className="shrink-0 text-slate-500" />
              </div>
            </div>
          </div>
        </GlassCard>

        <GlassCard
          aria-label="快捷操作"
          blur={GLASS_CARD_DEFAULTS.blur}
          className="rounded-2xl p-4 sm:rounded-3xl sm:p-5"
          optics={GLASS_CARD_OPTICS}
          tint={GLASS_CARD_DEFAULTS.tint}
        >
          <h2 className="mb-3 font-heading text-lg font-bold text-slate-900">快捷操作</h2>
          <div className="grid gap-2">
            <GlassButton
              className={`w-full text-white ${copiedText ? 'bg-emerald-600' : 'bg-primary'}`}
              icon={copiedText ? <Check /> : <ClipboardCopy />}
              iconPosition="start"
              material="tinted"
              onClick={onCopyText}
              pull={false}
              size="md"
            >
              {copiedText ? '已复制内容' : '复制内容'}
            </GlassButton>
            <div className="grid grid-cols-2 gap-2">
              <GlassButton
                className="w-full bg-white text-slate-700"
                icon={<Download />}
                iconPosition="start"
                material="tinted"
                onClick={onDownload}
                pull={false}
                size="md"
              >
                下载
              </GlassButton>
              <GlassButton
                className="w-full bg-white text-primary"
                disabled={!canSave}
                icon={<Save />}
                iconPosition="start"
                material="tinted"
                onClick={onSave}
                pull={false}
                size="md"
                title="保存 (Ctrl+S)"
              >
                保存
              </GlassButton>
            </div>
            {canDestroy ? (
              <GlassButton
                className="w-full bg-red-600 text-white"
                icon={<Trash2 />}
                iconPosition="start"
                material="tinted"
                onClick={onDestroy}
                pull={false}
                size="md"
              >
                销毁云端剪切板
              </GlassButton>
            ) : null}
          </div>
        </GlassCard>

        <GlassCard
          aria-label="分享"
          blur={GLASS_CARD_DEFAULTS.blur}
          className="rounded-2xl p-4 sm:rounded-3xl sm:p-5"
          optics={GLASS_CARD_OPTICS}
          tint={GLASS_CARD_DEFAULTS.tint}
        >
          <h2 className="mb-3 font-heading text-lg font-bold text-slate-900">分享</h2>
          <div className="grid gap-2 text-xs text-slate-600">
            <label htmlFor="sidebar-share-url">当前完整链接</label>
            <div className="flex items-center gap-2">
              <GlassInput
                aria-label="当前完整链接"
                className="w-full min-w-0 flex-1 bg-white text-slate-700"
                clearable={false}
                id="sidebar-share-url"
                inputClassName="font-mono text-xs text-slate-600"
                material="tinted"
                optics={GLASS_INPUT_OPTICS}
                readOnly
                size="md"
                value={tab.shareUrl}
              />
              <GlassButton
                aria-label="复制链接"
                className="w-10 !px-0 shrink-0 bg-white text-slate-700"
                icon={copiedLink ? <Check className="text-emerald-600" /> : <Link2 />}
                material="tinted"
                onClick={onCopyLink}
                pull={false}
                size="md"
                title="复制链接"
              />
            </div>
          </div>

          <div className="mt-4 grid aspect-square place-items-center rounded-xl border border-dashed border-slate-300/80 bg-slate-900/[0.02] p-4 text-center text-slate-600">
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
            <GlassButton
              asChild
              className="mt-3 w-full bg-white text-primary"
              icon={<ExternalLink />}
              iconPosition="start"
              material="tinted"
              pull={false}
              size="sm"
            >
              <a href={tab.shareUrl} rel="noreferrer" target="_blank">
                新窗口打开
              </a>
            </GlassButton>
          ) : null}
        </GlassCard>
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
    <GlassSelect
      className="w-full"
      disabled={disabled}
      label={<span className="text-xs font-semibold uppercase tracking-wider text-slate-600">保存时长</span>}
      onValueChange={(nextValue) => {
        if (nextValue) onChange(nextValue as TtlPreset);
      }}
      options={ttlOptions.map((option) => ({ value: option.value, label: option.label }))}
      value={value}
    />
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200/75 bg-slate-900/[0.025] px-2 py-3">
      <dt className="text-[10px] font-semibold uppercase tracking-widest text-slate-600">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</dd>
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
