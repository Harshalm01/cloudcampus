import { useRef, useState, type DragEvent } from "react";
import { Check, Copy, Image as ImageIcon, Upload, X, ZoomIn, ZoomOut } from "lucide-react";

interface AssetItem {
  name: string;
  path: string;
  url: string;
  sizeBytes: number;
  width?: number;
  height?: number;
}

interface AssetsDrawerProps {
  existingPaths: string[];
  onUploadFile: (path: string, content: string) => Promise<void>;
  onClose: () => void;
}

export function AssetsDrawer({ existingPaths, onUploadFile, onClose }: AssetsDrawerProps) {
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [selected, setSelected] = useState<AssetItem | null>(null);
  const [dragging, setDragging] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const imagePaths = existingPaths.filter((p) =>
    /\.(svg|png|jpe?g|webp|gif|ico)$/i.test(p)
  );

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setMsg(null);
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith("image/")) continue;
      if (file.size > 1_500_000) {
        setMsg(`Skipped ${file.name} (keep browser uploads under 1.5 MB).`);
        continue;
      }
      const isSvg = file.name.toLowerCase().endsWith(".svg");
      const targetPath = `public/images/${file.name.replace(/\s+/g, "-")}`;
      const reader = new FileReader();
      reader.onload = async () => {
        const result = String(reader.result ?? "");
        const item: AssetItem = {
          name: file.name,
          path: targetPath,
          url: isSvg ? URL.createObjectURL(file) : result,
          sizeBytes: file.size,
        };
        if (isSvg) {
          await onUploadFile(targetPath, result).catch(() => {});
        } else {
          await onUploadFile(targetPath, result).catch(() => {});
        }
        setAssets((prev) => [item, ...prev.filter((a) => a.path !== targetPath)]);
        setSelected(item);
        setMsg(`Uploaded ${targetPath}`);
      };
      if (isSvg) reader.readAsText(file);
      else reader.readAsDataURL(file);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const copySnippet = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(label);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="absolute inset-0 z-30 w-full md:static md:w-80 md:border-l border-[#303735]/80 bg-[#0D1012] flex flex-col shrink-0 cc-drawer-slide pb-14 md:pb-0">
      <div className="h-10 px-3 border-b border-[#303735]/80 flex items-center justify-between text-xs font-mono shrink-0">
        <span className="inline-flex items-center gap-1.5 text-[#B9F4D5]">
          <ImageIcon className="w-3.5 h-3.5" /> Assets &amp; Media
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded text-[#727B77] hover:text-[#F4F5F2] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3 space-y-3 flex-1 overflow-y-auto">
        {/* Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
          className={`p-4 rounded-xl border-2 border-dashed text-center cursor-pointer transition-colors ${
            dragging
              ? "border-[#B9F4D5] bg-[#162922]"
              : "border-[#303735] bg-[#111416] hover:border-[#80DDB7]/60"
          }`}
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <Upload className="w-5 h-5 text-[#80DDB7] mx-auto mb-1.5" />
          <div className="text-xs font-medium text-[#F4F5F2]">Drop images or click to upload</div>
          <div className="text-[10px] font-mono text-[#727B77] mt-0.5">
            PNG, JPG, WEBP, SVG · Saves to public/images/
          </div>
        </div>

        {msg && <div className="text-[11px] font-mono text-[#80DDB7]">{msg}</div>}

        {/* Active Asset Preview */}
        {selected && (
          <div className="rounded-xl border border-[#303735] bg-[#111416] p-3 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-[#F4F5F2] truncate">{selected.name}</span>
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="text-[#80DDB7] hover:text-[#B9F4D5] cursor-pointer"
                title={zoomed ? "Reset zoom" : "Zoom in"}
              >
                {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div
              className="h-36 rounded-lg border border-[#303735] overflow-auto flex items-center justify-center p-2"
              style={{
                backgroundImage:
                  "linear-gradient(45deg, #191D20 25%, transparent 25%), linear-gradient(-45deg, #191D20 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #191D20 75%), linear-gradient(-45deg, transparent 75%, #191D20 75%)",
                backgroundSize: "14px 14px",
                backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0",
              }}
            >
              <img
                src={selected.url}
                alt={selected.name}
                onLoad={(e) => {
                  const img = e.currentTarget;
                  if (!selected.width) {
                    setSelected((s) =>
                      s ? { ...s, width: img.naturalWidth, height: img.naturalHeight } : null
                    );
                  }
                }}
                className={`transition-transform duration-200 ${zoomed ? "scale-150" : "max-h-full max-w-full object-contain"}`}
              />
            </div>
            <div className="text-[10px] font-mono text-[#727B77] flex justify-between">
              <span>{selected.width ? `${selected.width}×${selected.height}px` : "image"}</span>
              <span>{(selected.sizeBytes / 1024).toFixed(1)} KB</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => copySnippet("img", `<img src="/${selected.path.replace(/^public\//, "")}" alt="${selected.name}" />`)}
                className="h-7 rounded-lg bg-[#191D20] border border-[#303735] hover:border-[#B9F4D5] text-[10px] font-mono text-[#F4F5F2] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                {copiedKey === "img" ? <Check className="w-3 h-3 text-[#B9F4D5]" /> : <Copy className="w-3 h-3" />}
                Copy &lt;img&gt;
              </button>
              <button
                type="button"
                onClick={() => copySnippet("path", `/${selected.path.replace(/^public\//, "")}`)}
                className="h-7 rounded-lg bg-[#191D20] border border-[#303735] hover:border-[#B9F4D5] text-[10px] font-mono text-[#F4F5F2] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                {copiedKey === "path" ? <Check className="w-3 h-3 text-[#B9F4D5]" /> : <Copy className="w-3 h-3" />}
                Copy Path
              </button>
            </div>
          </div>
        )}

        {/* Uploaded Session Assets */}
        {assets.length > 0 && (
          <div className="space-y-1.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#727B77]">
              Uploaded Assets ({assets.length})
            </div>
            <div className="grid grid-cols-2 gap-2">
              {assets.map((a) => (
                <button
                  key={a.path}
                  type="button"
                  onClick={() => setSelected(a)}
                  className={`p-1.5 rounded-lg border text-left cursor-pointer ${
                    selected?.path === a.path
                      ? "border-[#B9F4D5] bg-[#162922]"
                      : "border-[#303735] bg-[#111416] hover:border-[#80DDB7]/40"
                  }`}
                >
                  <div className="h-14 rounded bg-[#090B0C] flex items-center justify-center overflow-hidden mb-1">
                    <img src={a.url} alt={a.name} className="max-h-full max-w-full object-contain" />
                  </div>
                  <div className="font-mono text-[10px] text-[#F4F5F2] truncate">{a.name}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Existing Repo Image Paths */}
        {imagePaths.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[#303735]/60">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#727B77]">
              Workspace Images ({imagePaths.length})
            </div>
            <div className="space-y-1">
              {imagePaths.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => copySnippet(p, `/${p.replace(/^public\//, "")}`)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#303735] bg-[#111416] hover:border-[#B9F4D5] flex items-center justify-between text-[10px] font-mono text-[#A4AAA7] cursor-pointer"
                >
                  <span className="truncate">{p}</span>
                  {copiedKey === p ? (
                    <Check className="w-3 h-3 text-[#B9F4D5] shrink-0" />
                  ) : (
                    <Copy className="w-3 h-3 shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

