import { useEffect, useRef } from "react";
import { api } from "./api";
import { ASSETS } from "./assets";
import { MARKUP, initLegacy } from "./legacy";

// Keep the live DOM node across remounts: the consultation state lives in
// this subtree (current step, chosen seasons), so a shell remount must
// re-attach the same node instead of resetting to the home page.
let host: HTMLDivElement | null = null;

export function App() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    if (host) {
      if (host.parentNode !== ref.current) ref.current.appendChild(host);
      return;
    }
    host = ref.current;
    host.innerHTML = MARKUP.replace(
      /assets\/([A-Za-z0-9-]+)\.webp/g,
      (_m, name: string) => ASSETS[name] ?? "",
    );
    initLegacy((prompt: string) => api.interpret({ prompt }), ASSETS);
  }, []);
  return <div ref={ref} />;
}
