import { useEffect } from "react";
import { Copy, Eye, Rocket, Save, X, XCircle } from "lucide-react";

export interface StudioContextMenuState {
  x: number;
  y: number;
  tabPath: string | null;
}

interface StudioContextMenuProps {
  menu: StudioContextMenuState;
  hasDirtyTab: boolean;
  onSave?: () => void;
  onCopyPath?: () => void;
  onCloseTab?: () => void;
  onCloseOthers?: () => void;
  onTogglePreview: () => void;
  onDeployPublic: () => void;
  onClose: () => void;
}

export function StudioContextMenu({
  menu,
  hasDirtyTab,
  onSave,
  onCopyPath,
  onCloseTab,
  onCloseOthers,
  onTogglePreview,
  onDeployPublic,
  onClose,
}: StudioContextMenuProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    window.addEventListener("click", onClose);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("click", onClose);
    };
  }, [onClose]);

  const left = Math.min(menu.x, window.innerWidth - 220);
  const top = Math.min(menu.y, window.innerHeight - 240);

  return (
    <div
      style={{ left: Math.max(8, left), top: Math.max(8, top) }}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-[80] w-52 rounded-xl border border-[#303735] bg-[#111416] shadow-2xl p-1.5 space-y-0.5 text-xs font-sans cc-menu-pop"
    >
      {menu.tabPath && (
        <>
          <div className="px-2.5 py-1.5 font-mono text-[10px] text-[#727B77] truncate border-b border-[#303735]/70 mb-1">
            {menu.tabPath.split("/").pop()}
          </div>
          {onSave && (
            <button
              type="button"
              onClick={() => {
                onSave();
                onClose();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-[#F4F5F2] hover:bg-[#191D20] flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Save className="w-3.5 h-3.5 text-[#80DDB7]" />
                {hasDirtyTab ? "Save Changes" : "Save File"}
              </span>
              <span className="font-mono text-[9px] text-[#727B77]">Ctrl+S</span>
            </button>
          )}
          {onCopyPath && (
            <button
              type="button"
              onClick={() => {
                onCopyPath();
                onClose();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-[#F4F5F2] hover:bg-[#191D20] flex items-center gap-2 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[#80DDB7]" /> Copy File Path
            </button>
          )}
          {onCloseTab && (
            <button
              type="button"
              onClick={() => {
                onCloseTab();
                onClose();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-[#F4F5F2] hover:bg-[#191D20] flex items-center gap-2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5 text-[#A4AAA7]" /> Close Tab
            </button>
          )}
          {onCloseOthers && (
            <button
              type="button"
              onClick={() => {
                onCloseOthers();
                onClose();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-[#F4F5F2] hover:bg-[#191D20] flex items-center gap-2 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5 text-[#A4AAA7]" /> Close Other Tabs
            </button>
          )}
          <div className="my-1 h-px bg-[#303735]/80" />
        </>
      )}

      <button
        type="button"
        onClick={() => {
          onTogglePreview();
          onClose();
        }}
        className="w-full px-2.5 py-1.5 rounded-lg text-left text-[#F4F5F2] hover:bg-[#191D20] flex items-center gap-2 cursor-pointer"
      >
        <Eye className="w-3.5 h-3.5 text-[#80DDB7]" /> Toggle Live Preview
      </button>

      <button
        type="button"
        onClick={() => {
          onDeployPublic();
          onClose();
        }}
        className="w-full px-2.5 py-1.5 rounded-lg text-left text-[#B9F4D5] hover:bg-[#162922] flex items-center gap-2 font-medium cursor-pointer"
      >
        <Rocket className="w-3.5 h-3.5" /> Deploy Public
      </button>
    </div>
  );
}

