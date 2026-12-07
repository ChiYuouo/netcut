import { useEffect, useState } from 'react';
import { ArrowLeft, Eraser, LockKeyhole, MoreHorizontal, Plus, RefreshCw, Save, ShieldCheck, X } from 'lucide-react';
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassCard,
  GlassLens,
} from '@/components/liquid-glass';
import { GLASS_CARD_DEFAULTS, GLASS_CARD_OPTICS } from './glassTheme';
import { SaveActionButton, type SaveSignal } from './SaveActionButton';
import type { NoteTab, SaveState } from '../store/noteStore';

type HeaderProps = {
  tabs: NoteTab[];
  activeId: string;
  canEdit: boolean;
  canSave: boolean;
  refreshing?: boolean;
  saveSignal?: SaveSignal | null;
  onAdd: () => void;
  onBack: () => void;
  onClear: () => void;
  onClose: (id: string) => void;
  onMore: () => void;
  onPassword: () => void;
  onRefresh: () => void;
  onSave: () => void;
  onSelect: (id: string) => void;
};

const saveLabels: Record<SaveState, string> = {
  idle: '待保存',
  dirty: '有修改',
  saving: '保存中',
  saved: '已保存',
  error: '保存失败',
};

export function Header({
  tabs,
  activeId,
  canEdit,
  canSave,
  refreshing = false,
  saveSignal = null,
  onAdd,
  onBack,
  onClear,
  onClose,
  onMore,
  onPassword,
  onRefresh,
  onSave,
  onSelect,
}: HeaderProps) {
  const active = tabs.find((tab) => tab.localId === activeId) || tabs[0];
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    setConfirmClear(false);
  }, [activeId, active?.content]);

  useEffect(() => {
    if (!confirmClear) return;
    const timer = window.setTimeout(() => setConfirmClear(false), 3000);
    return () => window.clearTimeout(timer);
  }, [confirmClear]);

  function handleClearClick() {
    if (!canEdit || !active?.content) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    onClear();
  }

  return (
    <GlassCard
      aria-label="顶部工具栏"
      blur={GLASS_CARD_DEFAULTS.blur}
      className="sticky top-2 z-30 rounded-xl px-3 py-3 sm:top-4 sm:rounded-2xl sm:px-4"
      optics={GLASS_CARD_OPTICS}
      role="banner"
      tint={GLASS_CARD_DEFAULTS.tint}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <GlassButton
            aria-label="返回首页"
            className="w-10 !px-0 shrink-0 bg-white text-slate-700"
            icon={<ArrowLeft />}
            material="tinted"
            onClick={onBack}
            pull={false}
            size="md"
            title="返回首页"
          />
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary font-heading text-lg font-bold text-white shadow-md shadow-blue-600/20">
            N
          </div>
          <div className="min-w-0">
            <div className="font-heading text-lg font-bold tracking-normal text-slate-950">NetCut</div>
            <div className="truncate text-xs text-slate-600">当前名称：{active?.noteId}</div>
          </div>
          <div className="ml-auto flex items-center lg:hidden">
            <GlassButtonGroup aria-label="快捷操作" size="md">
              <GlassButtonGroupItem
                aria-label="从云端刷新"
                className="px-0"
                disabled={refreshing}
                onClick={onRefresh}
                title="从云端刷新"
              >
                <RefreshCw className={refreshing ? 'animate-spin' : ''} />
              </GlassButtonGroupItem>
              <GlassButtonGroupSeparator />
              <GlassButtonGroupItem
                aria-label="保存"
                className="px-0 text-primary"
                disabled={!canSave}
                onClick={() => void onSave()}
                title="保存 (Ctrl+S)"
              >
                <Save />
              </GlassButtonGroupItem>
              <GlassButtonGroupSeparator />
              <GlassButtonGroupItem aria-label="更多操作" className="px-0" onClick={onMore} title="更多操作">
                <MoreHorizontal />
              </GlassButtonGroupItem>
            </GlassButtonGroup>
          </div>
        </div>

        <nav className="pointer-events-none -mx-4 -mt-4 -mb-11 flex min-w-0 flex-1 snap-x items-center gap-2 overflow-x-auto overflow-y-hidden px-4 pt-4 pb-11 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div
            aria-label="便签页"
            className="pointer-events-auto relative isolate inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-black/[0.05] p-1"
            data-glass-host=""
            role="tablist"
          >
            <GlassLens disabled={tabs.length <= 1} value={activeId} />
            {tabs.map((tab, index) => {
              const isActive = tab.localId === activeId;
              return (
                <div
                  aria-selected={isActive}
                  className={`group relative inline-flex h-8 min-w-24 max-w-52 snap-start cursor-pointer select-none items-center gap-1.5 rounded-full px-3 text-sm font-semibold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#3291FF] [[data-glass-moving]_&]:transition-none ${
                    isActive
                      ? 'text-slate-900 [[data-glass-traveling]_&]:text-slate-500'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                  key={tab.localId}
                  onClick={() => onSelect(tab.localId)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(tab.localId);
                    } else if (event.key === 'ArrowRight') {
                      event.preventDefault();
                      onSelect(tabs[(index + 1) % tabs.length].localId);
                    } else if (event.key === 'ArrowLeft') {
                      event.preventDefault();
                      onSelect(tabs[(index - 1 + tabs.length) % tabs.length].localId);
                    }
                  }}
                  role="tab"
                  tabIndex={isActive ? 0 : -1}
                >
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-white shadow-xs [[data-glass-moving]_&]:opacity-0"
                      data-glass-highlight=""
                    />
                  ) : null}
                  <span className="relative z-20 min-w-0 flex-1 truncate">{tab.title || '未命名便签'}</span>
                  <span
                    className={`relative z-20 size-1.5 shrink-0 rounded-full transition-colors duration-200 ${
                      tab.saveState === 'saved'
                        ? 'bg-emerald-500'
                        : tab.saveState === 'error'
                          ? 'bg-red-500'
                          : 'bg-amber-500'
                    }`}
                  />
                  {tabs.length > 1 ? (
                    <button
                      aria-label={`关闭 ${tab.title || '未命名便签'}`}
                      className="relative z-20 grid size-5 shrink-0 place-items-center rounded-full text-slate-400 transition-[background-color,color,transform] duration-150 hover:bg-slate-200/80 hover:text-slate-700 active:scale-90"
                      onClick={(event) => {
                        event.stopPropagation();
                        onClose(tab.localId);
                      }}
                      title="关闭标签"
                      type="button"
                    >
                      <X className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
          <GlassButton
            aria-label="在当前名称下新建标签"
            className="pointer-events-auto w-10 !px-0 shrink-0 bg-white text-slate-700"
            disabled={!canEdit}
            icon={<Plus />}
            material="tinted"
            onClick={onAdd}
            pull={false}
            size="md"
            title="在当前名称下新建标签"
          />
        </nav>

        <div className="hidden gap-2 lg:flex lg:items-center">
          <GlassButtonGroup aria-label="工作区操作" size="md">
            <GlassButtonGroupItem
              aria-label="从云端刷新"
              className="px-0"
              disabled={refreshing}
              onClick={onRefresh}
              title="从云端刷新"
            >
              <RefreshCw className={refreshing ? 'animate-spin' : ''} />
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem
              className={active?.passwordProtected ? 'text-primary' : ''}
              disabled={!canEdit}
              onClick={onPassword}
            >
              <LockKeyhole />
              {active?.passwordProtected ? '已设密码' : '密码'}
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem
              className={confirmClear ? 'text-red-600' : ''}
              disabled={!canEdit || !active?.content}
              onClick={handleClearClick}
            >
              <Eraser />
              {confirmClear ? '确认清空' : '清空'}
            </GlassButtonGroupItem>
          </GlassButtonGroup>
          <div
            className={`flex h-10 items-center justify-center gap-2 rounded-full border px-3.5 text-sm font-semibold ${
              active?.saveState === 'saved'
                ? 'border-emerald-300/70 bg-emerald-500/14 text-emerald-800'
                : active?.saveState === 'error'
                  ? 'border-red-300/70 bg-red-500/14 text-red-800'
                  : 'border-slate-200/80 bg-slate-900/[0.03] text-slate-700'
            }`}
          >
            <ShieldCheck className="size-4" />
            {active ? saveLabels[active.saveState] : saveLabels.idle}
          </div>
          <SaveActionButton
            disabled={!canSave}
            noteId={active?.noteId}
            onSave={onSave}
            saveSignal={saveSignal}
            saveState={active?.saveState ?? 'idle'}
          />
        </div>
      </div>
    </GlassCard>
  );
}
