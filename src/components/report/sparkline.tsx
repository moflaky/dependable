interface SparklineProps {
  values: number[];
  label: string;
  className?: string;
  /** A text color class; the line and its fill follow it. */
  color?: string;
}

const WIDTH = 600;
const HEIGHT = 80;
const PAD = 2;

/** A dependency-free SVG trend line. Scales to its container; the y-axis starts at zero. */
export function Sparkline({
  values,
  label,
  className = "h-20",
  color = "text-accent",
}: SparklineProps) {
  if (values.length < 2) return null;

  const max = Math.max(...values) || 1;
  const x = (i: number) => (i / (values.length - 1)) * WIDTH;
  const y = (v: number) => HEIGHT - PAD - (v / max) * (HEIGHT - PAD * 2);
  const line = values
    .map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join("");

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
      className={`w-full ${color} ${className}`}
    >
      <path d={`${line}L${WIDTH},${HEIGHT}L0,${HEIGHT}Z`} fill="currentColor" opacity="0.08" />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}
