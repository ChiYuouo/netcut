import { useEffect, useState } from 'react';
import { ArrowLeft, Eraser, LockKeyhole, MoreHorizontal, Plus, RefreshCw, Save, ShieldCheck, X } from 'lucide-react';
import type { NoteTab, SaveState } from '../store/noteStore';

type HeaderProps = {
  tabs: NoteTab[];
  activeId: string;
  canEdit: boolean;
  canSave: boolean;
  refreshing?: boolean;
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
    <header className="glass-panel motion-enter sticky top-2 z-30 rounded-xl px-3 py-3 sm:top-4 sm:rounded-2xl sm:px-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <button
            className="glass-button grid size-10 shrink-0 place-items-center rounded-full text-slate-600"
            onClick={onBack}
            title="返回首页"
            type="button"
          >
            <ArrowLeft size={19} />
          </button>
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary font-heading text-lg font-black text-white shadow-md shadow-blue-600/20">
            N
          </div>
          <div className="min-w-0">
            <div className="font-heading text-lg font-extrabold tracking-normal text-slate-950">NetCut</div>
            <div className="truncate text-xs text-slate-500">当前名称：{active?.noteId}</div>
          </div>
          <div className="ml-auto flex items-center gap-1 lg:hidden">
            <button
              className="glass-button grid size-9 place-items-center rounded-lg text-slate-600 disabled:opacity-50"
              disabled={refreshing}
              onClick={onRefresh}
              title="从云端刷新"
              type="button"
            >
              <RefreshCw className={refreshing ? 'animate-spin' : ''} size={16} />
            </button>
            <button
              className="glass-button grid size-9 place-items-center rounded-lg text-primary disabled:opacity-50"
              disabled={!canSave}
              onClick={onSave}
              title="保存 (Ctrl+S)"
              type="button"
            >
              <Save size={17} />
            </button>
            <button
              className="glass-button grid size-9 place-items-center rounded-lg text-slate-600"
              onClick={onMore}
              title="更多操作"
              type="button"
            >
              <MoreHorizontal size={19} />
            </button>
          </div>
        </div>

        <nav className="-mx-1 flex min-w-0 flex-1 snap-x items-center gap-2 overflow-x-auto px-1 pb-1 lg:mx-0 lg:px-0 lg:pb-0">
          {tabs.map((tab) => {
            const isActive = tab.localId === activeId;
            return (
              <div
                className={`group flex h-10 min-w-28 max-w-56 snap-start items-center gap-1 rounded-xl border pr-1.5 text-sm transition-[background-color,border-color,color,box-shadow] duration-150 ease-out ${
                  isActive
                    ? 'border-blue-500/40 bg-blue-50/90 text-blue-700 shadow-sm'
                    : 'border-white/70 bg-white/45 text-slate-600 hover:border-blue-200 hover:bg-white/80'
                }`}
                key={tab.localId}
              >
                <button
                  className="flex h-full min-w-0 flex-1 items-center gap-2 pl-3 pr-1 text-left outline-none transition-transform duration-100 active:scale-[0.98]"
                  onClick={() => onSelect(tab.localId)}
                  type="button"
                >
                  <span className="min-w-0 flex-1 truncate">{tab.title || '未命名便签'}</span>
                  <span
                    className={`size-1.5 shrink-0 rounded-full transition-colors duration-200 ${
                      tab.saveState === 'saved' ? 'bg-emerald-500' : tab.saveState === 'error' ? 'bg-red-500' : 'bg-amber-500'
                    }`}
                  />
                </button>
                {tabs.length > 1 ? (
                  <button
                    aria-label={`关闭 ${tab.title || '未命名便签'}`}
                    className="grid size-6 shrink-0 place-items-center rounded text-slate-400 transition-[background-color,color,transform] duration-150 hover:bg-slate-200/80 hover:text-slate-700 active:scale-90"
                    onClick={() => onClose(tab.localId)}
                    title="关闭标签"
                    type="button"
                  >
                    <X size={14} />
                  </button>
                ) : null}
              </div>
            );
          })}
          <button
            className="glass-button grid size-10 shrink-0 place-items-center rounded-xl text-slate-600 hover:text-blue-600 disabled:opacity-50"
            disabled={!canEdit}
            onClick={onAdd}
            title="在当前名称下新建标签"
            type="button"
          >
            <Plus size={18} />
          </button>
        </nav>

        <div className="hidden gap-2 lg:flex lg:items-center">
          <button
            className="glass-button grid size-10 place-items-center rounded-xl text-slate-600 hover:text-blue-600 disabled:opacity-50"
            disabled={refreshing}
            onClick={onRefresh}
            title="从云端刷新"
            type="button"
          >
            <RefreshCw className={refreshing ? 'animate-spin' : ''} size={16} />
          </button>
          <button
            className={`flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition disabled:opacity-50 ${
              active?.passwordProtected
                ? 'border border-blue-200 bg-blue-50/90 text-blue-700 hover:bg-blue-100/80'
                : 'glass-button text-slate-700 hover:text-blue-600'
            }`}
            disabled={!canEdit}
            onClick={onPassword}
            type="button"
          >
            <LockKeyhole size={16} />
            {active?.passwordProtected ? '已设密码' : '密码'}
          </button>
          <div
            className={`flex h-10 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold ${
              active?.saveState === 'saved'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : active?.saveState === 'error'
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-white/70 bg-white/45 text-slate-500'
            }`}
          >
            <ShieldCheck size={16} />
            {active ? saveLabels[active.saveState] : saveLabels.idle}
          </div>
          <button
            className={`flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition disabled:opacity-50 ${
              confirmClear
                ? 'border border-red-200 bg-red-600 text-white hover:bg-red-700'
                : 'glass-button text-slate-700 hover:text-red-600'
            }`}
            disabled={!canEdit || !active?.content}
            onClick={handleClearClick}
            type="button"
          >
            <Eraser size={16} />
            {confirmClear ? '确认清空' : '清空'}
          </button>
          <button
            className="flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-60"
            disabled={!canSave}
            onClick={onSave}
            title="保存 (Ctrl+S)"
            type="button"
          >
            <Save size={16} />
            保存
          </button>
        </div>
      </div>
    </header>
  );
}
