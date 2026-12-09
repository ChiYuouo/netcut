import { flushSync } from 'react-dom';
import type { NavigateFunction, NavigateOptions } from 'react-router-dom';

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => unknown;
};

export function navigateWithTransition(
  navigate: NavigateFunction,
  to: string,
  options?: NavigateOptions,
  afterNavigate?: () => void,
) {
  const perform = () => {
    navigate(to, options);
    afterNavigate?.();
  };

  if (typeof document === 'undefined' || typeof window === 'undefined') {
    perform();
    return;
  }

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as DocumentWithViewTransition;

  if (prefersReducedMotion || typeof doc.startViewTransition !== 'function') {
    perform();
    return;
  }

  try {
    doc.startViewTransition(() => {
      flushSync(perform);
    });
  } catch {
    perform();
  }
}
