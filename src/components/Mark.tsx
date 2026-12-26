/** The club's bull mark; the same geometry as public/favicon.svg. */
export default function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="14.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="16" r="7.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="16" r="3.5" fill="var(--color-accent)" />
    </svg>
  );
}
