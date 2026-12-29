import type { MinimapBlip } from '../game/types';
import { BUILDINGS, ROADS } from '../game/worldLayout';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: MinimapBlip[];
  size?: number;
}

export function Minimap({ playerX, playerZ, playerYaw, blips, size = 148 }: MinimapProps) {
  const halfWorld = 64; // visible radar radius in meters
  const cx = size / 2;
  const cy = size / 2;
  const scale = size / (halfWorld * 2);

  const toMap = (wx: number, wz: number) => ({
    x: cx + (wx - playerX) * scale,
    y: cy + (wz - playerZ) * scale,
  });

  const deg = (playerYaw * 180) / Math.PI;

  return (
    <div
      className="relative overflow-hidden rounded-full border-2 border-[#f2a93b]/70 bg-[#0d1421] shadow-[0_8px_24px_rgba(0,0,0,0.55)]"
      style={{ width: size, height: size }}
      aria-label="City Radar Minimap"
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <clipPath id="radar-clip">
            <circle cx={cx} cy={cy} r={cx - 2} />
          </clipPath>
        </defs>
        <g clipPath="url(#radar-clip)">
          <rect width={size} height={size} fill="#101a2a" />

          {/* Harbor coast band north */}
          <rect
            x={0}
            y={0}
            width={size}
            height={Math.max(0, cy + (-62 - playerZ) * scale)}
            fill="#143a4f"
          />

          {/* Roads */}
          {ROADS.map((r, i) => {
            const p = toMap(r.x - r.w * 0.5, r.z - r.d * 0.5);
            return (
              <rect
                key={i}
                x={p.x}
                y={p.y}
                width={r.w * scale}
                height={r.d * scale}
                fill="#293446"
              />
            );
          })}

          {/* Buildings */}
          {BUILDINGS.map((b) => {
            const p = toMap(b.x - b.w * 0.5, b.z - b.d * 0.5);
            return (
              <rect
                key={b.id}
                x={p.x}
                y={p.y}
                width={Math.max(2, b.w * scale)}
                height={Math.max(2, b.d * scale)}
                fill="#192334"
                stroke="#41526e"
                strokeWidth="0.6"
              />
            );
          })}

          {/* World Blips */}
          {blips.map((bl, i) => {
            const p = toMap(bl.x, bl.z);
            const dx = p.x - cx;
            const dy = p.y - cy;
            const dist = Math.hypot(dx, dy);
            const maxR = cx - 8;
            let bx = p.x;
            let by = p.y;
            if (bl.kind === 'mission' && dist > maxR) {
              bx = cx + (dx / dist) * maxR;
              by = cy + (dy / dist) * maxR;
            } else if (dist > maxR) {
              return null;
            }

            if (bl.kind === 'mission') {
              return (
                <g key={`m-${i}`} transform={`translate(${bx},${by})`}>
                  <circle r="5.5" fill="#f2a93b" stroke="#10141c" strokeWidth="1.5" />
                  <circle r="2.2" fill="#fff4d6" />
                </g>
              );
            }
            if (bl.kind === 'enemy') {
              return <circle key={`e-${i}`} cx={bx} cy={by} r="3.2" fill="#ff4769" stroke="#0d1421" strokeWidth="1" />;
            }
            if (bl.kind === 'vehicle') {
              return <rect key={`v-${i}`} x={bx - 2} y={by - 1.5} width="4" height="3" fill="#6ea6db" opacity="0.85" />;
            }
            if (bl.kind === 'collectible') {
              return <circle key={`c-${i}`} cx={bx} cy={by} r="2.1" fill="#ffd27d" opacity="0.9" />;
            }
            return <circle key={`n-${i}`} cx={bx} cy={by} r="2.3" fill="#9bc2b8" opacity="0.72" />;
          })}

          {/* Subtle crosshair rings */}
          <circle cx={cx} cy={cy} r={size * 0.28} fill="none" stroke="rgba(242,169,59,0.16)" strokeWidth="0.8" />

          {/* Player heading chevron */}
          <g transform={`translate(${cx},${cy}) rotate(${180 - deg})`}>
            <polygon points="0,-6.5 4.8,5.5 0,2.8 -4.8,5.5" fill="#f4ede1" stroke="#0a0f18" strokeWidth="1.4" />
          </g>
        </g>
      </svg>
      <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 font-ui text-[10px] font-bold tracking-widest text-[#f2a93b]">
        N
      </div>
    </div>
  );
}
