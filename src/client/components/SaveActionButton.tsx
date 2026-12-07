import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RotateCw, Save } from 'lucide-react';
import { GlassLayer, GlassSwap } from '@/components/liquid-glass';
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

const BEND: CSSProperties = { scale: 'var(--glass-bend, 1)' };

const SpinnerIcon = () => (
  <svg aria-hidden="true" data-glass-spin="" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.4" viewBox="0 0 24 24">
    <path d="M21 12a9 9 0 1 1-6.22-8.56" />
  </svg>
);

const CheckDrawIcon = () => (
  <svg aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" viewBox="0 0 24 24">
    <path d="M4.5 12.75l6 6 9-13.5" data-glass-draw="" />
  </svg>
);

export function SaveActionButton({
  disabled = false,
  noteId,
  saveState,
  saveSignal,
  onSave,
}: SaveActionButtonProps) {
  const [visualState, setVisualState] = useState<SaveVisualState>('idle');
  const [pulseCount, setPulseCount] = useState(0);
  const [labelWidth, setLabelWidth] = useState<number>();
  const sizerRef = useRef<HTMLSpanElement>(null);
  const resetTimerRef = useRef<number | null>(null);
  const lastSignalSeqRef = useRef(0);

  useEffect(() => {
    const el = sizerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLabelWidth(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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
      setPulseCount((count) => count + 1);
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
      <SpinnerIcon />
    ) : visualState === 'success' ? (
      <CheckDrawIcon />
    ) : visualState === 'error' ? (
      <RotateCw />
    ) : (
      <Save />
    );

  return (
    <button
      aria-busy={visualState === 'pending'}
      className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-slate-900 px-5 text-sm font-semibold whitespace-nowrap text-white outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0"
      data-glass-host=""
      data-glass-tempo="quick"
      data-state={visualState}
      disabled={disabled || visualState === 'pending'}
      onClick={onSave}
      title="保存 (Ctrl+S)"
      type="button"
    >
      <GlassLayer material="tinted" pull={false} pulse={pulseCount} pulseHold={0.75} />
      <span className="inline-flex shrink-0 items-center" style={BEND}>
        <GlassSwap>{icon}</GlassSwap>
      </span>
      <span
        className="relative inline-flex items-center overflow-hidden transition-[width] duration-250 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
        style={{ width: labelWidth, ...BEND }}
      >
        <span aria-hidden="true" className="invisible absolute whitespace-nowrap" ref={sizerRef}>
          {label}
        </span>
        <span className="inline-flex whitespace-nowrap">
          <GlassSwap>{label}</GlassSwap>
        </span>
      </span>
    </button>
  );
}
