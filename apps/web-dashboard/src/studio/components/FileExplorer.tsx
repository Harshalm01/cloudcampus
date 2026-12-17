import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { StudioTreeNode } from "../services/studioApi";

interface FileExplorerProps {
  workspace: string;
  nodes: StudioTreeNode[];
  activePath: string | null;
  onSelectFile: (path: string) => void;
  onCreateEntry: (path: string, type: "file" | "directory") => Promise<void>;
  onRenameEntry: (oldPath: string, newPath: string) => Promise<void>;
  onDeleteEntry: (path: string) => Promise<void>;
  onRefresh: () => void;
}

export function FileExplorer({
  workspace,
  nodes,
  activePath,
  onSelectFile,
  onCreateEntry,
  onRenameEntry,
  onDeleteEntry,
  onRefresh,
}: FileExplorerProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState<{ parent: string; type: "file" | "directory" } | null>(null);
  const [newName, setNewName] = useState("");

  async function submitCreate() {
    if (!creating || !newName.trim()) {
      setCreating(null);
      return;
    }
    const target = creating.parent ? `${creating.parent}/${newName.trim()}` : newName.trim();
    await onCreateEntry(target, creating.type);
    setNewName("");
    setCreating(null);
  }

  function renderNode(node: StudioTreeNode, depth: number) {
    const isDir = node.type === "directory";
    const isOpen = !!expanded[node.path];
    const isActive = activePath === node.path;

    return (
      <div key={node.path}>
        <div
          onClick={() => {
            if (isDir) {
              setExpanded((prev) => ({ ...prev, [node.path]: !isOpen }));
            } else {
              onSelectFile(node.path);
            }
          }}
          style={{ paddingLeft: `${8 + depth * 12}px` }}
          className={`group h-7 pr-2 flex items-center justify-between text-xs cursor-pointer select-none transition-colors ${
            isActive
              ? "bg-[#1C1C22] text-[#F4F4F5]"
              : "text-[#A1A1AA] hover:bg-[#16161B] hover:text-[#F4F4F5]"
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {isDir ? (
              isOpen ? (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#71717A]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#71717A]" />
              )
            ) : (
              <span className="w-3.5 shrink-0" />
            )}
            {isDir ? (
              isOpen ? (
                <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[#E4E4E7]" />
              ) : (
                <Folder className="w-3.5 h-3.5 shrink-0 text-[#A1A1AA]" />
              )
            ) : (
              <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[#71717A]" />
            )}
            <span className="truncate font-mono text-[11px]">{node.name}</span>
          </div>

          <div className="hidden group-hover:flex items-center gap-1 shrink-0">
            {isDir && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((p) => ({ ...p, [node.path]: true }));
                  setCreating({ parent: node.path, type: "file" });
                }}
                title="New File"
                className="p-0.5 hover:text-[#F4F4F5]"
              >
                <FilePlus className="w-3 h-3" />
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                const next = window.prompt("Rename to:", node.path);
                if (next && next.trim() && next.trim() !== node.path) {
                  onRenameEntry(node.path, next.trim());
                }
              }}
              title="Rename"
              className="p-0.5 hover:text-[#F4F4F5]"
            >
              <Pencil className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm(`Delete '${node.path}'?`)) {
                  onDeleteEntry(node.path);
                }
              }}
              title="Delete"
              className="p-0.5 hover:text-[#FCA5A5]"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {isDir && isOpen && node.children?.map((child) => renderNode(child, depth + 1))}
      </div>
    );
  }

  const rootName = workspace.split(/[/\\]/).filter(Boolean).pop() ?? "Workspace";

  return (
    <div className="h-full flex flex-col">
      <div className="h-9 px-3 border-b border-[#242429] flex items-center justify-between shrink-0">
        <span className="text-[11px] font-semibold tracking-wider uppercase text-[#A1A1AA] truncate">
          {rootName}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCreating({ parent: "", type: "file" })}
            title="New File"
            className="p-1 rounded hover:bg-[#18181C] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
          >
            <FilePlus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setCreating({ parent: "", type: "directory" })}
            title="New Folder"
            className="p-1 rounded hover:bg-[#18181C] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRefresh}
            title="Refresh Explorer"
            className="p-1 rounded hover:bg-[#18181C] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {creating && (
        <div className="p-2 border-b border-[#242429] bg-[#141418]">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitCreate();
              if (e.key === "Escape") setCreating(null);
            }}
            onBlur={submitCreate}
            placeholder={creating.type === "file" ? "filename.ext" : "folder-name"}
            className="w-full h-7 px-2 rounded bg-[#09090B] border border-[#34343C] font-mono text-xs text-[#F4F4F5] focus:outline-none"
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto py-1">
        {nodes.length === 0 ? (
          <div className="px-3 py-6 text-xs text-[#71717A] text-center">Empty workspace</div>
        ) : (
          nodes.map((n) => renderNode(n, 0))
        )}
      </div>
    </div>
  );
}

