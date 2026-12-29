import type { NpcDef } from '../game/types';

interface PortraitProps {
  furColor: number;
  jacketColor: number;
  accentColor: number;
  earStyle: NpcDef['earStyle'];
  accessory: NpcDef['accessory'];
  mood?: 'neutral' | 'angry' | 'smirk' | 'shock' | 'warm' | 'urgent';
  size?: number;
}

function toHex(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

export function PortraitSvg({
  furColor,
  jacketColor,
  accentColor,
  earStyle,
  accessory,
  mood = 'neutral',
  size = 76,
}: PortraitProps) {
  const fur = toHex(furColor);
  const jacket = toHex(jacketColor);
  const accent = toHex(accentColor);
  const earTop = earStyle === 'tall' ? 6 : earStyle === 'short' ? 20 : 12;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      aria-hidden="true"
      className="shrink-0 rounded-md border border-[#f2a93b]/40 bg-[#121824]"
    >
      <rect width="96" height="96" fill="#121824" />
      <circle cx="48" cy="40" r="36" fill={accent} opacity="0.16" />

      {/* Shoulders / Jacket */}
      <path d="M16 96 C18 70, 32 64, 48 64 C64 64, 78 70, 80 96 Z" fill={jacket} stroke="#0a0e16" strokeWidth="2.5" />
      <path d="M40 66 L48 82 L56 66" fill="#e6d4be" />
      <path d="M35 66 L42 74 L48 66 L54 74 L61 66" fill="none" stroke={accent} strokeWidth="2.5" />

      {/* Ears */}
      {earStyle === 'folded' ? (
        <>
          <polygon points="24,38 14,28 32,26" fill={fur} stroke="#0a0e16" strokeWidth="2" />
          <polygon points="72,38 82,28 64,26" fill={fur} stroke="#0a0e16" strokeWidth="2" />
        </>
      ) : (
        <>
          <polygon points={`22,40 20,${earTop} 40,28`} fill={fur} stroke="#0a0e16" strokeWidth="2" />
          <polygon points={`74,40 76,${earTop} 56,28`} fill={fur} stroke="#0a0e16" strokeWidth="2" />
          {earStyle === 'tufted' && (
            <>
              <polygon points={`20,${earTop} 11,4 23,12`} fill="#1c1514" />
              <polygon points={`76,${earTop} 85,4 73,12`} fill="#1c1514" />
            </>
          )}
        </>
      )}

      {/* Head */}
      <rect x="22" y="26" width="52" height="44" rx="14" fill={fur} stroke="#0a0e16" strokeWidth="2.5" />
      {/* Cheek puffs */}
      <ellipse cx="26" cy="54" rx="9" ry="7" fill={fur} />
      <ellipse cx="70" cy="54" rx="9" ry="7" fill={fur} />
      {/* Snout */}
      <ellipse cx="48" cy="56" rx="13" ry="9" fill="#e8d6c0" />
      <polygon points="44,52 52,52 48,57" fill="#2b1f1c" />

      {/* Mouth by mood */}
      {mood === 'smirk' && <path d="M41 61 Q50 64 56 58" fill="none" stroke="#2b1f1c" strokeWidth="2" strokeLinecap="round" />}
      {mood === 'warm' && <path d="M41 59 Q48 65 55 59" fill="none" stroke="#2b1f1c" strokeWidth="2" strokeLinecap="round" />}
      {mood === 'angry' && <path d="M41 62 Q48 58 55 62" fill="none" stroke="#2b1f1c" strokeWidth="2.2" strokeLinecap="round" />}
      {mood === 'shock' && <ellipse cx="48" cy="61" rx="4" ry="3.2" fill="#2b1f1c" />}
      {(mood === 'neutral' || mood === 'urgent') && <line x1="42" y1="60" x2="54" y2="60" stroke="#2b1f1c" strokeWidth="2" strokeLinecap="round" />}

      {/* Eyes */}
      {accessory === 'shades' ? (
        <g>
          <rect x="26" y="38" width="44" height="11" rx="3" fill="#0b0e14" stroke="#f2a93b" strokeWidth="1.2" />
          <line x1="30" y1="40" x2="38" y2="46" stroke="#6aa6e8" strokeWidth="1.6" opacity="0.7" />
        </g>
      ) : (
        <g>
          <ellipse cx="37" cy="43" rx="5.5" ry="4" fill="#f5e7c1" stroke="#0a0e16" strokeWidth="1.4" />
          <ellipse cx="59" cy="43" rx="5.5" ry="4" fill="#f5e7c1" stroke="#0a0e16" strokeWidth="1.4" />
          <circle cx="37" cy="43" r="2.2" fill="#101318" />
          <circle cx="59" cy="43" r="2.2" fill="#101318" />
          {mood === 'angry' && (
            <>
              <line x1="30" y1="36" x2="43" y2="40" stroke="#1a1210" strokeWidth="2.5" />
              <line x1="66" y1="36" x2="53" y2="40" stroke="#1a1210" strokeWidth="2.5" />
            </>
          )}
          {accessory === 'glasses' && (
            <>
              <circle cx="37" cy="43" r="7.5" fill="none" stroke={accent} strokeWidth="1.8" />
              <circle cx="59" cy="43" r="7.5" fill="none" stroke={accent} strokeWidth="1.8" />
              <line x1="44.5" y1="43" x2="51.5" y2="43" stroke={accent} strokeWidth="1.8" />
            </>
          )}
        </g>
      )}

      {/* Hat / Crown / Headphones / Bandana */}
      {accessory === 'hat' && (
        <g>
          <ellipse cx="48" cy="28" rx="30" ry="5" fill="#191d26" stroke="#0a0e16" strokeWidth="2" />
          <rect x="30" y="13" width="36" height="15" rx="4" fill="#1f2530" stroke="#0a0e16" strokeWidth="2" />
          <rect x="30" y="23" width="36" height="4" fill={accent} />
        </g>
      )}
      {accessory === 'crown' && (
        <polygon points="32,27 32,12 41,20 48,9 55,20 64,12 64,27" fill="#f2c94c" stroke="#5c3e08" strokeWidth="1.8" />
      )}
      {accessory === 'headphones' && (
        <g>
          <path d="M21 44 C21 16, 75 16, 75 44" fill="none" stroke={accent} strokeWidth="4.5" />
          <rect x="15" y="37" width="9" height="16" rx="4" fill={accent} />
          <rect x="72" y="37" width="9" height="16" rx="4" fill={accent} />
        </g>
      )}
      {accessory === 'bandana' && (
        <rect x="22" y="27" width="52" height="8" rx="3" fill={accent} opacity="0.92" />
      )}
      {accessory === 'badge' && (
        <polygon points="32,72 36,75 34,80 30,80 28,75" fill="#f2c94c" stroke="#5c3e08" strokeWidth="1" />
      )}
    </svg>
  );
}
