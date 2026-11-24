import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

declare global { interface Window { NDHRunner?: (canvas: HTMLCanvasElement) => () => void } }

const LOGO = "/images/ndh-logo-gateway-cropped.png";

function Splash() {
  const [stage, setStage] = useState<"hidden" | "show" | "leave">("hidden");
  const [name, setName] = useState("SchoolOS");
  useEffect(() => {
    const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    if (!installed || sessionStorage.getItem("ndh-splash")) return;
    sessionStorage.setItem("ndh-splash", "1");
    const title = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]')?.content;
    if (title) setName(title);
    setStage("show");
    const a = setTimeout(() => setStage("leave"), 1000);
    const b = setTimeout(() => setStage("hidden"), 1400);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  if (stage === "hidden") return null;
  return (
    <div className="ndh-splash" data-leaving={stage === "leave"} aria-hidden>
      <img src={LOGO} alt="" />
      <small>NAJEEB DIGITAL HUB</small>
      <strong>{name}</strong>
    </div>
  );
}

function TopProgress() {
  const loading = useRouterState({ select: s => s.status === "pending" || s.isLoading });
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (loading) { setWidth(15); const t = setInterval(() => setWidth(w => Math.min(90, w + (90 - w) * 0.15)), 200); return () => clearInterval(t); }
    setWidth(w => (w ? 100 : 0)); const t = setTimeout(() => setWidth(0), 350); return () => clearTimeout(t);
  }, [loading]);
  return <div className="ndh-progress" style={{ width: `${width}%`, opacity: width && width < 100 ? 1 : 0 }} aria-hidden />;
}

function RunnerGame() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop: (() => void) | undefined;
    const start = () => { if (ref.current && window.NDHRunner) stop = window.NDHRunner(ref.current); };
    if (window.NDHRunner) start();
    else { const s = document.createElement("script"); s.src = "/ndh-runner.js"; s.onload = start; document.body.appendChild(s); }
    return () => stop?.();
  }, []);
  return <canvas ref={ref} className="block h-auto w-full touch-manipulation rounded-xl" />;
}

export function AppChrome() {
  const [online, setOnline] = useState(true);
  const [back, setBack] = useState(false);
  const [game, setGame] = useState(false);
  useEffect(() => {
    setOnline(navigator.onLine);
    const off = () => { setOnline(false); setBack(false); };
    const on = () => { setOnline(true); setBack(true); };
    window.addEventListener("offline", off); window.addEventListener("online", on);
    return () => { window.removeEventListener("offline", off); window.removeEventListener("online", on); };
  }, []);
  return (
    <>
      <Splash />
      <TopProgress />
      {!online && (
        <div className="ndh-notice" role="status">
          <span>Offline • Viewing saved data</span>
          <button type="button" onClick={() => setGame(true)}>Play Game</button>
        </div>
      )}
      {online && back && (
        <div className="ndh-notice" role="status">
          <button type="button" onClick={() => window.location.reload()}>Back online • Tap to reload</button>
          <button type="button" aria-label="Close" onClick={() => setBack(false)}>✕</button>
        </div>
      )}
      <Dialog open={game} onOpenChange={setGame}>
        <DialogContent className="w-[calc(100vw-1rem)] max-w-xl">
          <DialogTitle>NDH Runner</DialogTitle>
          <p className="text-sm text-muted-foreground">Tap the game to make the NDH logo jump. Your best score stays on this phone.</p>
          {game && <RunnerGame />}
        </DialogContent>
      </Dialog>
    </>
  );
}
