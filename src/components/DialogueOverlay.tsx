import { useEffect, useState } from 'react';
import type { ActiveDialogueView, DialogueChoice } from '../game/types';
import { PortraitSvg } from './PortraitSvg';

interface DialogueOverlayProps {
  dialogue: ActiveDialogueView;
  onAdvance: () => void;
  onChoose: (choice: DialogueChoice) => void;
  onClose: () => void;
}

export function DialogueOverlay({ dialogue, onAdvance, onChoose, onClose }: DialogueOverlayProps) {
  const [shownLen, setShownLen] = useState(0);

  useEffect(() => {
    setShownLen(0);
    const id = window.setInterval(() => {
      setShownLen((prev) => {
        if (prev >= dialogue.text.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 16);
    return () => window.clearInterval(id);
  }, [dialogue.nodeId, dialogue.text]);

  const isTyping = shownLen < dialogue.text.length;
  const visibleText = dialogue.text.slice(0, shownLen);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-3 sm:bottom-6 sm:px-6">
      <div
        className="game-panel pointer-events-auto w-full max-w-3xl rounded-md p-4 sm:p-5"
        role="dialog"
        aria-label={`Dialogue with ${dialogue.speakerName}`}
      >
        <div className="flex items-start gap-3.5 sm:gap-4">
          <PortraitSvg
            furColor={dialogue.furColor}
            jacketColor={dialogue.jacketColor}
            accentColor={dialogue.accentColor}
            earStyle={dialogue.earStyle}
            accessory={dialogue.accessory}
            mood={dialogue.mood}
            size={74}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="font-display text-xl tracking-wide text-[#f4ede1] sm:text-2xl">
                  {dialogue.speakerName}
                </h2>
                <span className="font-ui text-xs font-semibold tracking-widest text-[#f2a93b] uppercase">
                  {dialogue.speakerTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialogue"
                className="cursor-pointer rounded px-2 py-0.5 font-ui text-xs font-semibold tracking-wider text-[#f4ede1]/65 uppercase hover:bg-white/10 hover:text-[#f4ede1]"
              >
                Esc
              </button>
            </div>

            <p
              className="mt-1.5 min-h-[3.2rem] cursor-pointer text-sm leading-relaxed text-[#f4ede1]/95 sm:text-base"
              onClick={() => {
                if (isTyping) setShownLen(dialogue.text.length);
                else if (dialogue.choices.length === 0) onAdvance();
              }}
            >
              {visibleText}
            </p>

            {/* Branching Choices or Next Prompt */}
            <div className="mt-3 flex flex-wrap gap-2">
              {dialogue.choices.length > 0 ? (
                dialogue.choices.map((ch, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (isTyping) setShownLen(dialogue.text.length);
                      onChoose(ch);
                    }}
                    className="cta-ghost flex cursor-pointer items-center gap-2 rounded px-3.5 py-2 text-left text-xs font-medium transition-colors sm:text-sm"
                  >
                    <span className="font-ui font-bold text-[#f2a93b]">{idx + 1}.</span>
                    <span>{ch.label}</span>
                    {ch.tag && (
                      <span className="rounded bg-[#f2a93b]/18 px-1.5 py-0.5 font-ui text-[10px] font-bold tracking-wider text-[#ffd27d] uppercase">
                        {ch.tag}
                      </span>
                    )}
                  </button>
                ))
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (isTyping) setShownLen(dialogue.text.length);
                    else onAdvance();
                  }}
                  className="cta-amber cursor-pointer rounded px-4 py-1.5 font-ui text-sm font-bold tracking-wider uppercase"
                >
                  {isTyping ? 'Reveal' : dialogue.hasNext ? 'Continue [Space]' : 'Done'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
