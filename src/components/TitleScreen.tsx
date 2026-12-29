interface TitleScreenProps {
  hasSave: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenChapters: () => void;
}

export function TitleScreen({ hasSave, onNewGame, onContinue, onOpenChapters }: TitleScreenProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
      {/* Upper-left calm negative-space lockup over twilight sky */}
      <div className="pointer-events-auto flex max-w-md flex-col items-start gap-5 pt-2 sm:pt-4">
        {/* Bespoke inline SVG Title Crest */}
        <svg
          viewBox="0 0 420 138"
          className="w-[310px] sm:w-[400px] drop-shadow-[0_10px_28px_rgba(0,0,0,0.68)]"
          role="img"
          aria-label="Grand Floppa: Caracal City"
        >
          {/* Ear-tufted Caracal Crest Emblem */}
          <polygon points="18,46 14,10 38,30" fill="#d49b5d" stroke="#10141c" strokeWidth="3" />
          <polygon points="14,10 4,2 18,16" fill="#10141c" />
          <polygon points="62,46 66,10 42,30" fill="#d49b5d" stroke="#10141c" strokeWidth="3" />
          <polygon points="66,10 76,2 62,16" fill="#10141c" />
          <rect x="16" y="28" width="48" height="36" rx="12" fill="#d49b5d" stroke="#10141c" strokeWidth="3" />
          <rect x="22" y="38" width="36" height="9" rx="2" fill="#0d111a" />
          <polygon points="36,52 44,52 40,56" fill="#231a18" />

          {/* Main Display Lockup */}
          <text
            x="92"
            y="54"
            fontFamily="Anton, system-ui, sans-serif"
            fontSize="50"
            letterSpacing="2"
            fill="#f4ede1"
            stroke="#0d111a"
            strokeWidth="6"
            paintOrder="stroke fill"
          >
            GRAND FLOPPA
          </text>
          <rect x="92" y="64" width="310" height="4" fill="#f2a93b" />
          <text
            x="94"
            y="96"
            fontFamily="Barlow Condensed, system-ui, sans-serif"
            fontWeight="700"
            fontSize="28"
            letterSpacing="6.5"
            fill="#ffd27d"
            stroke="#0d111a"
            strokeWidth="4"
            paintOrder="stroke fill"
          >
            CARACAL CITY
          </text>
        </svg>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onNewGame}
            className="cta-amber cursor-pointer rounded px-7 py-3 font-ui text-lg font-bold tracking-wider uppercase transition-colors"
          >
            {hasSave ? 'New Story' : 'Play Story'}
          </button>

          {hasSave && (
            <button
              type="button"
              onClick={onContinue}
              className="cta-ghost cursor-pointer rounded px-5 py-3 font-ui text-lg font-semibold tracking-wider uppercase transition-colors"
            >
              Continue
            </button>
          )}

          <button
            type="button"
            onClick={onOpenChapters}
            className="cta-ghost cursor-pointer rounded px-5 py-3 font-ui text-base font-semibold tracking-wider uppercase transition-colors"
          >
            Chapters
          </button>
        </div>
      </div>

      {/* Single flat bottom control-hint line */}
      <div className="flex items-center justify-center pb-1">
        <p className="hud-text-stroke font-ui text-sm font-semibold tracking-widest text-[#f4ede1]/85 uppercase">
          WASD Move · Mouse Drag Look · E Talk / Drive · F Strike · Space Jump / Drift · Esc Pause
        </p>
      </div>
    </div>
  );
}
