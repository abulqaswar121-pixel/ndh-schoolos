import React, { useEffect, useRef } from "react";

const GROUPS: { label: string; items: string[] }[] = [
  { label: "Math", items: ["½", "⅓", "¼", "¾", "×", "÷", "±", "√", "π", "°", "²", "³", "≤", "≥", "≠", "≈", "∞", "∠", "△", "→"] },
  { label: "Tashkeel", items: ["َ", "ِ", "ُ", "ً", "ٍ", "ٌ", "ْ", "ّ", "ٰ", "ﷺ"] },
];

type Field = HTMLInputElement | HTMLTextAreaElement;

/** Inserts symbols into the last question box the teacher clicked. */
export function ExamSymbolToolbar() {
  const last = useRef<Field | null>(null);
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const t = e.target;
      if (t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && t.type === "text")) last.current = t;
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);

  function insert(sym: string) {
    const el = last.current;
    if (!el || !el.isConnected || el.disabled) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    const next = el.value.slice(0, start) + sym + el.value.slice(end);
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, next);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
    el.setSelectionRange(start + sym.length, start + sym.length);
  }

  function fraction() {
    const a = window.prompt("Top number (numerator)");
    if (!a) return;
    const b = window.prompt("Bottom number (denominator)");
    if (b) insert(`${a}⁄${b}`);
  }

  return (
    <div className="ndh-card space-y-2 p-3" aria-label="Symbols toolbar">
      <p className="text-xs font-bold">Symbols — click a question box, then a symbol</p>
      {GROUPS.map((g) => (
        <div key={g.label} className="flex flex-wrap items-center gap-1">
          <span className="w-16 text-[11px] font-semibold text-muted-foreground">{g.label}</span>
          {g.items.map((s) => (
            <button key={s} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(s)}
              className="h-7 min-w-7 rounded border border-border px-1.5 text-sm hover:bg-muted" title={s}>
              {g.label === "Tashkeel" ? `ـ${s}` : s}
            </button>
          ))}
          {g.label === "Math" && (
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={fraction}
              className="h-7 rounded border border-border px-2 text-xs font-semibold hover:bg-muted">a⁄b fraction</button>
          )}
        </div>
      ))}
      <p className="text-[11px] text-muted-foreground">Arabic text is written right-to-left automatically.</p>
    </div>
  );
}
