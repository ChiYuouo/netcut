import { useEffect, useState } from 'react';
import { ArrowLeft, Eraser, LockKeyhole, MoreHorizontal, Plus, RefreshCw, Save, ShieldCheck, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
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

  const activeSaveState = active?.saveState ?? 'idle';

  return (
    <Card
      aria-label="顶部工具栏"
      className="sticky top-2 z-30 gap-0 bg-card/95 py-3 shadow-xs backdrop-blur-sm sm:top-4"
      role="banner"
    >
      <CardContent className="flex flex-col gap-3 px-3 sm:px-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-label="返回首页"
                className="shrink-0"
                onClick={onBack}
                size="icon"
                type="button"
                variant="outline"
              >
                <ArrowLeft />
              </Button>
            </TooltipTrigger>
            <TooltipContent>返回首页</TooltipContent>
          </Tooltip>

          <img
            alt="NetCut"
            className="size-9 shrink-0 rounded-lg object-contain shadow-xs"
            height={36}
            src="/logo.png"
            width={36}
          />
          <div className="min-w-0">
            <div className="font-heading text-base font-bold tracking-normal text-foreground">NetCut</div>
            <div className="truncate text-xs text-muted-foreground">当前名称：{active?.noteId}</div>
          </div>

          <div className="ml-auto flex items-center lg:hidden">
            <ButtonGroup aria-label="快捷操作">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    aria-label="从云端刷新"
                    disabled={refreshing}
                    onClick={onRefresh}
                    size="icon"
                    type="button"
                    variant="outline"
                  >
                    <RefreshCw className={refreshing ? 'animate-spin' : ''} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>从云端刷新</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    aria-label="保存"
                    disabled={!canSave}
                    onClick={() => void onSave()}
                    size="icon"
                    type="button"
                    variant="outline"
                  >
                    <Save />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>保存 (Ctrl+S)</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    aria-label="更多操作"
                    onClick={onMore}
                    size="icon"
                    type="button"
                    variant="outline"
                  >
                    <MoreHorizontal />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>更多操作</TooltipContent>
              </Tooltip>
            </ButtonGroup>
          </div>
        </div>

        <nav className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <Tabs className="min-w-0" onValueChange={onSelect} value={activeId}>
            <TabsList aria-label="便签页" className="h-9">
              {tabs.map((tab) => (
                <div className="relative inline-flex items-center" key={tab.localId}>
                  <TabsTrigger
                    className={cn(
                      'max-w-44 min-w-20 justify-start gap-1.5',
                      tabs.length > 1 ? 'pr-7' : 'pr-2.5',
                    )}
                    value={tab.localId}
                  >
                    <span className="min-w-0 flex-1 truncate">{tab.title || '未命名便签'}</span>
                    <span
                      className={cn(
                        'size-1.5 shrink-0 rounded-full transition-colors',
                        tab.saveState === 'saved'
                          ? 'bg-emerald-500'
                          : tab.saveState === 'error'
                            ? 'bg-destructive'
                            : 'bg-amber-500',
                      )}
                    />
                  </TabsTrigger>
                  {tabs.length > 1 ? (
                    <Button
                      aria-label={`关闭 ${tab.title || '未命名便签'}`}
                      className="absolute right-1 z-10 size-5 rounded-sm text-muted-foreground hover:text-foreground"
                      onClick={(event) => {
                        event.stopPropagation();
                        onClose(tab.localId);
                      }}
                      size="icon-xs"
                      type="button"
                      variant="ghost"
                    >
                      <X className="size-3" />
                    </Button>
                  ) : null}
                </div>
              ))}
            </TabsList>
          </Tabs>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-label="在当前名称下新建标签"
                className="shrink-0"
                disabled={!canEdit}
                onClick={onAdd}
                size="icon"
                type="button"
                variant="outline"
              >
                <Plus />
              </Button>
            </TooltipTrigger>
            <TooltipContent>在当前名称下新建标签</TooltipContent>
          </Tooltip>
        </nav>

        <div className="hidden gap-2 lg:flex lg:items-center">
          <ButtonGroup aria-label="工作区操作">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  aria-label="从云端刷新"
                  disabled={refreshing}
                  onClick={onRefresh}
                  size="icon"
                  type="button"
                  variant="outline"
                >
                  <RefreshCw className={refreshing ? 'animate-spin' : ''} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>从云端刷新</TooltipContent>
            </Tooltip>

            <Button
              disabled={!canEdit}
              onClick={onPassword}
              type="button"
              variant="outline"
            >
              <LockKeyhole className={active?.passwordProtected ? 'text-emerald-600' : ''} data-icon="inline-start" />
              {active?.passwordProtected ? '已设密码' : '密码'}
            </Button>

            <Button
              className={confirmClear ? 'text-destructive hover:text-destructive' : ''}
              disabled={!canEdit || !active?.content}
              onClick={handleClearClick}
              type="button"
              variant="outline"
            >
              <Eraser data-icon="inline-start" />
              {confirmClear ? '确认清空' : '清空'}
            </Button>
          </ButtonGroup>

          <Badge
            className="h-9 gap-1.5 rounded-md px-3 text-xs font-medium"
            variant={
              activeSaveState === 'error'
                ? 'destructive'
                : activeSaveState === 'saved'
                  ? 'secondary'
                  : 'outline'
            }
          >
            <ShieldCheck className={activeSaveState === 'saved' ? 'text-emerald-600' : ''} />
            {saveLabels[activeSaveState]}
          </Badge>

          <SaveActionButton
            disabled={!canSave}
            noteId={active?.noteId}
            onSave={onSave}
            saveSignal={saveSignal}
            saveState={activeSaveState}
          />
        </div>
      </CardContent>
    </Card>
  );
}
