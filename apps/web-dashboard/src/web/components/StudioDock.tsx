import {
  Clapperboard,
  Eye,
  FolderTree,
  GitCommitHorizontal,
  Image as ImageIcon,
  KeyRound,
  Network,
  PenTool,
  QrCode,
} from "lucide-react";

type DrawerId = "commits" | "assets" | "sketch" | "schema";

interface StudioDockProps {
  explorerOpen: boolean;
  previewOpen: boolean;
  envOpen: boolean;
  rightDrawer: DrawerId | null;
  hasPublicUrl: boolean;
  onToggleExplorer: () => void;
  onTogglePreview: () => void;
  onToggleEnv: () => void;
  onToggleDrawer: (d: DrawerId) => void;
  onOpenQr: () => void;
  onOpenReel: () => void;
}

export function StudioDock({
  explorerOpen,
  previewOpen,
  envOpen,
  rightDrawer,
  hasPublicUrl,
  onToggleExplorer,
  onTogglePreview,
  onToggleEnv,
  onToggleDrawer,
  onOpenQr,
  onOpenReel,
}: StudioDockProps) {
  const items = [
    { id: "explorer", label: "Explorer", icon: FolderTree, active: explorerOpen, onClick: onToggleExplorer },
    { id: "preview", label: "Preview", icon: Eye, active: previewOpen, onClick: onTogglePreview },
    { id: "env", label: "Env Vars", icon: KeyRound, active: envOpen, onClick: onToggleEnv },
    { id: "assets", label: "Assets", icon: ImageIcon, active: rightDrawer === "assets", onClick: () => onToggleDrawer("assets") },
    { id: "commits", label: "Commits", icon: GitCommitHorizontal, active: rightDrawer === "commits", onClick: () => onToggleDrawer("commits") },
    { id: "sketch", label: "Sketch", icon: PenTool, active: rightDrawer === "sketch", onClick: () => onToggleDrawer("sketch") },
    { id: "schema", label: "Schema ER", icon: Network, active: rightDrawer === "schema", onClick: () => onToggleDrawer("schema") },
  ];

  return (
    <div className="pointer-events-none absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-0.75rem)]">
      <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-2xl border border-[#303735] bg-[#111416]/94 backdrop-blur-md shadow-2xl overflow-x-auto no-scrollbar">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              title={item.label}
              className={`cc-dock-item group relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center cursor-pointer shrink-0 ${
                item.active
                  ? "bg-[#162922] border-[#80DDB7]/60 text-[#B9F4D5]"
                  : "bg-[#191D20] border-[#303735] text-[#A4AAA7] hover:text-[#F4F5F2] hover:border-[#80DDB7]/40"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.active && (
                <span className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-[#B9F4D5]" />
              )}
              <span className="hidden sm:block pointer-events-none absolute -top-8 px-2 py-0.5 rounded-md bg-[#090B0C] border border-[#303735] font-mono text-[10px] text-[#F4F5F2] opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}

        {hasPublicUrl && (
          <>
            <div className="w-px h-5 sm:h-6 bg-[#303735] mx-0.5 shrink-0" />
            <button
              type="button"
              onClick={onOpenQr}
              title="Print QR Pass"
              className="cc-dock-item group relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#B9F4D5] text-[#090B0C] flex items-center justify-center cursor-pointer shrink-0"
            >
              <QrCode className="w-4 h-4" />
              <span className="hidden sm:block pointer-events-none absolute -top-8 px-2 py-0.5 rounded-md bg-[#090B0C] border border-[#303735] font-mono text-[10px] text-[#B9F4D5] opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                QR Share
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenReel}
              title="Create Launch Reel Video"
              className="cc-dock-item group relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-[#80DDB7]/60 bg-[#162922] text-[#B9F4D5] hover:bg-[#B9F4D5] hover:text-[#090B0C] flex items-center justify-center cursor-pointer transition-colors shrink-0"
            >
              <Clapperboard className="w-4 h-4" />
              <span className="hidden sm:block pointer-events-none absolute -top-8 px-2 py-0.5 rounded-md bg-[#090B0C] border border-[#303735] font-mono text-[10px] text-[#B9F4D5] opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                Launch Reel
              </span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

