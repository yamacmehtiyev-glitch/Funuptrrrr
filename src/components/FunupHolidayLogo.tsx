import { useRef } from 'react';

interface FunupHolidayLogoProps {
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  onSecretAdminTrigger?: () => void;
}

export function FunupHolidayLogo({
  size = 'md',
  onClick,
  onSecretAdminTrigger,
}: FunupHolidayLogoProps) {
  const tapTimesRef = useRef<number[]>([]);

  const dimensions =
    size === 'sm'
      ? 'w-10 h-10 rounded-xl'
      : size === 'lg'
        ? 'w-16 h-16 rounded-2xl'
        : 'w-12 h-12 rounded-2xl';

  // Positioned cleanly ABOVE the top-left crown edge so it never drops onto FUN UP! letters
  const hatPosition =
    size === 'sm'
      ? '-top-6 -left-2.5 w-11 h-8'
      : size === 'lg'
        ? '-top-9 -left-3.5 w-16 h-12'
        : '-top-7 -left-3 w-13 h-10';

  const handleClick = () => {
    if (onSecretAdminTrigger) {
      const now = Date.now();
      const recent = tapTimesRef.current.filter((t) => now - t < 2400);
      recent.push(now);
      tapTimesRef.current = recent;
      if (recent.length >= 5) {
        tapTimesRef.current = [];
        onSecretAdminTrigger();
        return;
      }
    }
    onClick?.();
  };

  return (
    <div
      onClick={handleClick}
      className={`relative inline-flex items-center select-none shrink-0 ${
        size === 'sm' ? 'mt-2' : size === 'lg' ? 'mt-4' : 'mt-2.5'
      } ${onClick || onSecretAdminTrigger ? 'cursor-pointer' : ''}`}
    >
      <div
        className={`relative ${dimensions} shadow-[0_10px_28px_rgba(0,229,190,0.26)] ring-1 ring-white/25 transition-transform duration-200 hover:scale-105 active:scale-95`}
      >
        <img
          src="/assets/aistudio/funup_logo_6533d069.png"
          alt="FUNUP Türkiye Logo"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover rounded-[inherit]"
        />

        {/* Photorealistically Shaded Velvet & Plush-Fur Santa Hat perched cleanly above the icon */}
        <svg
          viewBox="0 0 140 100"
          aria-hidden="true"
          className={`santa-hat-sway absolute ${hatPosition} pointer-events-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.72)]`}
        >
          <defs>
            <linearGradient id="velvetBase" x1="18%" y1="8%" x2="82%" y2="88%">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="36%" stopColor="#b91c1c" />
              <stop offset="72%" stopColor="#7f1d1d" />
              <stop offset="100%" stopColor="#450a0a" />
            </linearGradient>
            <radialGradient id="velvetSheen" cx="38%" cy="28%" r="52%">
              <stop offset="0%" stopColor="rgba(254, 202, 202, 0.55)" />
              <stop offset="55%" stopColor="rgba(239, 68, 68, 0.18)" />
              <stop offset="100%" stopColor="rgba(127, 29, 29, 0)" />
            </radialGradient>
            <linearGradient id="velvetFold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6b0f1a" />
              <stop offset="100%" stopColor="#3b0712" />
            </linearGradient>
            <linearGradient id="furPlush" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="52%" stopColor="#f1f5f9" />
              <stop offset="85%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <radialGradient id="pomPlush" cx="36%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="58%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#94a3b8" />
            </radialGradient>
            <linearGradient id="goldStitch" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(253, 224, 71, 0)" />
              <stop offset="50%" stopColor="rgba(253, 224, 71, 0.65)" />
              <stop offset="100%" stopColor="rgba(253, 224, 71, 0)" />
            </linearGradient>
          </defs>

          {/* Soft contact shadow cast onto top rim only */}
          <ellipse cx="58" cy="88" rx="42" ry="6" fill="rgba(2, 6, 23, 0.45)" />

          {/* Main Draped Velvet Crown */}
          <path
            d="M22 72 C24 34, 52 8, 92 22 C108 28, 120 40, 122 52 C110 46, 98 44, 88 47 C91 54, 93 63, 94 72 Z"
            fill="url(#velvetBase)"
          />
          {/* Natural fabric specular sheen */}
          <path
            d="M29 66 C34 34, 57 16, 91 25 C77 28, 56 36, 44 66 Z"
            fill="url(#velvetSheen)"
          />
          {/* Deep tailored fabric crease & fold */}
          <path
            d="M66 44 C78 39, 92 40, 102 48 C93 52, 82 54, 73 51 Z"
            fill="url(#velvetFold)"
          />
          <path
            d="M90 36 C105 33, 118 40, 123 52 C115 54, 106 52, 98 47 Z"
            fill="#991b1b"
          />

          {/* Subtle champagne gold seam trim above fur cuff */}
          <path
            d="M22 70 Q58 65 94 70"
            stroke="url(#goldStitch)"
            strokeWidth="1.6"
            fill="none"
          />

          {/* Organic multi-tufted Pom-Pom */}
          <g>
            <circle cx="122" cy="54" r="12" fill="url(#pomPlush)" />
            <circle cx="116" cy="48" r="6.5" fill="#ffffff" opacity="0.72" />
            <circle cx="127" cy="50" r="5.5" fill="#f8fafc" opacity="0.6" />
            <circle cx="123" cy="60" r="6" fill="#cbd5e1" opacity="0.5" />
          </g>

          {/* Layered Realistic Faux-Fur Brim Cuff */}
          <path
            d="M14 75 C13 68, 22 64, 30 66 C38 62, 48 62, 56 65 C65 62, 76 63, 84 66 C92 64, 101 67, 101 75 C101 82, 93 86, 83 85 C74 87, 62 86, 54 85 C43 87, 31 86, 22 84 C16 83, 14 79, 14 75 Z"
            fill="url(#furPlush)"
          />
          {/* Soft fur highlight clusters */}
          <ellipse cx="32" cy="72" rx="11" ry="4.5" fill="rgba(255,255,255,0.72)" />
          <ellipse cx="58" cy="70" rx="14" ry="4.5" fill="rgba(255,255,255,0.68)" />
          <ellipse cx="83" cy="72" rx="11" ry="4" fill="rgba(255,255,255,0.58)" />
          {/* Underside depth crease */}
          <path
            d="M19 81 Q57 86 95 81"
            stroke="rgba(100, 116, 139, 0.35)"
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}
