import React, { useEffect } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import Root from "./Root";

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}
export function mount(onReady: () => void) {
  const root = document.getElementById("root")!;
  const built = Number(root.dataset.built) || Date.now();
  const app = (
    <React.StrictMode>
      <Root now={built} />
      <Ready onReady={onReady} />
    </React.StrictMode>
  );
  // As a transition the work is cut into slices, so a flight that is still on keeps its frames.
  if (root.hasChildNodes()) React.startTransition(() => { hydrateRoot(root, app); });
  else createRoot(root).render(app);
}
