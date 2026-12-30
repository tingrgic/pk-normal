import React from "react";
import { createRoot } from "react-dom/client";
import "../../../../styles/fonts.css";
import "../../../../styles/main.css";
import "../../../../lib/feel/feel.css";
import "../../sponsors.css";
import { LanguageProvider } from "../../../../i18n/Language";
import { registerTranslations } from "../../../../i18n/translate";
import catalog from "../../catalog.json";
import Sponsors from "../../Sponsors";

registerTranslations(catalog);

createRoot(document.getElementById("root")!).render(
  <React.StrictMode><LanguageProvider><Sponsors /></LanguageProvider></React.StrictMode>,
);
