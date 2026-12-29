import type { HudSnapshot } from '../game/types';
import { Minimap } from './Minimap';

interface HudOverlayProps {
  snap: HudSnapshot;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenQuests: () => void;
}

export function HudOverlay({ snap, onToggleMute, onPause, onOpenQuests }: HudOverlayProps) {
  const hpPct = Math.max(0, Math.min(100, (snap.health / snap.maxHealth) * 100));
  const armorPct = Math.max(0, Math.min(100, (snap.armor / snap.maxArmor) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Peripheral critical-damage vignette */}
      {(snap.hitFlash || snap.health <= 25) && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            boxShadow: snap.hitFlash
              ? 'inset 0 0 110px rgba(255,40,60,0.58)'
              : 'inset 0 0 90px rgba(220,30,50,0.32)',
          }}
        />
      )}

      {/* TOP ROW: Minimap + Objective (left) | Cash, Wanted & Utility Controls (right) */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="hidden sm:block">
            <Minimap
              playerX={snap.playerX}
              playerZ={snap.playerZ}
              playerYaw={snap.playerYaw}
              blips={snap.blips}
              size={134}
            />
          </div>
          <div className="sm:hidden">
            <Minimap
              playerX={snap.playerX}
              playerZ={snap.playerZ}
              playerYaw={snap.playerYaw}
              blips={snap.blips}
              size={92}
            />
          </div>

          <div className="game-panel-subtle flex flex-col gap-0.5 rounded px-3 py-2">
            <span className="font-ui text-[11px] font-bold tracking-[0.22em] text-[#f2a93b] uppercase">
              {snap.districtName}
            </span>
            <p className="max-w-[230px] font-ui text-sm leading-tight font-bold text-[#f4ede1] sm:max-w-xs sm:text-base">
              {snap.activeMissionObjective}
            </p>
            <div className="flex items-center gap-2 font-ui text-[11px] font-semibold tracking-wider text-[#f4ede1]/78 uppercase tabular-nums">
              <span>{snap.missionDistanceM}m</span>
              <span className="text-[#f2a93b]">·</span>
              <span>
                {snap.missionIndex + 1 <= snap.totalMissions
                  ? `Mission ${snap.missionIndex + 1}/${snap.totalMissions}`
                  : 'Complete'}
              </span>
              {snap.enemiesRemaining > 0 && (
                <>
                  <span className="text-[#ff4769]">·</span>
                  <span className="text-[#ff708c]">{snap.enemiesRemaining} Hostiles</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Top-Right Compact Stats & Utility Buttons */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            {/* Mute button */}
            <button
              type="button"
              tabIndex={-1}
              aria-label={snap.muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="game-panel-subtle pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded text-[#f4ede1] hover:border-[#f2a93b]"
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                {snap.muted ? (
                  <path d="M22 9l-6 6M16 9l6 6" stroke="#ff6b6b" />
                ) : (
                  <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
                )}
              </svg>
            </button>

            {/* Quest Log / Chapters */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Open quest log and chapters"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenQuests();
              }}
              className="game-panel-subtle pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded text-[#f4ede1] hover:border-[#f2a93b]"
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6h16M4 12h16M4 18h10" />
              </svg>
            </button>

            {/* Pause */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="game-panel-subtle pointer-events-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded text-[#f4ede1] hover:border-[#f2a93b]"
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>

          {/* Cash & Wanted Stars */}
          <div className="flex flex-col items-end pr-0.5">
            <span className="hud-text-stroke font-display text-2xl leading-none tracking-wide text-[#ffd27d] tabular-nums sm:text-3xl">
              ${snap.cash.toLocaleString()}
            </span>
            <div className="mt-1 flex items-center gap-1" aria-label={`Wanted level ${snap.wanted} of 5`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <svg
                  key={i}
                  viewBox="0 0 24 24"
                  className="h-4 w-4 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]"
                  fill={i < snap.wanted ? '#f2a93b' : 'rgba(244,237,225,0.22)'}
                  stroke="#0b1019"
                  strokeWidth="1.5"
                >
                  <polygon points="12 2 15 9 22 9.5 16.5 14 18.2 21 12 17.3 5.8 21 7.5 14 2 9.5 9 9" />
                </svg>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* CENTER-TOP Toast Notification */}
      {snap.toastText && (
        <div className="pointer-events-none fixed top-5 left-1/2 -translate-x-1/2 px-4">
          <div className="game-panel rounded px-4 py-1.5 font-ui text-sm font-bold tracking-wider text-[#ffd27d] uppercase">
            {snap.toastText}
          </div>
        </div>
      )}

      {/* BOTTOM ROW: Vitality bars (bottom-left) + Contextual prompt & Speedometer (bottom-right) */}
      {!snap.dialogue && (
        <div className={`flex items-end justify-between gap-4 ${snap.mobileControls ? 'mb-36' : ''}`}>
          {/* Health / Armor */}
          <div className="flex w-44 flex-col gap-1.5 sm:w-52">
            <div className="flex items-center justify-between font-ui text-[11px] font-bold tracking-widest uppercase">
              <span className="hud-text-stroke text-[#ff8787]">HP</span>
              <span className="hud-text-stroke text-[#f4ede1] tabular-nums">{snap.health}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-sm border border-black/70 bg-[#141a24]">
              <div
                className="h-full bg-[#e0485a] transition-[width] duration-150"
                style={{ width: `${hpPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between font-ui text-[11px] font-bold tracking-widest uppercase">
              <span className="hud-text-stroke text-[#79b8ff]">ARMOR</span>
              <span className="hud-text-stroke text-[#f4ede1] tabular-nums">{snap.armor}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-sm border border-black/70 bg-[#141a24]">
              <div
                className="h-full bg-[#5299e6] transition-[width] duration-150"
                style={{ width: `${armorPct}%` }}
              />
            </div>
          </div>

          {/* Center-bottom contextual interact prompt */}
          {snap.promptText && (
            <div className="hidden sm:block">
              <div className="game-panel rounded px-4 py-1.5 font-ui text-sm font-bold tracking-wider text-[#f4ede1] uppercase">
                {snap.promptText}
              </div>
            </div>
          )}

          {/* Vehicle Speedometer or Respect readout */}
          <div className="flex flex-col items-end">
            {snap.inVehicle ? (
              <>
                <span className="hud-text-stroke font-display text-3xl leading-none text-[#f4ede1] tabular-nums sm:text-4xl">
                  {snap.speedKmh}
                </span>
                <span className="hud-text-stroke font-ui text-xs font-bold tracking-widest text-[#f2a93b] uppercase">
                  KM/H · {snap.vehicleName}
                </span>
              </>
            ) : (
              <>
                <span className="hud-text-stroke font-display text-2xl leading-none text-[#f4ede1] tabular-nums">
                  {snap.respect}
                </span>
                <span className="hud-text-stroke font-ui text-[11px] font-bold tracking-widest text-[#f2a93b] uppercase">
                  Respect
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
