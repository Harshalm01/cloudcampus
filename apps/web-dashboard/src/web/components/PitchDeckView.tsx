import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  Download,
  FileText,
  Heading,
  Layers,
  LayoutTemplate,
  Maximize2,
  Plus,
  Presentation,
  QrCode,
  RefreshCw,
  Square,
  Tag,
  Trash2,
  Type,
  X,
} from "lucide-react";
import PptxGenJS from "pptxgenjs";
import { webApi, type WebProjectItem } from "../services/webApi";
import {
  DECK_THEMES,
  generateProjectDeck,
  type DeckSlide,
  type DeckThemeId,
  type SlideElement,
  type SlideElementType,
} from "../services/deckScanner";

interface PitchDeckViewProps {
  activeProject: WebProjectItem | null;
  username: string;
}

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

function hexNoHash(h: string) {
  return h.replace("#", "").toUpperCase();
}

function qrImgSrc(data: string) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&color=090b0c&bgcolor=ffffff&data=${encodeURIComponent(
    data || "https://cloudcampuss.vercel.app"
  )}`;
}

export function PitchDeckView({ activeProject, username }: PitchDeckViewProps) {
  const [slides, setSlides] = useState<DeckSlide[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [themeId, setThemeId] = useState<DeckThemeId>("mint");
  const [bgStyle, setBgStyle] = useState<"grid" | "glow" | "clean">("grid");
  const [presenting, setPresenting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [dbTables, setDbTables] = useState<string[]>([]);
  const [scanMsg, setScanMsg] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    elId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const theme = DECK_THEMES[themeId];
  const currentSlide = slides[activeIdx] ?? null;
  const selectedEl = currentSlide?.elements.find((e) => e.id === selectedElId) ?? null;

  // v2 key so existing projects automatically get the upgraded keynote layouts
  const storageKey = activeProject ? `cc_pitch_deck_v2_${activeProject.id}` : null;

  useEffect(() => {
    if (!storageKey || slides.length === 0) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ slides, themeId }));
    } catch {
      // ignore quota errors
    }
  }, [storageKey, slides, themeId]);

  const fetchDbTables = useCallback(async (projectId: string): Promise<string[]> => {
    try {
      const links = await webApi.pgListLinks(projectId);
      if (links.items.length === 0) return [];
      const res = await webApi.pgListTables(projectId, links.items[0].id);
      return res.tables
        .filter((t) => t.schema === "public" && !t.name.startsWith("cc_"))
        .map((t) => t.name);
    } catch {
      return [];
    }
  }, []);

  const handleAutoScan = useCallback(async () => {
    if (!activeProject) return;
    setScanMsg("Scanning workspace...");
    const tbls = await fetchDbTables(activeProject.id);
    setDbTables(tbls);
    const fresh = generateProjectDeck(activeProject, username, tbls);
    setSlides(fresh);
    setActiveIdx(0);
    setSelectedElId(null);
    setScanMsg(`Built ${fresh.length} slides from ${activeProject.name}`);
    window.setTimeout(() => setScanMsg(null), 2600);
  }, [activeProject, username, fetchDbTables]);

  useEffect(() => {
    if (!activeProject || !storageKey) {
      setSlides([]);
      return;
    }
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { slides?: DeckSlide[]; themeId?: DeckThemeId };
        if (parsed.slides && parsed.slides.length > 0) {
          setSlides(parsed.slides);
          if (parsed.themeId && DECK_THEMES[parsed.themeId]) setThemeId(parsed.themeId);
          setActiveIdx(0);
          setSelectedElId(null);
          return;
        }
      }
    } catch {
      // regenerate
    }
    const init = generateProjectDeck(activeProject, username, dbTables);
    setSlides(init);
    setActiveIdx(0);
    setSelectedElId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject?.id]);

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPresenting(false);
      if (e.key === "ArrowRight" || e.key === " ") {
        setActiveIdx((i) => Math.min(slides.length - 1, i + 1));
      }
      if (e.key === "ArrowLeft") {
        setActiveIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenting, slides.length]);

  const updateSlide = (fn: (s: DeckSlide) => DeckSlide) => {
    setSlides((prev) => prev.map((s, idx) => (idx === activeIdx ? fn(s) : s)));
  };

  const updateElement = (elId: string, patch: Partial<SlideElement>) => {
    updateSlide((s) => ({
      ...s,
      elements: s.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)),
    }));
  };

  const addElement = (type: SlideElementType) => {
    const defaults: Record<SlideElementType, Partial<SlideElement>> = {
      heading: { w: 58, h: 12, text: "New Section Heading", fontSize: 30, bold: true },
      text: { w: 56, h: 14, text: "Click to edit this text below.", fontSize: 16 },
      badge: { w: 22, h: 6, text: "HIGHLIGHT", fontSize: 10, bold: true },
      card: { w: 38, h: 22, text: "Describe a feature, insight, or milestone.", subtext: "CARD TITLE", fontSize: 14, accentBar: "top" },
      stat: { w: 26, h: 18, text: "99.9%", subtext: "KEY METRIC", fontSize: 28, bold: true, accentBar: "top" },
      qr: { w: 26, h: 52, text: activeProject?.production_url || "https://cloudcampuss.vercel.app", subtext: "SCAN LIVE", fontSize: 11 },
      line: { w: 18, h: 0.9, text: "" },
    };
    const el: SlideElement = {
      id: uid("el"),
      type,
      x: 10 + (currentSlide?.elements.length ?? 0) * 1.2,
      y: 22 + (currentSlide?.elements.length ?? 0) * 1.6,
      w: 38,
      h: 16,
      text: "Text",
      ...defaults[type],
    };
    updateSlide((s) => ({ ...s, elements: [...s.elements, el] }));
    setSelectedElId(el.id);
  };

  const duplicateElement = (elId: string) => {
    const src = currentSlide?.elements.find((e) => e.id === elId);
    if (!src) return;
    const copy: SlideElement = {
      ...src,
      id: uid("el"),
      x: Math.min(88, src.x + 2.5),
      y: Math.min(86, src.y + 3.5),
    };
    updateSlide((s) => ({ ...s, elements: [...s.elements, copy] }));
    setSelectedElId(copy.id);
  };

  const deleteElement = (elId: string) => {
    updateSlide((s) => ({ ...s, elements: s.elements.filter((e) => e.id !== elId) }));
    if (selectedElId === elId) setSelectedElId(null);
  };

  const addSlide = () => {
    const next: DeckSlide = {
      id: uid("sl"),
      title: `Slide ${slides.length + 1}`,
      layout: "content",
      elements: [
        { id: uid("el"), type: "badge", x: 6, y: 10, w: 22, h: 5.8, text: `0${slides.length} · TOPIC`, fontSize: 10, bold: true },
        { id: uid("el"), type: "heading", x: 6, y: 18, w: 86, h: 11, text: "Custom Slide Title", fontSize: 36, bold: true },
        { id: uid("el"), type: "line", x: 6, y: 30, w: 10, h: 0.8, text: "" },
        { id: uid("el"), type: "card", x: 6, y: 37, w: 88, h: 42, text: "Edit this slide content freely, drag elements around, or add cards, stats, badges, and QR codes.", subtext: "KEY POINTS", fontSize: 16, accentBar: "left" },
      ],
    };
    setSlides((prev) => [...prev, next]);
    setActiveIdx(slides.length);
    setSelectedElId(null);
  };

  const duplicateSlide = (idx: number) => {
    const src = slides[idx];
    if (!src) return;
    const copy: DeckSlide = {
      ...src,
      id: uid("sl"),
      title: `${src.title} Copy`,
      elements: src.elements.map((e) => ({ ...e, id: uid("el") })),
    };
    setSlides((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
    setActiveIdx(idx + 1);
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    setSlides((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
    setActiveIdx(target);
  };

  const deleteSlide = (idx: number) => {
    if (slides.length <= 1) return;
    setSlides((prev) => prev.filter((_, i) => i !== idx));
    setActiveIdx((cur) => Math.max(0, Math.min(cur, slides.length - 2)));
    setSelectedElId(null);
  };

  const handleElMouseDown = (e: MouseEvent, el: SlideElement) => {
    e.stopPropagation();
    setSelectedElId(el.id);
    if (!stageRef.current) return;
    dragRef.current = {
      elId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
    };
  };

  const handleStageMove = (e: MouseEvent) => {
    if (!dragRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - dragRef.current.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragRef.current.startY) / rect.height) * 100;
    const nx = Math.max(0, Math.min(92, dragRef.current.origX + dxPct));
    const ny = Math.max(0, Math.min(92, dragRef.current.origY + dyPct));
    updateElement(dragRef.current.elId, { x: Math.round(nx * 10) / 10, y: Math.round(ny * 10) / 10 });
  };

  const handleStageUp = () => {
    dragRef.current = null;
  };

  // Real editable .PPTX export with accent bars, top stripe, slide numbers & QR
  const handleExportPptx = async () => {
    if (!activeProject || slides.length === 0) return;
    setExporting(true);
    try {
      const pptx = new PptxGenJS();
      pptx.layout = "LAYOUT_WIDE";
      pptx.author = username;
      pptx.title = `${activeProject.name} — Presentation`;

      const SW = 13.333;
      const SH = 7.5;

      for (let sIdx = 0; sIdx < slides.length; sIdx++) {
        const slide = slides[sIdx];
        const s = pptx.addSlide();
        s.background = { color: hexNoHash(theme.bg) };

        // Top editorial accent bar
        s.addShape(pptx.ShapeType.rect, {
          x: 0, y: 0, w: SW, h: 0.08,
          fill: { color: hexNoHash(theme.accent) },
          line: { width: 0 },
        });

        // Subtle footer chrome
        s.addText(activeProject.name.toUpperCase(), {
          x: 0.78, y: SH - 0.42, w: 4, h: 0.28,
          fontSize: 8, bold: true, color: hexNoHash(theme.muted),
        });
        s.addText(`${String(sIdx + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`, {
          x: SW - 1.8, y: SH - 0.42, w: 1.0, h: 0.28,
          fontSize: 8, bold: true, color: hexNoHash(theme.accent), align: "right",
        });

        for (const el of slide.elements) {
          const x = (el.x / 100) * SW;
          const y = (el.y / 100) * SH;
          const w = (el.w / 100) * SW;
          const h = (el.h / 100) * SH;
          const fs = Math.round((el.fontSize ?? 15) * 0.88);

          if (el.type === "line") {
            s.addShape(pptx.ShapeType.rect, {
              x, y, w, h: Math.max(0.05, h),
              fill: { color: hexNoHash(theme.accent) },
              line: { width: 0 },
            });
          } else if (el.type === "badge") {
            s.addShape(pptx.ShapeType.roundRect, {
              x, y, w, h,
              fill: { color: hexNoHash(theme.accent) },
              line: { width: 0 },
              rectRadius: 0.25,
            });
            s.addText(el.text, {
              x, y, w, h,
              fontSize: Math.max(8, fs),
              bold: true,
              color: hexNoHash(theme.accentText),
              align: "center",
              valign: "middle",
            });
          } else if (el.type === "qr") {
            s.addShape(pptx.ShapeType.roundRect, {
              x, y, w, h,
              fill: { color: hexNoHash(theme.surface) },
              line: { color: hexNoHash(theme.border), width: 1 },
              rectRadius: 0.16,
            });
            const qSize = Math.min(w - 0.5, h - 1.0);
            s.addImage({
              path: qrImgSrc(el.text),
              x: x + (w - qSize) / 2,
              y: y + 0.35,
              w: qSize,
              h: qSize,
            });
            s.addText(el.subtext || "SCAN TO OPEN LIVE", {
              x: x + 0.1, y: y + h - 0.45, w: w - 0.2, h: 0.3,
              fontSize: 9, bold: true, color: hexNoHash(theme.accent), align: "center",
            });
          } else if (el.type === "card" || el.type === "stat") {
            s.addShape(pptx.ShapeType.roundRect, {
              x, y, w, h,
              fill: { color: hexNoHash(theme.surface) },
              line: { color: hexNoHash(theme.border), width: 1 },
              rectRadius: 0.14,
            });
            if (el.accentBar === "top") {
              s.addShape(pptx.ShapeType.rect, {
                x: x + 0.08, y, w: w - 0.16, h: 0.06,
                fill: { color: hexNoHash(theme.accent) }, line: { width: 0 },
              });
            } else if (el.accentBar === "left") {
              s.addShape(pptx.ShapeType.rect, {
                x, y: y + 0.1, w: 0.07, h: h - 0.2,
                fill: { color: hexNoHash(theme.accent) }, line: { width: 0 },
              });
            }
            if (el.subtext) {
              s.addText(el.subtext, {
                x: x + 0.24, y: y + 0.18, w: w - 0.44, h: 0.3,
                fontSize: 8.5, bold: true, color: hexNoHash(theme.accent), align: el.align ?? "left",
              });
            }
            s.addText(el.text, {
              x: x + 0.24,
              y: y + (el.subtext ? 0.50 : 0.20),
              w: w - 0.44,
              h: h - (el.subtext ? 0.65 : 0.34),
              fontSize: fs,
              bold: Boolean(el.bold || el.type === "stat"),
              color: hexNoHash(el.type === "stat" ? theme.accent : theme.text),
              align: el.align ?? "left",
              valign: "top",
            });
          } else {
            s.addText(el.text, {
              x, y, w, h,
              fontSize: fs,
              bold: Boolean(el.bold || el.type === "heading"),
              color: hexNoHash(el.type === "heading" ? theme.text : theme.muted),
              align: el.align ?? "left",
              valign: "top",
            });
          }
        }
      }

      const fileName = `${activeProject.name.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}-pitch-deck.pptx`;
      await pptx.writeFile({ fileName });
    } finally {
      setExporting(false);
    }
  };

  // High-res landscape PDF export
  const handleExportPdf = () => {
    if (!activeProject || slides.length === 0) return;
    const win = window.open("", "_blank");
    if (!win) return;

    const escapeHtml = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br/>");

    const pagesHtml = slides
      .map((slide, sIdx) => {
        const els = slide.elements
          .map((el) => {
            const base = `position:absolute;left:${el.x}%;top:${el.y}%;width:${el.w}%;height:${el.h}%;box-sizing:border-box;text-align:${el.align ?? "left"};`;
            if (el.type === "line") {
              return `<div style="${base}background:${theme.accent};border-radius:99px;"></div>`;
            }
            if (el.type === "badge") {
              return `<div style="${base}background:${theme.accent};color:${theme.accentText};border-radius:999px;display:flex;align-items:center;justify-content:center;font-weight:800;font-family:monospace;font-size:${el.fontSize ?? 10}px;letter-spacing:0.1em;">${escapeHtml(el.text)}</div>`;
            }
            if (el.type === "qr") {
              return `<div style="${base}background:${theme.surface};border:1px solid ${theme.border};border-radius:16px;padding:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;"><div style="background:#fff;padding:10px;border-radius:12px;"><img src="${qrImgSrc(el.text)}" style="width:170px;height:170px;display:block;"/></div><div style="font-size:10px;font-family:monospace;font-weight:700;letter-spacing:0.12em;color:${theme.accent};">${escapeHtml(el.subtext || "SCAN TO OPEN LIVE")}</div></div>`;
            }
            if (el.type === "card" || el.type === "stat") {
              const bar =
                el.accentBar === "top"
                  ? `border-top:3px solid ${theme.accent};`
                  : el.accentBar === "left"
                  ? `border-left:4px solid ${theme.accent};`
                  : "";
              return `<div style="${base}background:${theme.surface};border:1px solid ${theme.border};${bar}border-radius:14px;padding:16px 18px;overflow:hidden;">${
                el.subtext
                  ? `<div style="font-size:10px;font-family:monospace;font-weight:700;letter-spacing:0.12em;color:${theme.accent};margin-bottom:8px;">${escapeHtml(el.subtext)}</div>`
                  : ""
              }<div style="font-size:${el.fontSize ?? 15}px;font-weight:${el.bold || el.type === "stat" ? 700 : 400};color:${el.type === "stat" ? theme.accent : theme.text};line-height:1.45;">${escapeHtml(el.text)}</div></div>`;
            }
            return `<div style="${base}font-size:${el.fontSize ?? 16}px;font-weight:${el.bold || el.type === "heading" ? 800 : 400};color:${el.type === "heading" ? theme.text : theme.muted};line-height:1.25;">${escapeHtml(el.text)}</div>`;
          })
          .join("");
        const pct = ((sIdx + 1) / slides.length) * 100;
        return `<section class="slide" style="background:${theme.bg};background-image:radial-gradient(circle at 82% 24%, ${theme.bgGlow}, transparent 48%), radial-gradient(${theme.gridDot} 1px, transparent 1px);background-size:100% 100%, 24px 24px;color:${theme.text};">
          <div style="position:absolute;top:0;left:0;right:0;height:6px;background:${theme.accent};"></div>
          ${els}
          <div style="position:absolute;bottom:14px;left:6%;right:6%;display:flex;justify-content:space-between;font-family:monospace;font-size:10px;color:${theme.muted};"><span>${escapeHtml(activeProject.name.toUpperCase())}</span><span style="color:${theme.accent};">${String(sIdx + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}</span></div>
          <div style="position:absolute;bottom:0;left:0;width:${pct}%;height:4px;background:${theme.accent};"></div>
        </section>`;
      })
      .join("");

    win.document.write(`<!doctype html><html><head><title>${activeProject.name} Pitch Deck</title>
<style>
@page { size: 13.333in 7.5in; margin: 0; }
body { margin: 0; padding: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; background: ${theme.bg}; }
.slide { position: relative; width: 13.333in; height: 7.5in; page-break-after: always; overflow: hidden; }
.slide:last-child { page-break-after: auto; }
</style></head><body>${pagesHtml}<script>window.onload = () => { setTimeout(() => window.print(), 450); };</script></body></html>`);
    win.document.close();
  };

  if (!activeProject) {
    return (
      <div className="rounded-2xl border border-[#303735] bg-[#111416] p-8 text-center space-y-2 max-w-xl mx-auto mt-10">
        <Presentation className="w-8 h-8 text-[#80DDB7] mx-auto" />
        <div className="font-display text-base font-bold text-[#F4F5F2]">Select a Project First</div>
        <p className="text-xs text-[#A4AAA7]">
          Pick a workspace from the top dropdown to auto-generate a formal, keynote-grade PowerPoint &amp; PDF presentation from its real code, README, tech stack, and database.
        </p>
      </div>
    );
  }

  const renderElement = (el: SlideElement, interactive: boolean, mini = false) => {
    const isSel = interactive && selectedElId === el.id;
    const scale = mini ? 0.22 : 1;
    const common = `absolute box-border transition-shadow ${
      interactive ? "cursor-move select-none" : ""
    } ${isSel ? "ring-2 ring-[#B9F4D5] ring-offset-1 ring-offset-transparent z-20" : "z-10"}`;

    return (
      <div
        key={el.id}
        onClick={interactive ? (e) => { e.stopPropagation(); setSelectedElId(el.id); } : undefined}
        onMouseDown={interactive ? (e) => handleElMouseDown(e, el) : undefined}
        style={{
          left: `${el.x}%`,
          top: `${el.y}%`,
          width: `${el.w}%`,
          height: `${el.h}%`,
          textAlign: el.align ?? "left",
        }}
        className={common}
      >
        {el.type === "line" ? (
          <div
            className="w-full h-full rounded-full"
            style={{ backgroundColor: theme.accent }}
          />
        ) : el.type === "badge" ? (
          <div
            className="w-full h-full rounded-full flex items-center justify-center font-mono font-bold tracking-wider px-2 truncate shadow-sm"
            style={{
              backgroundColor: theme.accent,
              color: theme.accentText,
              fontSize: mini
                ? "3px"
                : `clamp(7px, ${(el.fontSize ?? 10) * 0.075}vw, ${el.fontSize ?? 10}px)`,
            }}
          >
            {el.text}
          </div>
        ) : el.type === "qr" ? (
          <div
            className="w-full h-full rounded-xl border flex flex-col items-center justify-center gap-2 p-2.5 overflow-hidden shadow-lg"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderTop: mini ? undefined : `3px solid ${theme.accent}`,
            }}
          >
            <div className="bg-white rounded-lg p-1.5 shadow-sm flex items-center justify-center w-[74%] aspect-square">
              {mini ? (
                <QrCode className="w-full h-full text-[#090B0C]" />
              ) : (
                <img
                  src={qrImgSrc(el.text)}
                  alt="Live Demo QR"
                  className="w-full h-full object-contain pointer-events-none"
                />
              )}
            </div>
            {!mini && (
              <span
                className="font-mono font-bold tracking-widest uppercase truncate max-w-full"
                style={{ color: theme.accent, fontSize: "clamp(7px, 0.7vw, 10px)" }}
              >
                {el.subtext || "SCAN TO OPEN LIVE"}
              </span>
            )}
          </div>
        ) : el.type === "card" || el.type === "stat" ? (
          <div
            className="w-full h-full rounded-xl border overflow-hidden flex flex-col shadow-md"
            style={{
              background: `linear-gradient(145deg, ${theme.surface} 0%, ${theme.surfaceAlt} 160%)`,
              borderColor: theme.border,
              borderTop:
                el.accentBar === "top"
                  ? `${mini ? 1.5 : 3}px solid ${theme.accent}`
                  : undefined,
              borderLeft:
                el.accentBar === "left"
                  ? `${mini ? 2 : 4}px solid ${theme.accent}`
                  : undefined,
              padding: mini ? "3px 4px" : "14px 16px",
            }}
          >
            {el.subtext && !mini && (
              <div
                className="font-mono font-bold uppercase tracking-widest mb-1.5 truncate"
                style={{ color: theme.accent, fontSize: "clamp(7px, 0.7vw, 10px)" }}
              >
                {el.subtext}
              </div>
            )}
            <div
              className="whitespace-pre-line leading-snug overflow-hidden"
              style={{
                color: el.type === "stat" ? theme.accent : theme.text,
                fontWeight: el.bold || el.type === "stat" ? 700 : 400,
                fontSize: mini
                  ? `${Math.max(3, (el.fontSize ?? 14) * scale)}px`
                  : `clamp(9px, ${(el.fontSize ?? 14) * 0.085}vw, ${el.fontSize ?? 14}px)`,
              }}
            >
              {el.text}
            </div>
          </div>
        ) : (
          <div
            className="w-full h-full whitespace-pre-line leading-tight overflow-hidden"
            style={{
              color: el.type === "heading" ? theme.text : theme.muted,
              fontWeight: el.bold || el.type === "heading" ? 800 : 400,
              fontSize: mini
                ? `${Math.max(3.5, (el.fontSize ?? 16) * scale)}px`
                : `clamp(10px, ${(el.fontSize ?? 16) * 0.088}vw, ${el.fontSize ?? 16}px)`,
            }}
          >
            {el.text}
          </div>
        )}

        {isSel && (
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              deleteElement(el.id);
            }}
            className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-[#EF4444] text-white flex items-center justify-center shadow cursor-pointer"
            title="Delete element"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  };

  const renderSlideShell = (slide: DeckSlide, idx: number, interactive: boolean, mini = false) => {
    const pct = ((idx + 1) / Math.max(1, slides.length)) * 100;
    const bgImage =
      bgStyle === "grid"
        ? `radial-gradient(circle at 82% 24%, ${theme.bgGlow}, transparent 48%), radial-gradient(${theme.gridDot} 1px, transparent 1px)`
        : bgStyle === "glow"
        ? `radial-gradient(circle at 85% 18%, ${theme.bgGlow}, transparent 46%), radial-gradient(circle at 12% 88%, ${theme.bgGlow}, transparent 42%)`
        : "none";
    const bgSize = bgStyle === "grid" ? (mini ? "100% 100%, 8px 8px" : "100% 100%, 22px 22px") : "100% 100%";
    return (
      <div
        className="relative w-full h-full overflow-hidden animate-view-enter"
        style={{
          backgroundColor: theme.bg,
          backgroundImage: bgImage,
          backgroundSize: bgSize,
        }}
      >
        {/* Top Editorial Accent Stripe */}
        <div
          className="absolute top-0 inset-x-0 pointer-events-none"
          style={{ height: mini ? "2px" : "4px", backgroundColor: theme.accent }}
        />

        {/* Decorative Orbital Rings on Title Slide */}
        {slide.layout === "title" && !mini && (
          <div
            className="pointer-events-none absolute -right-16 -top-16 w-80 h-80 rounded-full border"
            style={{ borderColor: theme.accentSoft }}
          >
            <div
              className="absolute inset-8 rounded-full border border-dashed"
              style={{ borderColor: theme.accentSoft }}
            />
          </div>
        )}

        {/* Slide Elements */}
        {slide.elements.map((el) => renderElement(el, interactive, mini))}

        {/* Footer Chrome + Progress Bar */}
        {!mini && (
          <div className="pointer-events-none absolute bottom-2.5 left-[6%] right-[6%] flex items-center justify-between font-mono text-[9px] tracking-widest">
            <span style={{ color: theme.muted }}>{activeProject.name.toUpperCase()}</span>
            <span style={{ color: theme.accent }}>
              {String(idx + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
            </span>
          </div>
        )}
        <div
          className="pointer-events-none absolute bottom-0 left-0 transition-all duration-300"
          style={{ width: `${pct}%`, height: mini ? "2px" : "3px", backgroundColor: theme.accent }}
        />
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="rounded-2xl border border-[#303735] bg-[#111416] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#162922] border border-[#80DDB7]/40 flex items-center justify-center">
            <Presentation className="w-4 h-4 text-[#B9F4D5]" />
          </div>
          <div>
            <div className="font-display text-sm font-bold text-[#F4F5F2] flex items-center gap-2">
              Pitch Deck Studio · {activeProject.name}
              {scanMsg && (
                <span className="font-mono text-[10px] text-[#80DDB7] font-normal">{scanMsg}</span>
              )}
            </div>
            <div className="font-mono text-[10px] text-[#727B77]">
              Keynote-grade layouts · drag, edit &amp; delete anything · real .PPTX &amp; .PDF export
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto pb-0.5 sm:pb-0">
          <button
            type="button"
            onClick={handleAutoScan}
            className="h-8 px-3 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[11px] font-mono text-[#B9F4D5] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Re-Scan
          </button>

          <select
            value={themeId}
            onChange={(e) => setThemeId(e.target.value as DeckThemeId)}
            className="h-8 px-2.5 rounded-lg border border-[#303735] bg-[#090B0C] text-[11px] font-mono text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
          >
            {Object.values(DECK_THEMES).map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>

          <select
            value={bgStyle}
            onChange={(e) => setBgStyle(e.target.value as "grid" | "glow" | "clean")}
            className="h-8 px-2.5 rounded-lg border border-[#303735] bg-[#090B0C] text-[11px] font-mono text-[#A4AAA7] focus:outline-none focus:border-[#B9F4D5]"
            title="Slide background style"
          >
            <option value="grid">BG: Blueprint</option>
            <option value="glow">BG: Ambient</option>
            <option value="clean">BG: Clean</option>
          </select>

          <button
            type="button"
            onClick={() => setPresenting(true)}
            className="h-8 px-3 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[11px] font-semibold text-[#F4F5F2] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#80DDB7]" /> Present
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="h-8 px-3 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[11px] font-semibold text-[#F4F5F2] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#80DDB7]" /> PDF
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPptx}
            className="h-8 px-3.5 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> {exporting ? "Building..." : "Export .PPTX"}
          </button>
        </div>
      </div>

      {/* Add Elements Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#727B77] mr-1 inline-flex items-center gap-1">
          <LayoutTemplate className="w-3 h-3" /> Add:
        </span>
        {[
          { type: "heading" as const, label: "Heading", icon: Heading },
          { type: "text" as const, label: "Text", icon: Type },
          { type: "card" as const, label: "Card", icon: Square },
          { type: "stat" as const, label: "Stat", icon: Layers },
          { type: "badge" as const, label: "Badge", icon: Tag },
          { type: "qr" as const, label: "QR Code", icon: QrCode },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.type}
              type="button"
              onClick={() => addElement(item.type)}
              className="h-7 px-2.5 rounded-lg border border-[#303735] bg-[#111416] hover:border-[#B9F4D5] text-[11px] font-mono text-[#F4F5F2] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon className="w-3 h-3 text-[#80DDB7]" /> {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Editor Grid: Live Miniature Slide Rail | 16:9 Keynote Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-3 rounded-2xl border border-[#303735] bg-[#111416] p-3 space-y-2 lg:max-h-[68vh] lg:overflow-y-auto">
          <div className="flex items-center justify-between px-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#80DDB7]">
              Slides ({slides.length})
            </span>
            <button
              type="button"
              onClick={addSlide}
              className="h-6 px-2 rounded bg-[#B9F4D5] text-[#090B0C] font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add
            </button>
          </div>
          <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible no-scrollbar pb-1 lg:pb-0">
          {slides.map((s, idx) => (
            <div
              key={s.id}
              onClick={() => {
                setActiveIdx(idx);
                setSelectedElId(null);
              }}
              className={`w-44 lg:w-full shrink-0 p-2 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                idx === activeIdx
                  ? "border-[#B9F4D5] bg-[#162922]/60"
                  : "border-[#303735] bg-[#191D20] hover:border-[#80DDB7]/40"
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                <span className="text-[#F4F5F2] truncate">
                  {idx + 1}. {s.title}
                </span>
                <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button type="button" onClick={() => moveSlide(idx, -1)} className="p-0.5 text-[#727B77] hover:text-[#B9F4D5] cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                  <button type="button" onClick={() => moveSlide(idx, 1)} className="p-0.5 text-[#727B77] hover:text-[#B9F4D5] cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                  <button type="button" onClick={() => duplicateSlide(idx)} className="p-0.5 text-[#727B77] hover:text-[#B9F4D5] cursor-pointer"><Copy className="w-3 h-3" /></button>
                  <button type="button" onClick={() => deleteSlide(idx)} className="p-0.5 text-[#727B77] hover:text-[#FCA5A5] cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                </div>
              </div>
              <div className="w-full aspect-video rounded-md border border-[#303735] overflow-hidden pointer-events-none">
                {renderSlideShell(s, idx, false, true)}
              </div>
            </div>
          ))}
          </div>
        </div>

        {/* Center 16:9 Canvas + Element Inspector */}
        <div className="lg:col-span-9 space-y-3">
          {currentSlide && (
            <div
              ref={stageRef}
              onClick={() => setSelectedElId(null)}
              onMouseMove={handleStageMove}
              onMouseUp={handleStageUp}
              onMouseLeave={handleStageUp}
              className="relative w-full aspect-video rounded-2xl border border-[#303735] overflow-hidden shadow-2xl"
            >
              {renderSlideShell(currentSlide, activeIdx, true, false)}
            </div>
          )}

          {selectedEl ? (
            <div className="rounded-2xl border border-[#80DDB7]/40 bg-[#111416] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#B9F4D5]">
                  Edit {selectedEl.type}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => duplicateElement(selectedEl.id)}
                    className="text-[11px] font-mono text-[#80DDB7] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteElement(selectedEl.id)}
                    className="text-[11px] font-mono text-[#FCA5A5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Delete Element
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <textarea
                  rows={2}
                  value={selectedEl.text}
                  onChange={(e) => updateElement(selectedEl.id, { text: e.target.value })}
                  placeholder={selectedEl.type === "qr" ? "URL for QR code" : "Element text"}
                  className="p-2.5 rounded-lg bg-[#090B0C] border border-[#303735] text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
                />
                <div className="space-y-2">
                  {(selectedEl.type === "card" || selectedEl.type === "stat" || selectedEl.type === "qr") && (
                    <input
                      value={selectedEl.subtext ?? ""}
                      onChange={(e) => updateElement(selectedEl.id, { subtext: e.target.value })}
                      placeholder="Header / Label"
                      className="w-full h-8 px-2.5 rounded-lg bg-[#090B0C] border border-[#303735] text-[#F4F5F2] font-mono text-[11px] focus:outline-none focus:border-[#B9F4D5]"
                    />
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="font-mono text-[10px] text-[#727B77] inline-flex items-center gap-1">
                      Size
                      <input
                        type="number"
                        min={8}
                        max={72}
                        value={selectedEl.fontSize ?? 16}
                        onChange={(e) => updateElement(selectedEl.id, { fontSize: Number(e.target.value) || 16 })}
                        className="w-14 h-7 px-1.5 rounded bg-[#090B0C] border border-[#303735] text-[#F4F5F2] font-mono text-[11px]"
                      />
                    </label>
                    <label className="font-mono text-[10px] text-[#727B77] inline-flex items-center gap-1">
                      W%
                      <input
                        type="number"
                        min={4}
                        max={96}
                        value={Math.round(selectedEl.w)}
                        onChange={(e) => updateElement(selectedEl.id, { w: Number(e.target.value) || 30 })}
                        className="w-14 h-7 px-1.5 rounded bg-[#090B0C] border border-[#303735] text-[#F4F5F2] font-mono text-[11px]"
                      />
                    </label>
                    <label className="font-mono text-[10px] text-[#727B77] inline-flex items-center gap-1">
                      H%
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={Math.round(selectedEl.h)}
                        onChange={(e) => updateElement(selectedEl.id, { h: Number(e.target.value) || 16 })}
                        className="w-14 h-7 px-1.5 rounded bg-[#090B0C] border border-[#303735] text-[#F4F5F2] font-mono text-[11px]"
                      />
                    </label>
                    <select
                      value={selectedEl.align ?? "left"}
                      onChange={(e) => updateElement(selectedEl.id, { align: e.target.value as "left" | "center" | "right" })}
                      className="h-7 px-2 rounded bg-[#090B0C] border border-[#303735] text-[#F4F5F2] font-mono text-[10px]"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => updateElement(selectedEl.id, { bold: !selectedEl.bold })}
                      className={`h-7 px-2.5 rounded border font-mono text-[10px] font-bold cursor-pointer ${
                        selectedEl.bold
                          ? "border-[#B9F4D5] bg-[#162922] text-[#B9F4D5]"
                          : "border-[#303735] bg-[#090B0C] text-[#A4AAA7]"
                      }`}
                    >
                      B
                    </button>
                    {(selectedEl.type === "card" || selectedEl.type === "stat") && (
                      <select
                        value={selectedEl.accentBar ?? "none"}
                        onChange={(e) => updateElement(selectedEl.id, { accentBar: e.target.value as "top" | "left" | "none" })}
                        className="h-7 px-2 rounded bg-[#090B0C] border border-[#303735] text-[#F4F5F2] font-mono text-[10px]"
                        title="Card accent border"
                      >
                        <option value="top">Bar: Top</option>
                        <option value="left">Bar: Left</option>
                        <option value="none">Bar: None</option>
                      </select>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#303735]/60 bg-[#111416] px-4 py-2.5 text-[11px] font-mono text-[#727B77]">
              Tip: Click any element on the slide to edit text, size, or delete it. Drag elements to rearrange freely.
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Present Mode */}
      {presenting && currentSlide && (
        <div className="fixed inset-0 z-[80] bg-black flex flex-col items-center justify-center p-4">
          <div className="relative w-full max-w-6xl aspect-video rounded-xl overflow-hidden shadow-2xl">
            {renderSlideShell(currentSlide, activeIdx, false, false)}
          </div>
          <div className="mt-4 flex items-center gap-3 font-mono text-xs text-[#F4F5F2]">
            <button
              type="button"
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              className="h-8 px-3 rounded-lg border border-[#303735] bg-[#111416] hover:border-[#B9F4D5] inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <span className="text-[#80DDB7]">
              {activeIdx + 1} / {slides.length}
            </span>
            <button
              type="button"
              onClick={() => setActiveIdx((i) => Math.min(slides.length - 1, i + 1))}
              className="h-8 px-3 rounded-lg border border-[#303735] bg-[#111416] hover:border-[#B9F4D5] inline-flex items-center gap-1 cursor-pointer"
            >
              Next <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPresenting(false)}
              className="h-8 px-3 rounded-lg bg-[#B9F4D5] text-[#090B0C] font-bold cursor-pointer"
            >
              Exit (Esc)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
