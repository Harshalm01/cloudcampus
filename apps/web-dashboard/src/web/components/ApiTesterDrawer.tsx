import { useState, type FormEvent } from "react";
import { Check, Copy, Loader2, Send, Webhook, X } from "lucide-react";

interface ApiTesterDrawerProps {
  onClose: () => void;
}

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

export function ApiTesterDrawer({ onClose }: ApiTesterDrawerProps) {
  const [method, setMethod] = useState<(typeof METHODS)[number]>("GET");
  const [url, setUrl] = useState("https://api.github.com/zen");
  const [headersText, setHeadersText] = useState('{\n  "Accept": "application/json"\n}');
  const [bodyText, setBodyText] = useState("{\n  \n}");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<number | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [responseText, setResponseText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const sendRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!url.trim() || busy) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    setLatency(null);
    setResponseText("");

    let parsedHeaders: Record<string, string> = {};
    if (headersText.trim()) {
      try {
        parsedHeaders = JSON.parse(headersText) as Record<string, string>;
      } catch {
        setError("Headers must be valid JSON.");
        setBusy(false);
        return;
      }
    }

    const start = performance.now();
    try {
      const init: RequestInit = { method, headers: parsedHeaders };
      if (method !== "GET" && bodyText.trim()) {
        init.body = bodyText;
      }
      const res = await fetch(url.trim(), init);
      const ms = Math.round(performance.now() - start);
      setStatus(res.status);
      setLatency(ms);
      const raw = await res.text();
      try {
        setResponseText(JSON.stringify(JSON.parse(raw), null, 2));
      } catch {
        setResponseText(raw);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network/CORS error.");
    } finally {
      setBusy(false);
    }
  };

  const copyRes = async () => {
    try {
      await navigator.clipboard.writeText(responseText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="w-88 max-w-[92vw] border-l border-[#303735]/80 bg-[#0D1012] flex flex-col shrink-0 cc-drawer-slide">
      <div className="h-10 px-3 border-b border-[#303735]/80 flex items-center justify-between text-xs font-mono shrink-0">
        <span className="inline-flex items-center gap-1.5 text-[#B9F4D5]">
          <Webhook className="w-3.5 h-3.5" /> API Tester
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <form onSubmit={sendRequest} className="p-3 space-y-2.5 border-b border-[#303735]/80 shrink-0">
        <div className="flex gap-1.5">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as (typeof METHODS)[number])}
            className="h-8 px-2 rounded-lg bg-[#191D20] border border-[#303735] font-mono text-[11px] font-bold text-[#B9F4D5] focus:outline-none focus:border-[#B9F4D5]"
          >
            {METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://api.example.com/endpoint"
            className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-[#090B0C] border border-[#303735] font-mono text-[11px] text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
          />
          <button
            type="submit"
            disabled={busy}
            className="h-8 px-3 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] font-mono text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
          </button>
        </div>

        <div className="space-y-1">
          <label className="font-mono text-[9px] uppercase tracking-wider text-[#727B77]">
            Headers (JSON)
          </label>
          <textarea
            rows={2}
            value={headersText}
            onChange={(e) => setHeadersText(e.target.value)}
            className="w-full p-2 rounded-lg bg-[#090B0C] border border-[#303735] font-mono text-[10px] text-[#A4AAA7] focus:outline-none focus:border-[#B9F4D5]"
          />
        </div>

        {method !== "GET" && (
          <div className="space-y-1">
            <label className="font-mono text-[9px] uppercase tracking-wider text-[#727B77]">
              Body (JSON)
            </label>
            <textarea
              rows={3}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              className="w-full p-2 rounded-lg bg-[#090B0C] border border-[#303735] font-mono text-[10px] text-[#A4AAA7] focus:outline-none focus:border-[#B9F4D5]"
            />
          </div>
        )}
      </form>

      {/* Response Panel */}
      <div className="flex-1 flex flex-col min-h-0 p-3 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-mono">
          <div className="flex items-center gap-2">
            <span className="text-[#727B77]">RESPONSE</span>
            {status !== null && (
              <span
                className={`px-1.5 py-0.5 rounded font-bold ${
                  status >= 200 && status < 300
                    ? "bg-[#162922] text-[#B9F4D5]"
                    : "bg-[#2B171B] text-[#FCA5A5]"
                }`}
              >
                {status}
              </span>
            )}
            {latency !== null && <span className="text-[#80DDB7]">{latency}ms</span>}
          </div>
          {responseText && (
            <button
              type="button"
              onClick={copyRes}
              className="inline-flex items-center gap-1 text-[#80DDB7] hover:text-[#B9F4D5] cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>

        {error && (
          <div className="p-2.5 rounded-lg bg-[#1F1215] border border-[#5B212A] text-[11px] font-mono text-[#FCA5A5]">
            {error}
          </div>
        )}

        <pre className="flex-1 overflow-auto p-2.5 rounded-xl bg-[#090B0C] border border-[#303735] font-mono text-[10px] text-[#F4F5F2] whitespace-pre-wrap break-words leading-relaxed">
          {responseText || "Send a request to inspect the live response here."}
        </pre>
      </div>
    </div>
  );
}

