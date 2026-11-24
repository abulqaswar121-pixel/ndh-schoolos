import { useEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

import { refuseOfflineWorker, installedSchoolDestination, SCHOOL_APP_KEY } from "@/services/schoolApp";

declare global { interface Window { NDHTimes?: (root: HTMLElement) => () => void } }
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const LOGO = "/images/schoolos-app-icon.png";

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

function TimesGame() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let stop: (() => void) | undefined;
    const start = () => { if (ref.current && window.NDHTimes) stop = window.NDHTimes(ref.current); };
    if (window.NDHTimes) start();
    else { const s = document.createElement("script"); s.src = "/ndh-times.js"; s.onload = start; document.body.appendChild(s); }
    const wait = setInterval(() => { if (window.NDHTimes && !stop) { start(); clearInterval(wait); } }, 200);
    return () => { clearInterval(wait); stop?.(); };
  }, []);
  return <div ref={ref} />;
}

function isInstalled() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

function InstallPopup() {
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  useEffect(() => {
    if (window.location.pathname.startsWith("/s/") || isInstalled() || refuseOfflineWorker(window.location.hostname, import.meta.env.PROD, window.self !== window.top, window.location.search)) return;
    const apple = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIos(apple);
    if (apple) setShow(true);
    const capture = (e: Event) => { e.preventDefault(); setEvt(e as InstallEvent); setShow(true); };
    const done = () => setShow(false);
    window.addEventListener("beforeinstallprompt", capture); window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", capture); window.removeEventListener("appinstalled", done); };
  }, []);
  if (!show) return null;
  return (
    <div className="ndh-install" role="dialog" aria-label="Install app">
      <img src={LOGO} alt="" />
      <div className="min-w-0 flex-1">
        <strong>Install SchoolOS</strong>
        <span>{ios ? "Tap Share, then 'Add to Home Screen'" : "Open faster and use it offline"}</span>
      </div>
      {!ios && evt && <button type="button" onClick={async () => { await evt.prompt(); await evt.userChoice; setEvt(null); setShow(false); }}>Install</button>}
      <button type="button" className="ndh-x" aria-label="Close" onClick={() => setShow(false)}>✕</button>
    </div>
  );
}

export function AppChrome() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: s => s.location.pathname });
  useEffect(() => {
    let schoolId: string | null = null;
    try { schoolId = localStorage.getItem(SCHOOL_APP_KEY); } catch { /* Storage may be blocked. */ }
    const destination = installedSchoolDestination(pathname, isInstalled(), schoolId);
    if (destination) void navigate({ to: "/s/$schoolId", params: { schoolId: destination }, replace: true });
  }, [pathname, navigate]);
  const [notice, setNotice] = useState<"offline" | "back" | null>(null);
  const [game, setGame] = useState(false);
  useEffect(() => {
    // Load the game while online so it still opens after the internet goes off.
    if (!window.NDHTimes && !document.querySelector('script[src="/ndh-times.js"]')) { const g = document.createElement("script"); g.src = "/ndh-times.js"; document.body.appendChild(g); }
    if (!navigator.onLine) setNotice("offline");
    const off = () => setNotice("offline");
    const on = () => setNotice("back");
    window.addEventListener("offline", off); window.addEventListener("online", on);
    return () => { window.removeEventListener("offline", off); window.removeEventListener("online", on); };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);
  return (
    <>
      <Splash />
      <TopProgress />
      {notice && (
        <div className="ndh-notice" role="status" key={notice}>
          {notice === "offline"
            ? <><span>You're offline • Showing saved data</span><button type="button" onClick={() => { setGame(true); setNotice(null); }}>Play</button></>
            : <><span>Back online</span><button type="button" onClick={() => window.location.reload()}>Refresh</button></>}
          <button type="button" className="ndh-x" aria-label="Close" onClick={() => setNotice(null)}>✕</button>
        </div>
      )}
      <InstallPopup />
      <Dialog open={game} onOpenChange={setGame}>
        <DialogContent className="w-[calc(100vw-1rem)] max-w-md">
          <DialogTitle>Times Table Challenge</DialogTitle>
          <p className="text-sm text-muted-foreground">Answer as many as you can in 45 seconds. Your best score stays on this phone.</p>
          {game && <TimesGame />}
        </DialogContent>
      </Dialog>
    </>
  );
}
