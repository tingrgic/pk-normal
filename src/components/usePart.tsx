import { Component, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { useLanguage } from "../i18n/Language";
import { late, startOver } from "../lib/late";
import { useHashPanel } from "./useHashPanel";

/** Keeps a mistake inside one part from emptying the whole page. React offers this only to classes. */
class Guard extends Component<{ onBreak: () => void; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch() {
    this.props.onBreak();
  }
  render() {
    return !this.state.broken && this.props.children;
  }
}

/** A part of the page that opens at its own #name and is fetched only then. If it does not arrive, or breaks, it is "missing". */
export function usePart<P extends object>(name: string, load: () => Promise<{ default: ComponentType<P> }>) {
  const { t } = useLanguage();
  const { open: wanted, close, panel } = useHashPanel(name);
  const [Part, setPart] = useState<ComponentType<P>>();
  const [missing, setMissing] = useState(false);
  const arrival = useRef<Promise<void> | undefined>(undefined);
  useEffect(() => {
    setMissing(false);
    if (!wanted) return;
    arrival.current ??= late(name, load, true).then(
      (module) => setPart(() => module.default),
      () => {
        arrival.current = undefined;
        setMissing(true);
      },
    );
  }, [wanted]);
  return {
    open: wanted && !missing,
    missing: wanted && missing,
    close,
    panel,
    render: (props: P) => Part
      ? <Guard onBreak={() => setMissing(true)}><Part {...props} /></Guard>
      : <p className="loading" role="status">{t("Učitavanje…")}</p>,
  };
}

/** Takes the place of the button that opens the part, and says what happened. */
export function Missing({ button, children }: { button: "button" | "button-line"; children: string }) {
  const { t } = useLanguage();
  const [trying, setTrying] = useState(false);
  async function again() {
    setTrying(true);
    await startOver();
    setTrying(false);
  }
  return (
    <>
      <p className="missing" role="alert">{trying ? t("Učitavanje…") : children}</p>
      <button className={button} data-feel="press" onClick={again}>{t("Pokušaj ponovno")}</button>
    </>
  );
}
