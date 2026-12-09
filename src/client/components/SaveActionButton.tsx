import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RotateCw, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { SaveState } from '../store/noteStore';

export type SaveSignal = {
  kind: 'success' | 'error';
  seq: number;
};

type SaveVisualState = 'idle' | 'pending' | 'success' | 'error';

type SaveActionButtonProps = {
  disabled?: boolean;
  noteId?: string;
  saveState: SaveState;
  saveSignal: SaveSignal | null;
  onSave: () => void;
};

export function SaveActionButton({
  disabled = false,
  noteId,
  saveState,
  saveSignal,
  onSave,
}: SaveActionButtonProps) {
  const [visualState, setVisualState] = useState<SaveVisualState>('idle');
  const resetTimerRef = useRef<number | null>(null);
  const lastSignalSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    setVisualState('idle');
    lastSignalSeqRef.current = saveSignal?.seq ?? 0;
  }, [noteId]);

  useEffect(() => {
    if (saveState === 'saving') {
      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
      setVisualState('pending');
      return;
    }

    if (saveState === 'dirty') {
      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
      setVisualState('idle');
    }
  }, [saveState]);

  useEffect(() => {
    if (!saveSignal || saveSignal.seq === lastSignalSeqRef.current) return;
    lastSignalSeqRef.current = saveSignal.seq;

    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    if (saveSignal.kind === 'success') {
      setVisualState('success');
      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        setVisualState('idle');
      }, 1800);
      return;
    }

    setVisualState('error');
  }, [saveSignal]);

  const label =
    visualState === 'pending'
      ? '保存中'
      : visualState === 'success'
        ? '已保存'
        : visualState === 'error'
          ? '重试'
          : '保存';

  const icon =
    visualState === 'pending' ? (
      <Loader2 className="animate-spin" data-icon="inline-start" />
    ) : visualState === 'success' ? (
      <Check data-icon="inline-start" />
    ) : visualState === 'error' ? (
      <RotateCw data-icon="inline-start" />
    ) : (
      <Save data-icon="inline-start" />
    );

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          aria-busy={visualState === 'pending'}
          className="shrink-0"
          data-state={visualState}
          disabled={disabled || visualState === 'pending'}
          onClick={onSave}
          type="button"
          variant={visualState === 'error' ? 'destructive' : 'default'}
        >
          {icon}
          <span>{label}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>保存 (Ctrl+S)</TooltipContent>
    </Tooltip>
  );
}
