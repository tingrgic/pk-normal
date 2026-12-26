import { renderToString } from "react-dom/server";
import Root from "./Root";
export function render(now: number) {
  return renderToString(<Root now={now} />);
}
