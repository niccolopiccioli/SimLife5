import { useEffect, useRef } from 'react';

/**
 * Global back-navigation stack (Rule 4/9): components (modals, detail panes)
 * register a "back" handler; ESC pops the top handler instead of always jumping
 * to the hub. The fallback runs when the stack is empty.
 */
const stack: (() => void)[] = [];

export function useRegisterBack(handler: () => void): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const fn = () => ref.current();
    stack.push(fn);
    return () => {
      const i = stack.indexOf(fn);
      if (i >= 0) stack.splice(i, 1);
    };
  }, []);
}

export function handleBack(fallback: () => void): void {
  const fn = stack.pop();
  if (fn) fn();
  else fallback();
}
