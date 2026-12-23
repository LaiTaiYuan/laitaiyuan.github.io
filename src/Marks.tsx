// Drawn, not written: an iPhone turns the letters ▶ and ↔ into blue emoji.
export function PlayMark() {
  return (
    <svg className="play-mark" viewBox="0 0 10 12" aria-hidden="true">
      <path d="M1.4 1.6v8.8L8.6 6z" />
    </svg>
  );
}
export function TurnMark() {
  return (
    <svg className="turn-mark" viewBox="0 0 22 10" aria-hidden="true">
      <path d="M5 1 1 5l4 4M1 5h20M17 1l4 4-4 4" />
    </svg>
  );
}

// Leads out of the site
export function OutMark() {
  return (
    <svg className="out-mark" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M1.5 8.5l7-7M3 1.5h5.5V7" />
    </svg>
  );
}
