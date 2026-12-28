/** A steel-tip dart, seen from the side and pointing up. Only for places where it is big enough to read. */
export default function Dart() {
  return (
    <svg className="dart" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <g stroke="currentColor" strokeWidth="1.2">
        <path d="M12 1V7M12 15V22" />
        <path d="M10.5 7H13.5V14L12 16L10.5 14Z" fill="currentColor" />
        <path d="M12 18L7 15V21L12 23L17 21V15Z" fill="currentColor" fillOpacity="0.25" />
      </g>
    </svg>
  );
}
