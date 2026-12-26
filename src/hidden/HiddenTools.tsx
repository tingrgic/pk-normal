import { lazy, Suspense } from "react";
import { useLanguage } from "../i18n/Language";
import { registerTranslations } from "../i18n/translate";
import { useHashPanel } from "../components/useHashPanel";
import Arrow from "../components/Arrow";
import catalog from "./catalog.json";
import "./hidden.css";

registerTranslations(catalog);
const Odds = __SHOW_DUELS__ ? lazy(() => import("./odds/Odds")) : null;
const Shop = __SHOW_SHOP__ ? lazy(() => import("./shop/Shop")) : null;

/** Shop and duels, rendered only in builds made with SHOW_SHOP=1 / SHOW_DUELS=1. */
export default function HiddenTools() {
  const { t } = useLanguage();
  const duels = useHashPanel("dvoboji");
  const shop = useHashPanel("shop");
  return (
    <div className="hidden-tools">
      {Odds && (
        <section className="section" id="dvoboji" ref={duels.panel} tabIndex={-1} data-tool="dvoboji">
          {duels.open ? (
            <>
              <button className="button-line" onClick={duels.close}>{t("Zatvori")}</button>
              <Suspense fallback={<p role="status">{t("Učitavanje…")}</p>}><Odds /></Suspense>
            </>
          ) : (
            <a className="text-link" href="#dvoboji">{t("Otvori dvoboje ")}<Arrow /></a>
          )}
        </section>
      )}
      {Shop && (
        <section className="section" id="shop" ref={shop.panel} tabIndex={-1} data-tool="shop">
          {shop.open ? (
            <>
              <button className="button-line" onClick={shop.close}>{t("Zatvori")}</button>
              <Suspense fallback={<p role="status">{t("Učitavanje…")}</p>}><Shop /></Suspense>
            </>
          ) : (
            <a className="text-link" href="#shop">{t("Istraži kolekciju")}<Arrow /></a>
          )}
        </section>
      )}
    </div>
  );
}
