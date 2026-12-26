type Direction = "diagonal" | "down-right" | "down" | "up" | "left" | "right";
const rotation: Record<Direction, number> = { up: 0, diagonal: 45, right: 90, "down-right": 135, down: 180, left: 270 };

/** Diagonal means the link leaves this site; the other directions mean what they show. */
export default function Arrow({ direction = "diagonal" }: { direction?: Direction }) {
  return (
    <svg className="arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path transform={`rotate(${rotation[direction]} 8 8)`} d="M8 14V2.5M3.5 7L8 2.5L12.5 7" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}
