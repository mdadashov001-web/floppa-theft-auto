import { MISSIONS } from '../game/storyData';
import { formatPlaytime } from '../game/state';
import type { HudSnapshot } from '../game/types';

interface PauseModalProps {
  snap: HudSnapshot;
  onResume: () => void;
  onSave: () => void;
  onOpenQuests: () => void;
  onCycleTime: () => void;
  onCycleWeather: () => void;
  onToggleMobileControls: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  snap,
  onResume,
  onSave,
  onOpenQuests,
  onCycleTime,
  onCycleWeather,
  onToggleMobileControls,
  onRestart,
  onTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/62 p-4">
      <div className="game-panel w-full max-w-md rounded-md p-6" role="dialog" aria-label="Game Paused">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-3xl tracking-wide text-[#f4ede1]">PAUSED</h2>
          <span className="font-ui text-xs font-bold tracking-widest text-[#f2a93b] uppercase tabular-nums">
            {formatPlaytime(snap.playtimeSec)}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-white/10 bg-black/25 p-2">
            <div className="font-display text-xl text-[#ffd27d] tabular-nums">
              {snap.completedCount}/{snap.totalMissions}
            </div>
            <div className="font-ui text-[10px] tracking-widest text-[#f4ede1]/70 uppercase">Missions</div>
          </div>
          <div className="rounded border border-white/10 bg-black/25 p-2">
            <div className="font-display text-xl text-[#f4ede1] tabular-nums">{snap.karma}</div>
            <div className="font-ui text-[10px] tracking-widest text-[#f4ede1]/70 uppercase">Karma</div>
          </div>
          <div className="rounded border border-white/10 bg-black/25 p-2">
            <div className="font-display text-xl text-[#f4ede1] tabular-nums">
              {snap.collectiblesFound}/{snap.totalCollectibles}
            </div>
            <div className="font-ui text-[10px] tracking-widest text-[#f4ede1]/70 uppercase">Relics</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="cta-amber cursor-pointer rounded py-2.5 font-ui text-base font-bold tracking-wider uppercase"
          >
            Resume
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onOpenQuests} className="cta-ghost cursor-pointer rounded py-2 font-ui text-sm font-semibold uppercase">
              Chapters / Log
            </button>
            <button type="button" onClick={onSave} className="cta-ghost cursor-pointer rounded py-2 font-ui text-sm font-semibold uppercase">
              Save Game
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={onCycleTime} className="cta-ghost cursor-pointer rounded py-2 font-ui text-xs font-semibold uppercase">
              Time: {snap.timeOfDay}
            </button>
            <button type="button" onClick={onCycleWeather} className="cta-ghost cursor-pointer rounded py-2 font-ui text-xs font-semibold uppercase">
              Sky: {snap.weather}
            </button>
            <button type="button" onClick={onToggleMobileControls} className="cta-ghost cursor-pointer rounded py-2 font-ui text-xs font-semibold uppercase">
              Touch: {snap.mobileControls ? 'On' : 'Off'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onClick={onRestart} className="cta-ghost cursor-pointer rounded py-2 font-ui text-sm font-semibold uppercase">
              Restart
            </button>
            <button type="button" onClick={onTitle} className="cta-ghost cursor-pointer rounded py-2 font-ui text-sm font-semibold uppercase">
              Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ChaptersModalProps {
  currentIndex: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}

export function ChaptersModal({ currentIndex, onSelect, onClose }: ChaptersModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        className="game-panel flex max-h-[82vh] w-full max-w-2xl flex-col rounded-md p-5"
        role="dialog"
        aria-label="Story Chapters and Missions"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-2xl tracking-wide text-[#f4ede1]">CARACAL CITY ARCHIVE</h2>
            <p className="font-ui text-xs font-semibold tracking-widest text-[#f2a93b] uppercase">
              5 Acts · 22 Story Missions · 18 Characters
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cta-ghost cursor-pointer rounded px-3 py-1 font-ui text-xs font-bold uppercase"
          >
            Close
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-2 overflow-y-auto pr-1">
          {MISSIONS.map((m, idx) => {
            const isCurrent = idx === currentIndex;
            const isDone = idx < currentIndex;
            return (
              <div
                key={m.id}
                className={`flex items-center justify-between gap-3 rounded border p-3 ${
                  isCurrent
                    ? 'border-[#f2a93b] bg-[#f2a93b]/12'
                    : isDone
                      ? 'border-white/15 bg-white/5'
                      : 'border-white/10 bg-black/25'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-ui text-[10px] font-bold tracking-widest text-[#f2a93b] uppercase">
                    {m.actTitle} · #{m.order} {isDone ? '· Cleared' : isCurrent ? '· Active' : ''}
                  </div>
                  <div className="font-ui text-base font-bold text-[#f4ede1]">{m.title}</div>
                  <p className="truncate text-xs text-[#f4ede1]/70">{m.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelect(idx)}
                  className="cta-ghost shrink-0 cursor-pointer rounded px-3 py-1.5 font-ui text-xs font-bold uppercase"
                >
                  Jump
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  snap: HudSnapshot;
  onRetry: () => void;
  onTitle: () => void;
}

export function GameOverModal({ snap, onRetry, onTitle }: GameOverModalProps) {
  const isWin = snap.outcome === 'victory';
  const heading = isWin ? 'CARACAL CITY IS YOURS' : snap.outcome === 'busted' ? 'BUSTED' : 'WASTED';
  const accent = isWin ? 'text-[#ffd27d]' : 'text-[#ff6b7c]';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4">
      <div className="game-panel w-full max-w-md rounded-md p-6 text-center" role="dialog" aria-label={heading}>
        <h2 className={`font-display text-4xl tracking-wider ${accent}`}>{heading}</h2>
        <p className="mt-1 font-ui text-sm tracking-widest text-[#f4ede1]/75 uppercase">
          {isWin ? 'All 5 Acts Complete' : `Reached ${snap.activeMissionTitle}`}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <div className="rounded border border-white/10 bg-black/30 p-3">
            <div className="font-display text-2xl text-[#ffd27d] tabular-nums">${snap.cash}</div>
            <div className="font-ui text-[10px] tracking-widest text-[#f4ede1]/70 uppercase">Cash</div>
          </div>
          <div className="rounded border border-white/10 bg-black/30 p-3">
            <div className="font-display text-2xl text-[#f4ede1] tabular-nums">
              {snap.completedCount}/{snap.totalMissions}
            </div>
            <div className="font-ui text-[10px] tracking-widest text-[#f4ede1]/70 uppercase">Missions</div>
          </div>
          <div className="rounded border border-white/10 bg-black/30 p-3">
            <div className="font-display text-2xl text-[#f4ede1] tabular-nums">{snap.bestCash}</div>
            <div className="font-ui text-[10px] tracking-widest text-[#f4ede1]/70 uppercase">Best $</div>
          </div>
        </div>

        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="cta-amber cursor-pointer rounded px-6 py-2.5 font-ui text-base font-bold tracking-wider uppercase"
          >
            {isWin ? 'Play Again' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="cta-ghost cursor-pointer rounded px-5 py-2.5 font-ui text-base font-semibold tracking-wider uppercase"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
}
