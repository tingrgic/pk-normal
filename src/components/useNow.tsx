import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const Now = createContext(0);

/**
 * Starts from the moment the page was built, so the first client render matches the
 * prerendered HTML, then switches to the visitor's clock and follows it.
 */
export function NowProvider({ initial, children }: { initial: number; children: ReactNode }) {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return <Now.Provider value={now}>{children}</Now.Provider>;
}
export const useNow = () => useContext(Now);
