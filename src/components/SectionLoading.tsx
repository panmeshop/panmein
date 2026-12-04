import { createContext, useContext, useId, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { SectionLoadingState } from "@/lib/section-loading";

const LoadingContext = createContext<SectionLoadingState | null>(null);

export function useSectionLoading(loading: boolean) {
  const state = useContext(LoadingContext);
  const id = useId();
  useLayoutEffect(() => { state?.update(id, loading); }, [state, id, loading]);
  useLayoutEffect(() => () => { state?.remove(id); }, [state, id]);
}

export function SectionLoadingProvider({ children }: { children: ReactNode }) {
  const [state] = useState(() => new SectionLoadingState());
  return <LoadingContext.Provider value={state}>{children}<SectionLoading state={state} /></LoadingContext.Provider>;
}

function SectionLoading({ state }: { state: SectionLoadingState }) {
  const { pending, percent } = useSyncExternalStore(state.subscribe, state.getSnapshot, state.getSnapshot);
  if (pending === 0) return null;
  return (
    <div className="section-loading-backdrop" role="dialog" aria-modal="true" aria-labelledby="section-loading-title" aria-describedby="section-loading-description">
      <div className="section-loading-popup">
        <h2 id="section-loading-title">Fetching Data...</h2>
        <div id="section-loading-description" aria-live="polite">
          <p>Please wait...</p>
          <p>{percent}% completed.</p>
        </div>
        <div className="section-loading-ring" role="progressbar" aria-label="Fetching data" aria-valuemin={1} aria-valuemax={100} aria-valuenow={percent} />
      </div>
    </div>
  );
}