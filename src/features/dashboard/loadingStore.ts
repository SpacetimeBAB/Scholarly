// Lets each page's lists say when they have something to show, so the onboarding mist never clears onto a loading screen.
import { useEffect, useSyncExternalStore } from 'react';

type Part = 'reads' | 'nearby' | 'papers' | 'researchers';
// What each page must finish loading. A page not listed here has nothing to wait for.
const NEEDS: Record<string, Part[]> = { '/dashboard': ['reads', 'nearby'], '/papers': ['papers'], '/researchers': ['researchers'] };
const loadingParts = new Map<Part, boolean>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

// Each list reports whether it is still loading.
export function useReportLoading(part: Part, loading: boolean) {
  useEffect(() => {
    loadingParts.set(part, loading);
    emit();
    return () => { loadingParts.delete(part); emit(); };
  }, [part, loading]);
}

// True once everything the page at this address needs has loaded.
export const usePageReady = (pathname: string) =>
  useSyncExternalStore(subscribe, () => (NEEDS[pathname] ?? []).every((part) => loadingParts.get(part) === false), () => false);
