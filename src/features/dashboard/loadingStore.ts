// Lets the Dashboard's two lists say when they have something to show, so the onboarding mist never clears onto a loading screen.
import { useEffect, useSyncExternalStore } from 'react';

type Part = 'reads' | 'nearby';
const loadingParts = new Map<Part, boolean>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const ready = () => loadingParts.get('reads') === false && loadingParts.get('nearby') === false;

// Each list reports whether it is still loading.
export function useReportLoading(part: Part, loading: boolean) {
  useEffect(() => {
    loadingParts.set(part, loading);
    emit();
    return () => { loadingParts.delete(part); emit(); };
  }, [part, loading]);
}

// True once both lists are on screen and neither is loading.
export const useDashboardReady = () => useSyncExternalStore(subscribe, ready, () => false);
