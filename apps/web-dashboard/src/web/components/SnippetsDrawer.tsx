import { useState } from "react";
import { Check, Copy, Palette, Plus, X } from "lucide-react";

const COLOR_TOKENS = [
  { name: "bg-base", hex: "#090B0C" },
  { name: "bg-elevated", hex: "#111416" },
  { name: "surface", hex: "#191D20" },
  { name: "border", hex: "#303735" },
  { name: "mint-primary", hex: "#B9F4D5" },
  { name: "mint-muted", hex: "#80DDB7" },
  { name: "text-primary", hex: "#F4F5F2" },
  { name: "text-muted", hex: "#A4AAA7" },
];

const SNIPPETS: { id: string; title: string; tag: string; code: string }[] = [
  {
    id: "hero",
    title: "Hero Section",
    tag: "HTML/TW",
    code: `<section class="min-h-[70vh] flex flex-col items-center justify-center text-center px-6 bg-[#090B0C] text-[#F4F5F2]">
  <span class="px-3 py-1 rounded-full bg-[#162922] border border-[#80DDB7]/30 text-xs font-mono text-[#B9F4D5]">
    NEW RELEASE
  </span>
  <h1 class="mt-4 text-5xl font-bold tracking-tight">Build something remarkable.</h1>
  <p class="mt-3 max-w-xl text-[#A4AAA7]">Ship fast with clean architecture and modern design.</p>
  <button class="mt-6 px-6 py-3 rounded-full bg-[#B9F4D5] text-[#090B0C] font-semibold">
    Get Started
  </button>
</section>`,
  },
  {
    id: "navbar",
    title: "Sticky Navbar",
    tag: "HTML/TW",
    code: `<header class="sticky top-0 z-50 h-16 px-6 bg-[#0D1012]/95 border-b border-[#303735] flex items-center justify-between">
  <div class="font-bold tracking-wide text-[#F4F5F2]">BRAND</div>
  <nav class="hidden md:flex items-center gap-6 text-sm text-[#A4AAA7]">
    <a href="#features" class="hover:text-[#B9F4D5]">Features</a>
    <a href="#pricing" class="hover:text-[#B9F4D5]">Pricing</a>
    <a href="#contact" class="hover:text-[#B9F4D5]">Contact</a>
  </nav>
  <a href="#start" class="px-4 py-2 rounded-full bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold">Launch</a>
</header>`,
  },
  {
    id: "card",
    title: "Feature Card",
    tag: "HTML/TW",
    code: `<div class="p-6 rounded-2xl border border-[#303735] bg-[#111416] hover:border-[#B9F4D5] transition-colors">
  <h3 class="text-lg font-semibold text-[#F4F5F2]">Fast Performance</h3>
  <p class="mt-2 text-sm text-[#A4AAA7]">Optimized for instant load times across every device.</p>
</div>`,
  },
  {
    id: "css-vars",
    title: "Graphite CSS Tokens",
    tag: "CSS",
    code: `:root {
  --bg: #090B0C;
  --surface: #111416;
  --border: #303735;
  --text: #F4F5F2;
  --muted: #A4AAA7;
  --accent: #B9F4D5;
  --accent-2: #80DDB7;
}`,
  },
  {
    id: "button",
    title: "Pill Action Button",
    tag: "JSX/TW",
    code: `<button className="px-5 py-2.5 rounded-full bg-[#B9F4D5] text-[#090B0C] text-sm font-semibold hover:bg-[#80DDB7] transition-all active:scale-95">
  Click me
</button>`,
  },
];

interface SnippetsDrawerProps {
  hasActiveFile: boolean;
  onInsert: (code: string) => void;
  onClose: () => void;
}

export function SnippetsDrawer({ hasActiveFile, onInsert, onClose }: SnippetsDrawerProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1400);
    } catch {
      // ignore
    }
  };

  return (
    <div className="w-80 border-l border-[#303735]/80 bg-[#0D1012] flex flex-col shrink-0 animate-view-enter">
      <div className="h-10 px-3 border-b border-[#303735]/80 flex items-center justify-between text-xs font-mono shrink-0">
        <span className="inline-flex items-center gap-1.5 text-[#B9F4D5]">
          <Palette className="w-3.5 h-3.5" /> Tokens &amp; Snippets
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Color Token Palette */}
        <div className="space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#727B77]">
            Color Tokens (Click to Copy)
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {COLOR_TOKENS.map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => copy(t.name, t.hex)}
                className="p-2 rounded-lg border border-[#303735] bg-[#111416] hover:border-[#B9F4D5] flex items-center gap-2 text-left cursor-pointer transition-colors"
              >
                <span
                  className="w-5 h-5 rounded border border-white/15 shrink-0"
                  style={{ backgroundColor: t.hex }}
                />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[10px] text-[#F4F5F2] truncate">{t.name}</div>
                  <div className="font-mono text-[9px] text-[#727B77]">
                    {copiedId === t.name ? "Copied!" : t.hex}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Snippet Vault */}
        <div className="space-y-2 pt-2 border-t border-[#303735]/60">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#727B77]">
            UI Snippet Vault
          </div>
          <div className="space-y-2">
            {SNIPPETS.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl border border-[#303735] bg-[#111416] space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F4F5F2]">{s.title}</span>
                  <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#162922] text-[#B9F4D5]">
                    {s.tag}
                  </span>
                </div>
                <pre className="p-2 rounded-lg bg-[#090B0C] border border-[#303735]/70 font-mono text-[10px] text-[#A4AAA7] overflow-x-auto max-h-20">
                  {s.code}
                </pre>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => copy(s.id, s.code)}
                    className="flex-1 h-7 rounded-lg border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] text-[10px] font-mono text-[#F4F5F2] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {copiedId === s.id ? <Check className="w-3 h-3 text-[#B9F4D5]" /> : <Copy className="w-3 h-3" />}
                    {copiedId === s.id ? "Copied" : "Copy"}
                  </button>
                  {hasActiveFile && (
                    <button
                      type="button"
                      onClick={() => onInsert(s.code)}
                      className="flex-1 h-7 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] text-[10px] font-mono font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Insert
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

