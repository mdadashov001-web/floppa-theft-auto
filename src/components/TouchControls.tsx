import { useRef, useState } from 'react';

interface TouchControlsProps {
  inVehicle: boolean;
  onMove: (x: number, y: number) => void;
  onInteract: () => void;
  onStrike: () => void;
  onJump: () => void;
  onSprintChange: (active: boolean) => void;
  onBrakeChange: (active: boolean) => void;
}

export function TouchControls({
  inVehicle,
  onMove,
  onInteract,
  onStrike,
  onJump,
  onSprintChange,
  onBrakeChange,
}: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointer = useRef<number | null>(null);

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  const resetStick = () => {
    activePointer.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 pb-6">
      {/* Virtual Analog Thumbstick */}
      <div
        ref={padRef}
        className="pointer-events-auto flex h-28 w-28 items-center justify-center rounded-full border-2 border-[#f2a93b]/50 bg-[#0b1019]/65 shadow-lg touch-none"
        aria-label="Movement Joystick"
        onPointerDown={(e) => {
          activePointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointer.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
      >
        <div
          className="h-12 w-12 rounded-full border-2 border-[#ffd27d] bg-[#f2a93b]/75"
          style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
        />
      </div>

      {/* Action Buttons Cluster */}
      <div className="pointer-events-auto grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onInteract}
          aria-label={inVehicle ? 'Exit vehicle' : 'Talk or Enter vehicle'}
          className="flex h-12 w-16 cursor-pointer items-center justify-center rounded-md border border-[#ffd27d] bg-[#f2a93b]/90 font-ui text-xs font-bold tracking-wider text-[#10141c] uppercase active:scale-95"
        >
          {inVehicle ? 'EXIT' : 'USE'}
        </button>

        {inVehicle ? (
          <button
            type="button"
            onPointerDown={() => onBrakeChange(true)}
            onPointerUp={() => onBrakeChange(false)}
            onPointerCancel={() => onBrakeChange(false)}
            onPointerLeave={() => onBrakeChange(false)}
            aria-label="Handbrake Drift"
            className="flex h-12 w-16 cursor-pointer items-center justify-center rounded-md border border-[#ff6b6b] bg-[#36161d]/90 font-ui text-xs font-bold tracking-wider text-[#ffd9d9] uppercase active:scale-95"
          >
            DRIFT
          </button>
        ) : (
          <button
            type="button"
            onClick={onStrike}
            aria-label="Strike"
            className="flex h-12 w-16 cursor-pointer items-center justify-center rounded-md border border-[#ff70b8] bg-[#3b1730]/90 font-ui text-xs font-bold tracking-wider text-[#ffe3f1] uppercase active:scale-95"
          >
            HIT
          </button>
        )}

        <button
          type="button"
          onClick={onJump}
          aria-label={inVehicle ? 'Horn' : 'Jump'}
          className="flex h-12 w-16 cursor-pointer items-center justify-center rounded-md border border-[#f4ede1]/45 bg-[#121a28]/88 font-ui text-xs font-bold tracking-wider text-[#f4ede1] uppercase active:scale-95"
        >
          {inVehicle ? 'HORN' : 'JUMP'}
        </button>

        <button
          type="button"
          onPointerDown={() => onSprintChange(true)}
          onPointerUp={() => onSprintChange(false)}
          onPointerCancel={() => onSprintChange(false)}
          onPointerLeave={() => onSprintChange(false)}
          aria-label="Sprint"
          className="flex h-12 w-16 cursor-pointer items-center justify-center rounded-md border border-[#6ea6db]/60 bg-[#122033]/88 font-ui text-xs font-bold tracking-wider text-[#d4ecff] uppercase active:scale-95"
        >
          RUN
        </button>
      </div>
    </div>
  );
}
