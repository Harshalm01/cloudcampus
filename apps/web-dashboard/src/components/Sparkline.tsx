import { memo, useMemo } from "react";

interface SparklineProps {
  values: number[];
  max?: number;
  strokeColor?: string;
  height?: number;
}

/**
 * Lightweight SVG sparkline with solid stroke and subtle solid fill (zero gradients).
 */
export const Sparkline = memo(function Sparkline({
  values,
  max = 100,
  strokeColor = "#E4E4E7",
  height = 40,
}: SparklineProps) {
  const { linePath, areaPath } = useMemo(() => {
    const width = 200;
    const pts = values.length > 1 ? values : [0, values[0] ?? 0];
    const safeMax = max > 0 ? max : 100;

    const coords = pts.map((v, idx) => {
      const x = (idx / (pts.length - 1)) * width;
      const clamped = Math.max(0, Math.min(v, safeMax));
      const y = height - (clamped / safeMax) * (height - 4) - 2;
      return { x, y };
    });

    const line = coords
      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");
    const area = `${line} L ${width} ${height} L 0 ${height} Z`;
    return { linePath: line, areaPath: area };
  }, [values, max, height]);

  return (
    <svg
      viewBox={`0 0 200 ${height}`}
      preserveAspectRatio="none"
      className="w-full overflow-visible"
      style={{ height }}
      aria-hidden="true"
    >
      <path d={areaPath} fill={strokeColor} fillOpacity={0.07} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
});

