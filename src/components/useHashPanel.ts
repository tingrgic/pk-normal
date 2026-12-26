import { useCallback, useEffect, useRef, useState } from "react";

/** A part of the page that opens in place when its #hash is visited. */
export function useHashPanel(name: string) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const read = () => {
      if (location.hash === "#" + name) setOpen(true);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [name]);
  // The prerendered page scrolls to the hash before the panel grows; settle once it has opened.
  useEffect(() => {
    if (!open) return;
    panel.current?.scrollIntoView({ block: "start", behavior: "instant" });
    panel.current?.focus({ preventScroll: true });
  }, [open]);
  const close = useCallback(() => {
    setOpen(false);
    if (location.hash === "#" + name) history.replaceState(null, "", location.pathname + location.search);
    requestAnimationFrame(() => {
      panel.current?.scrollIntoView({ block: "start", behavior: "instant" });
      panel.current?.focus({ preventScroll: true });
    });
  }, [name]);
  return { open, setOpen, close, panel };
}
