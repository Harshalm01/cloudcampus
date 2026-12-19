import { Check, Loader2, Rocket, Upload, XCircle } from "lucide-react";

interface DeployPipelineRadarProps {
  status: string | null;
}

export function DeployPipelineRadar({ status }: DeployPipelineRadarProps) {
  const s = (status ?? "").toLowerCase();
  const isError = s === "error" || s === "canceled";
  const isReady = s === "ready";
  const isBuilding = s === "building" || s === "queued" || s === "initializing";
  const isUploading = s === "uploading" || (!isBuilding && !isReady && !isError && Boolean(s));

  const stages = [
    {
      id: "upload",
      label: "UPLOAD",
      icon: Upload,
      done: isBuilding || isReady,
      active: isUploading,
      failed: false,
    },
    {
      id: "build",
      label: "BUILD",
      icon: Loader2,
      done: isReady,
      active: isBuilding,
      failed: isError,
    },
    {
      id: "live",
      label: "LIVE",
      icon: Rocket,
      done: isReady,
      active: false,
      failed: false,
    },
  ];

  return (
    <div className="px-4 py-2.5 border-b border-[#303735]/80 bg-[#0D1012] flex items-center gap-2 shrink-0">
      {stages.map((st, idx) => {
        const Icon = st.failed ? XCircle : st.done ? Check : st.icon;
        const trackActive = (idx === 0 && (isUploading || isBuilding || isReady)) || (idx === 1 && (isBuilding || isReady));
        const trackDone = (idx === 0 && (isBuilding || isReady)) || (idx === 1 && isReady);

        return (
          <div key={st.id} className={`flex items-center ${idx < stages.length - 1 ? "flex-1" : ""} gap-2`}>
            <div className="flex items-center gap-2 shrink-0">
              <div
                className={`w-6 h-6 rounded-full border flex items-center justify-center transition-all duration-300 ${
                  st.failed
                    ? "bg-[#2B171B] border-[#FCA5A5] text-[#FCA5A5]"
                    : st.done
                      ? "bg-[#162922] border-[#B9F4D5] text-[#B9F4D5] shadow-[0_0_10px_rgba(185,244,213,0.35)]"
                      : st.active
                        ? "bg-[#162922] border-[#80DDB7] text-[#B9F4D5] animate-pulse"
                        : "bg-[#111416] border-[#303735] text-[#727B77]"
                }`}
              >
                <Icon className={`w-3 h-3 ${st.active && st.id === "build" ? "animate-spin" : ""}`} />
              </div>
              <span
                className={`font-mono text-[10px] font-bold tracking-widest ${
                  st.failed
                    ? "text-[#FCA5A5]"
                    : st.done || st.active
                      ? "text-[#B9F4D5]"
                      : "text-[#727B77]"
                }`}
              >
                {st.failed ? "FAILED" : st.label}
              </span>
            </div>

            {idx < stages.length - 1 && (
              <div className="flex-1 h-1 rounded-full bg-[#191D20] relative overflow-hidden">
                <div
                  className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${
                    isError && idx === 1
                      ? "w-full bg-[#FCA5A5]/60"
                      : trackDone
                        ? "w-full bg-[#B9F4D5]"
                        : trackActive
                          ? "w-1/2 bg-[#80DDB7]/70"
                          : "w-0"
                  }`}
                />
                {trackActive && !trackDone && !isError && (
                  <div className="cc-radar-packet absolute top-0 bottom-0 w-10 rounded-full bg-[#B9F4D5]" />
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

