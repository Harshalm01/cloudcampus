import { useEffect, useState, type FormEvent } from "react";
import { Bot, ExternalLink, KeyRound, Loader2, Send, Sparkles, Wrench, X } from "lucide-react";

const GEMINI_KEY_STORAGE = "cc_studio_gemini_key_v1";

interface Message {
  role: "user" | "assistant";
  text: string;
}

interface AiAssistantPanelProps {
  activeFilePath: string | null;
  activeFileContent: string;
  deployLogs: string[];
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  onClose: () => void;
}

function localFallbackHint(prompt: string, filePath: string | null, logs: string[]): string {
  const errLine = [...logs].reverse().find((l) => /error|cannot resolve|failed|exception|missing/i.test(l));
  if (errLine) {
    return (
      `Detected build error:\n\`${errLine.trim()}\`\n\n` +
      `Quick tip: Add your free Gemini API key above (click "Get free key") for deep AI code fixes tailored to ${filePath ?? "your project"}.`
    );
  }
  return (
    `Ready to help with \`${filePath ?? "your workspace"}\`!\n\n` +
    `To unlock full AI explanations, refactoring, and one-click error fixes for "${prompt.slice(0, 60)}", paste a free Gemini API key above.`
  );
}

export function AiAssistantPanel({
  activeFilePath,
  activeFileContent,
  deployLogs,
  initialPrompt,
  onClearInitialPrompt,
  onClose,
}: AiAssistantPanelProps) {
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(GEMINI_KEY_STORAGE) ?? "");
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "Hi! I'm your Web Studio AI Assistant. Open any file to explain, refactor, or debug it—or click **Fix Build Error** after a failed deploy.",
    },
  ]);

  const askAi = async (prompt: string) => {
    const trimmed = prompt.trim();
    if (!trimmed || busy) return;
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setBusy(true);

    try {
      // Prefer custom user key if entered; otherwise use secure server-side Vercel proxy.
      if (!apiKey.trim()) {
        const proxyRes = await fetch("/api/v1/web/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            prompt: trimmed,
            file_path: activeFilePath,
            file_content: activeFileContent,
            logs: deployLogs,
          }),
        });
        if (proxyRes.ok) {
          const proxyData = (await proxyRes.json()) as { reply?: string };
          setMessages((prev) => [
            ...prev,
            { role: "assistant", text: proxyData.reply || "No response returned." },
          ]);
          return;
        }
        const errData = (await proxyRes.json().catch(() => ({}))) as { detail?: { message?: string } };
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text:
              errData?.detail?.message ||
              localFallbackHint(trimmed, activeFilePath, deployLogs),
          },
        ]);
        return;
      }

      const contextParts: string[] = [
        "You are a concise, practical senior software engineer embedded inside CAMPUS CLOUD Web Studio.",
        "Give short, clear, actionable answers with code snippets when helpful.",
      ];
      if (activeFilePath) {
        contextParts.push(
          `Active file: ${activeFilePath}\n\`\`\`\n${activeFileContent.slice(0, 6000)}\n\`\`\``
        );
      }
      if (deployLogs.length > 0 && /error|fail|fix|build/i.test(trimmed)) {
        contextParts.push(
          `Recent deployment logs:\n\`\`\`\n${deployLogs.slice(-30).join("\n").slice(0, 3000)}\n\`\`\``
        );
      }
      contextParts.push(`User request: ${trimmed}`);

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: contextParts.join("\n\n") }] }],
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(data?.error?.message || `Gemini API error (${res.status}).`);
      }
      const reply =
        data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ||
        "No response returned.";
      setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: `Error: ${err instanceof Error ? err.message : "Failed to reach AI service."}`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialPrompt) {
      askAi(initialPrompt);
      onClearInitialPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleSaveKey = (val: string) => {
    setApiKey(val);
    if (val.trim()) localStorage.setItem(GEMINI_KEY_STORAGE, val.trim());
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    askAi(input);
  };

  return (
    <div className="w-80 border-l border-[#303735]/80 bg-[#0D1012] flex flex-col shrink-0">
      {/* Header */}
      <div className="h-9 px-3 border-b border-[#303735]/80 flex items-center justify-between text-xs font-mono shrink-0">
        <span className="inline-flex items-center gap-1.5 text-[#B9F4D5]">
          <Sparkles className="w-3.5 h-3.5" /> AI Assistant
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowKeyForm((v) => !v)}
            title="Gemini API Key"
            className={`p-1 rounded cursor-pointer ${
              apiKey ? "text-[#80DDB7]" : "text-[#727B77] hover:text-[#F4F5F2]"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* API Key Drawer */}
      {showKeyForm && (
        <div className="p-3 border-b border-[#303735]/80 bg-[#111416] space-y-2 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[#A4AAA7]">Gemini API Key (saved locally)</span>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-[#80DDB7] hover:underline inline-flex items-center gap-0.5"
            >
              Get free key <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => handleSaveKey(e.target.value)}
            placeholder="AIzaSy..."
            className="w-full h-8 px-2.5 rounded-lg bg-[#090B0C] border border-[#303735] font-mono text-[11px] text-[#F4F5F2] focus:outline-none focus:border-[#B9F4D5]"
          />
        </div>
      )}

      {/* Quick Actions */}
      <div className="p-2 border-b border-[#303735]/80 flex flex-wrap gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => askAi(`Explain what ${activeFilePath ?? "this code"} does concisely.`)}
          disabled={busy}
          className="h-6 px-2 rounded bg-[#191D20] border border-[#303735] hover:border-[#B9F4D5] text-[10px] font-mono text-[#F4F5F2] cursor-pointer disabled:opacity-50"
        >
          Explain
        </button>
        <button
          type="button"
          onClick={() => askAi(`Find bugs or edge cases in ${activeFilePath ?? "this code"} and suggest fixes.`)}
          disabled={busy}
          className="h-6 px-2 rounded bg-[#191D20] border border-[#303735] hover:border-[#B9F4D5] text-[10px] font-mono text-[#F4F5F2] cursor-pointer disabled:opacity-50"
        >
          Find Bugs
        </button>
        <button
          type="button"
          onClick={() => askAi(`Refactor ${activeFilePath ?? "this code"} to be cleaner and more readable.`)}
          disabled={busy}
          className="h-6 px-2 rounded bg-[#191D20] border border-[#303735] hover:border-[#B9F4D5] text-[10px] font-mono text-[#F4F5F2] cursor-pointer disabled:opacity-50"
        >
          Refactor
        </button>
        {deployLogs.length > 0 && (
          <button
            type="button"
            onClick={() => askAi("Diagnose this Vercel build error and tell me the exact fix.")}
            disabled={busy}
            className="h-6 px-2 rounded bg-[#162922] border border-[#80DDB7]/40 text-[10px] font-mono text-[#B9F4D5] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Wrench className="w-2.5 h-2.5" /> Fix Build Error
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`p-2.5 rounded-xl leading-relaxed whitespace-pre-wrap break-words ${
              m.role === "user"
                ? "bg-[#162922] border border-[#80DDB7]/30 text-[#F4F5F2] ml-4"
                : "bg-[#111416] border border-[#303735] text-[#A4AAA7] mr-2"
            }`}
          >
            {m.role === "assistant" && (
              <div className="flex items-center gap-1 text-[10px] font-mono text-[#80DDB7] mb-1">
                <Bot className="w-3 h-3" /> STUDIO AI
              </div>
            )}
            {m.text}
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#80DDB7] px-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Thinking...
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-2.5 border-t border-[#303735]/80 flex gap-1.5 shrink-0">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your code..."
          className="flex-1 h-8 px-2.5 rounded-lg bg-[#090B0C] border border-[#303735] text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="h-8 w-8 rounded-lg bg-[#B9F4D5] text-[#090B0C] hover:bg-[#80DDB7] flex items-center justify-center cursor-pointer disabled:opacity-50"
          aria-label="Send message"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}

