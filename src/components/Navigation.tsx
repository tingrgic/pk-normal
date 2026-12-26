import { useEffect, useRef, useState } from "react";
import { LanguageSwitcher, useLanguage } from "../i18n/Language";
import { shut } from "../lib/feel/presence";
import Mark from "./Mark";
import { returnToTop } from "./returnToTop";

const links = [
  ["Utakmice", "utakmice"],
  ["Ekipa", "ekipa"],
  ["Klub", "o-klubu"],
  ["Brojač", "brojac"],
  ["Kontakt", "kontakt"],
];

export default function Navigation() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  // The page behind a modal menu must not scroll; a wider window has no menu to show.
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const wide = matchMedia("(min-width: 901px)");
    const leave = () => { if (wide.matches) menu.current?.close(); };
    wide.addEventListener("change", leave);
    return () => {
      document.body.style.overflow = "";
      wide.removeEventListener("change", leave);
    };
  }, [open]);
  const close = () => { if (menu.current) void shut(menu.current); };
  return (
    <header className="header">
      <a className="skip-link" href="#main">{t("Preskoči na sadržaj")}</a>
      <a href="#pocetak" className="wordmark" onClick={returnToTop}><Mark />PK Normal</a>
      <nav className="header-nav" aria-label={t("Glavna navigacija")}>
        {links.map(([label, id]) => <a key={id} href={"#" + id}>{t(label)}</a>)}
      </nav>
      <div className="header-languages"><LanguageSwitcher /></div>
      <button
        className="menu-open"
        data-feel="press"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => { menu.current?.showModal(); setOpen(true); }}
      >{t("Izbornik")}</button>
      <dialog
        ref={menu}
        className="menu"
        data-feel="drawer"
        aria-label={t("Izbornik")}
        onCancel={(event) => { event.preventDefault(); close(); }}
        onClose={() => setOpen(false)}
      >
        <div className="menu-top">
          <span className="wordmark"><Mark />PK Normal</span>
          <button className="menu-open" data-feel="press" onClick={close}>{t("Zatvori")}</button>
        </div>
        <nav aria-label={t("Glavna navigacija")}>
          {links.map(([label, id]) => (
            // Close at once: the browser scrolls to the section right after the click.
            <a key={id} href={"#" + id} data-feel="press" data-feel-size="large" onClick={() => { menu.current?.close(); document.body.style.overflow = ""; }}>{t(label)}</a>
          ))}
        </nav>
        <LanguageSwitcher />
      </dialog>
    </header>
  );
}
