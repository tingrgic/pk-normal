import { LanguageProvider } from "./i18n/Language";
import { NowProvider } from "./components/useNow";
import App from "./App";
export default function Root({ now }: { now: number }) {
  return (
    <LanguageProvider>
      <NowProvider initial={now}>
        <App />
      </NowProvider>
    </LanguageProvider>
  );
}
