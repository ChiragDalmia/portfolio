import { createElement, useEffect, useState, type ComponentType, type ReactNode } from "react";

// Suspense holds each nested reveal back 300 ms, so games that load in ten arrive through state.
export function chunk<P extends object>(load: () => Promise<{ default: ComponentType<P> }>, wait?: (props: P) => ReactNode) {
  return function Chunk(props: P) {
    const [{ part, error }, set] = useState<{ part?: ComponentType<P>; error?: unknown }>({});
    useEffect(() => {
      let live = true;
      load().then(m => { if (live) set({ part: m.default }); }, error => { if (live) set({ error }); });
      return () => { live = false; };
    }, []);
    if (error) throw error;
    return part ? createElement(part, props) : wait?.(props);
  };
}
