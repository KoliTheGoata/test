interface PixelDiceIconProps {
  face: number; // 1..6
  className?: string;
}

const PIP_MAP: Record<number, [number, number][]> = {
  1: [[7, 7]],
  2: [[4, 4], [10, 10]],
  3: [[4, 4], [7, 7], [10, 10]],
  4: [[4, 4], [10, 4], [4, 10], [10, 10]],
  5: [[4, 4], [10, 4], [7, 7], [4, 10], [10, 10]],
  6: [[4, 3.5], [10, 3.5], [4, 7], [10, 7], [4, 10.5], [10, 10.5]],
};

/** Crisp pixel-grid SVG die matching the 1px #1a1626 OMORI ink aesthetic */
export function PixelDiceIcon({ face, className = 'w-6 h-6' }: PixelDiceIconProps) {
  const pips = PIP_MAP[((face - 1) % 6) + 1] ?? PIP_MAP[5];
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {/* Outer 1px crisp dark ink outline */}
      <rect x="2" y="1" width="12" height="1" fill="#1a1626" />
      <rect x="2" y="14" width="12" height="1" fill="#1a1626" />
      <rect x="1" y="2" width="1" height="12" fill="#1a1626" />
      <rect x="14" y="2" width="1" height="12" fill="#1a1626" />
      {/* Ivory face */}
      <rect x="2" y="2" width="12" height="12" fill="#f7f4ee" />
      {/* Subtle bottom/right shade for tactile pixel depth */}
      <rect x="2" y="12" width="12" height="2" fill="#dfd8e6" />
      <rect x="12" y="2" width="2" height="12" fill="#dfd8e6" />
      {/* Crisp top-left highlight */}
      <rect x="2" y="2" width="10" height="1" fill="#ffffff" />
      <rect x="2" y="3" width="1" height="9" fill="#ffffff" />
      {/* Pips */}
      {pips.map(([px, py], i) => (
        <rect
          key={i}
          x={Math.round(px)}
          y={Math.round(py)}
          width="2"
          height="2"
          fill={face === 1 ? '#d94d6b' : '#1a1626'}
        />
      ))}
    </svg>
  );
}
