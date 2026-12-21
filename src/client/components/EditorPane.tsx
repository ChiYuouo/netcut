import { FileText } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { formatBytes, type WorkspaceCapacity } from '../utils/capacity';
import { countWords } from '../utils/time';

type EditorPaneProps = {
  content: string;
  readonly: boolean;
  loading?: boolean;
  placeholder?: string;
  capacity?: WorkspaceCapacity;
  onContentChange: (value: string) => void;
};

export function EditorPane({
  content,
  readonly,
  loading = false,
  placeholder,
  capacity,
  onContentChange,
}: EditorPaneProps) {
  const lines = content ? content.split(/\r\n|\r|\n/).length : 0;
  const words = countWords(content);
  const showSkeleton = loading && !content;

  return (
    <Card className="min-h-[calc(100svh-12rem)] gap-0 py-0 shadow-xs sm:min-h-[62vh] lg:min-h-[calc(100svh-9rem)]">
      <section className="grid h-full min-h-[inherit] grid-rows-[auto_1fr_auto]">
        <div className="flex items-center justify-between gap-3 border-b bg-muted/30 px-4 py-3 md:px-6">
          <div className="flex items-center gap-2.5">
            <div className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
              <FileText className="size-4" />
            </div>
            <h2 className="font-heading text-sm font-semibold text-foreground">编辑区</h2>
          </div>
        </div>

        <div className="grid min-h-0">
          {showSkeleton ? (
            <div
              aria-busy="true"
              aria-label="正在加载内容"
              className="min-h-[calc(100svh-16rem)] space-y-3.5 p-4 sm:min-h-[56vh] sm:p-5 md:p-8 lg:min-h-[calc(100svh-13rem)]"
            >
              <Skeleton className="h-5 w-2/5" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-3/5" />
            </div>
          ) : (
            <Textarea
              className="field-sizing-fixed min-h-[calc(100svh-16rem)] resize-none rounded-none border-0 bg-transparent p-4 font-mono text-base leading-7 shadow-none focus-visible:ring-0 animate-in fade-in-0 duration-200 motion-reduce:animate-none sm:min-h-[56vh] sm:p-5 md:p-8 lg:min-h-[calc(100svh-13rem)]"
              disabled={readonly}
              id="netcut-editor"
              onChange={(event) => onContentChange(event.target.value)}
              placeholder={placeholder ?? (readonly ? '当前内容不可编辑' : '在此输入或粘贴内容...')}
              spellCheck={false}
              value={content}
            />
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/30 px-4 py-3 text-sm text-muted-foreground md:px-6">
          {showSkeleton ? (
            <>
              <Skeleton className="h-4 w-12" />
              <Skeleton className="h-4 w-28" />
            </>
          ) : (
            <>
              <span>{lines} 行</span>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                {capacity ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div
                        aria-label="当前工作区容量占用"
                        className={cn(
                          'flex items-center gap-2 text-xs tabular-nums',
                          capacity.level === 'danger'
                            ? 'font-medium text-destructive'
                            : capacity.level === 'warning'
                              ? 'text-amber-600'
                              : 'text-muted-foreground',
                        )}
                      >
                        <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-200',
                              capacity.level === 'danger'
                                ? 'bg-destructive'
                                : capacity.level === 'warning'
                                  ? 'bg-amber-500'
                                  : 'bg-muted-foreground/45',
                            )}
                            style={{ width: `${Math.min(100, Math.max(0, capacity.ratio * 100))}%` }}
                          />
                        </div>
                        <span>
                          {formatBytes(capacity.plainBytes)} / {formatBytes(capacity.maxPlainBytes)}
                        </span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      {capacity.isOverLimit
                        ? '已超过单次保存上限，请精简或拆分标签后再保存'
                        : '当前名称下全部标签页加密前预估总大小'}
                    </TooltipContent>
                  </Tooltip>
                ) : null}
                <span>
                  {words} 词 / {content.length} 字符
                </span>
              </div>
            </>
          )}
        </footer>
      </section>
    </Card>
  );
}
