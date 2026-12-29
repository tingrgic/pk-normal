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
  // Whatever goes wrong, by our mistake or in a browser too old for this, the visitor keeps the page
  // as it stood instead of an empty one. Nothing on it answers any more, but all of it can be read.
  const page = [...root.childNodes];
  const onUncaughtError = (error: unknown) => {
    console.error(error);
    root.replaceChildren(...page);
    onReady();
  };
  // As a transition the work is cut into slices, so a flight that is still on keeps its frames.
  if (page.length) React.startTransition(() => { hydrateRoot(root, app, { onUncaughtError }); });
  else createRoot(root).render(app);
}
