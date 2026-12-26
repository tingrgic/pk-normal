import { useCallback, useEffect, useRef, useState } from "react";

/** history.replaceState is silent; the panels and the page title need to hear about it. */
export function replaceHash(hash: string) {
  history.replaceState(history.state, "", hash || location.pathname + location.search);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

const settle = (element: HTMLElement | null) => {
  element?.scrollIntoView({ block: "start", behavior: "instant" });
  element?.focus({ preventScroll: true });
};

/** A part of the page that opens in place at its #hash and closes when the visitor leaves it, Back included. */
export function useHashPanel(name: string) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    const read = () => setOpen(location.hash === "#" + name);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [name]);
  // The browser scrolls to the hash before the panel grows or folds, so settle once it has.
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      settle(panel.current);
    } else if (wasOpen.current) {
      wasOpen.current = false;
      if (location.hash === "#pocetak") return;
      const elsewhere = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (elsewhere) elsewhere.scrollIntoView({ block: "start", behavior: "instant" });
      else settle(panel.current);
    }
  }, [open]);
  const close = useCallback(() => replaceHash(""), []);
  return { open, close, panel };
}
