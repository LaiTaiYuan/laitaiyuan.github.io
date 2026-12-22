import { track } from "./analytics";
import { t } from "./i18n";
import { hold, useHeld } from "./still";

// Stops everything that moves by itself, and starts it again. In the same
// corner of every page.
export function MotionToggle() {
  const held = useHeld();
  const label = held ? t("播放動態效果") : t("暫停動態效果");
  return (
    <button
      type="button"
      className="motion-toggle"
      onClick={() => {
        hold(!held);
        track("motion/toggle", held ? "播放動態效果" : "暫停動態效果");
      }}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        {held ? (
          <path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l11-6.8a1 1 0 0 0 0-1.8l-11-6.8A1 1 0 0 0 8 5.2Z" />
        ) : (
          <path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" />
        )}
      </svg>
      <span>{label}</span>
    </button>
  );
}
