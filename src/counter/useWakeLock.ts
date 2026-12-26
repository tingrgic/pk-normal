import { useEffect } from "react";

/** Keeps the phone beside the board awake while a game is being scored. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let pending = false;
    let done = false;
    // The browser drops the lock whenever the tab is hidden, so ask again on return.
    const request = async () => {
      if (pending || document.hidden || (lock && !lock.released)) return;
      pending = true;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (done) void next.release();
        else lock = next;
      } catch { /* Battery saver or an unsupported device: scoring still works. */ }
      pending = false;
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [active]);
}
