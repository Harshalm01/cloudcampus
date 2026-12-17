import { useEffect, useRef, useState } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Plus, Trash2 } from "lucide-react";
import { getStoredToken } from "../../lib/api";
import { studioApi } from "../services/studioApi";

interface TerminalTab {
  id: string;
  label: string;
  shell: "powershell" | "cmd";
}

interface TerminalPanelProps {
  workspace: string;
}

function XTermInstance({ sessionId, active }: { sessionId: string; active: boolean }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fitRef = useRef<FitAddon | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const term = new XTerm({
      cursorBlink: true,
      fontSize: 12,
      fontFamily: '"JetBrains Mono", Consolas, monospace',
      theme: {
        background: "#09090B",
        foreground: "#E4E4E7",
        cursor: "#F4F4F5",
        selectionBackground: "#27272A",
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    fit.fit();
    fitRef.current = fit;

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const token = getStoredToken();
    const wsUrl = `${proto}//${window.location.host}/api/v1/studio/terminal/ws/${encodeURIComponent(
      sessionId
    )}${token ? `?token=${encodeURIComponent(token)}` : ""}`;

    const ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
    };
    ws.onmessage = (ev) => {
      if (typeof ev.data === "string") {
        term.write(ev.data);
      }
    };

    const disp = term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "input", data }));
      }
    });

    const onResize = () => {
      fit.fit();
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
      }
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);

    return () => {
      ro.disconnect();
      disp.dispose();
      ws.close();
      term.dispose();
    };
  }, [sessionId]);

  useEffect(() => {
    if (active) {
      setTimeout(() => fitRef.current?.fit(), 50);
    }
  }, [active]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full p-1.5 ${active ? "block" : "hidden"}`}
    />
  );
}

export function TerminalPanel({ workspace }: TerminalPanelProps) {
  const [tabs, setTabs] = useState<TerminalTab[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function spawnTab(shell: "powershell" | "cmd" = "powershell") {
    setError(null);
    try {
      const res = await studioApi.createTerminal(workspace, shell);
      const next: TerminalTab = {
        id: res.id,
        label: `${shell} #${tabs.length + 1}`,
        shell,
      };
      setTabs((prev) => [...prev, next]);
      setActiveId(next.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start terminal.");
    }
  }

  async function closeTab(id: string) {
    await studioApi.closeTerminal(id).catch(() => {});
    setTabs((prev) => {
      const filtered = prev.filter((t) => t.id !== id);
      if (activeId === id) {
        setActiveId(filtered[0]?.id ?? null);
      }
      return filtered;
    });
  }

  useEffect(() => {
    if (workspace && tabs.length === 0) {
      spawnTab("powershell");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace]);

  return (
    <div className="h-full flex flex-col bg-[#09090B]">
      <div className="h-8 px-3 border-b border-[#1E1E24] flex items-center justify-between bg-[#111114]">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((t) => (
            <div
              key={t.id}
              onClick={() => setActiveId(t.id)}
              className={`h-6 px-2.5 rounded text-[11px] font-mono inline-flex items-center gap-2 cursor-pointer ${
                activeId === t.id
                  ? "bg-[#1C1C22] text-[#F4F4F5]"
                  : "text-[#71717A] hover:text-[#D4D4D8]"
              }`}
            >
              <span>{t.label}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(t.id);
                }}
                className="hover:text-[#FCA5A5] cursor-pointer"
                title="Close terminal"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => spawnTab("powershell")}
            className="h-6 px-2 rounded bg-[#18181C] hover:bg-[#242429] text-[11px] text-[#E4E4E7] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> PowerShell
          </button>
          <button
            onClick={() => spawnTab("cmd")}
            className="h-6 px-2 rounded bg-[#18181C] hover:bg-[#242429] text-[11px] text-[#A1A1AA] inline-flex items-center gap-1 cursor-pointer"
          >
            + CMD
          </button>
        </div>
      </div>

      {error && <div className="px-3 py-1.5 text-xs text-[#FCA5A5]">{error}</div>}

      <div className="flex-1 min-h-0 relative">
        {tabs.map((t) => (
          <XTermInstance key={t.id} sessionId={t.id} active={activeId === t.id} />
        ))}
      </div>
    </div>
  );
}

