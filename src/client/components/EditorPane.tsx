import { FileText } from 'lucide-react';
import { GlassCard } from '@/components/liquid-glass';
import { GLASS_CARD_OPTICS, GLASS_EDITOR_CARD_DEFAULTS } from './glassTheme';
import { countWords } from '../utils/time';

type EditorPaneProps = {
  content: string;
  readonly: boolean;
  placeholder?: string;
  onContentChange: (value: string) => void;
};

export function EditorPane({ content, readonly, placeholder, onContentChange }: EditorPaneProps) {
  const lines = content ? content.split(/\r\n|\r|\n/).length : 0;
  const words = countWords(content);

  return (
    <GlassCard
      blur={GLASS_EDITOR_CARD_DEFAULTS.blur}
      className="min-h-[calc(100svh-12rem)] rounded-2xl sm:min-h-[62vh] sm:rounded-3xl lg:min-h-[calc(100svh-9rem)]"
      optics={GLASS_CARD_OPTICS}
      tint={GLASS_EDITOR_CARD_DEFAULTS.tint}
    >
      <section className="grid h-full min-h-[inherit] grid-rows-[auto_1fr_auto] overflow-hidden rounded-[inherit]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 bg-slate-900/[0.02] px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <div className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm">
              <FileText size={16} />
            </div>
            <h2 className="font-heading text-sm font-bold text-slate-900">编辑区</h2>
          </div>
        </div>

        <div className="grid min-h-0">
          <textarea
            className="min-h-[calc(100svh-16rem)] resize-none border-0 bg-transparent p-4 font-mono text-base leading-7 text-slate-800 outline-none placeholder:text-slate-500/80 sm:min-h-[56vh] sm:p-5 md:p-8 lg:min-h-[calc(100svh-13rem)]"
            disabled={readonly}
            id="netcut-editor"
            onChange={(event) => onContentChange(event.target.value)}
            placeholder={placeholder ?? (readonly ? '当前内容不可编辑' : '在此输入或粘贴内容...')}
            spellCheck={false}
            value={content}
          />
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 bg-slate-900/[0.02] px-4 py-3 text-sm text-slate-600 md:px-6">
          <span>{lines} 行</span>
          <span>{words} 词 / {content.length} 字符</span>
        </footer>
      </section>
    </GlassCard>
  );
}
