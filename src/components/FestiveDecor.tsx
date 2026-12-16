import { useId } from 'react';

interface FestiveCardOverlayProps {
  variant?: 'gold' | 'teal' | 'crimson' | 'emerald';
  compact?: boolean;
}

const LEAF_ACCENT: Record<
  NonNullable<FestiveCardOverlayProps['variant']>,
  { berry: string; star: string }
> = {
  gold: { berry: '#ef4444', star: '#fde68a' },
  teal: { berry: '#f43f5e', star: '#99f6e4' },
  crimson: { berry: '#fbbf24', star: '#fecdd3' },
  emerald: { berry: '#ef4444', star: '#a7f3d0' },
};

/**
 * Lightweight GPU-friendly New Year decorative overlay:
 * - Soft realistic snowdrifts along the top rim
 * - Pine needles, holly leaves & winter berries on top-left and top-right corners
 * - Always pointer-events-none and zero expensive SVG drop-shadow filters
 */
export function FestiveCardOverlay({
  variant = 'gold',
  compact = false,
}: FestiveCardOverlayProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `snowCap-${variant}-${uid}`;
  const palette = LEAF_ACCENT[variant];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden rounded-[inherit] z-20"
    >
      {/* Top Edge Snow Cap Rim */}
      <svg
        viewBox="0 0 400 22"
        preserveAspectRatio="none"
        className={`absolute inset-x-0 top-0 w-full ${compact ? 'h-3.5' : 'h-4 sm:h-5'}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
            <stop offset="65%" stopColor="#e0f2fe" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        <path
          d="M0,0 L400,0 L400,6 C375,14 352,5 322,11 C292,16 266,7 236,12 C202,17 174,6 142,12 C110,17 78,6 46,11 C24,15 10,8 0,6 Z"
          fill={`url(#${gradId})`}
        />
      </svg>

      {/* Top-Left Pine & Holly Leaf Corner Sprig */}
      <svg
        viewBox="0 0 72 48"
        className={`absolute top-0 left-0 ${
          compact ? 'w-11 h-7' : 'w-14 h-9 sm:w-16 sm:h-10'
        }`}
      >
        <path
          d="M2,4 C14,2 25,8 30,18 C19,20 8,14 2,4 Z"
          fill="#065f46"
          stroke="#34d399"
          strokeWidth="0.8"
          strokeOpacity="0.55"
        />
        <path
          d="M4,10 C18,12 24,22 21,34 C11,29 5,20 4,10 Z"
          fill="#047857"
          stroke="#6ee7b7"
          strokeWidth="0.7"
          strokeOpacity="0.45"
        />
        <path
          d="M12,2 C26,1 38,5 44,12 C32,14 20,10 12,2 Z"
          fill="#10b981"
          fillOpacity="0.78"
        />
        <path
          d="M6,4 C16,3 24,6 28,11"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="2"
          strokeLinecap="round"
          strokeOpacity="0.78"
        />
        <circle cx="14" cy="11" r="3" fill={palette.berry} />
        <circle cx="19" cy="15" r="2.4" fill={palette.berry} />
        <circle cx="10" cy="16" r="2.1" fill={palette.berry} />
        <circle cx="13.2" cy="10" r="0.8" fill="#ffffff" fillOpacity="0.85" />
        <circle cx="34" cy="8" r="1.4" fill={palette.star} fillOpacity="0.9" />
      </svg>

      {/* Top-Right Mirrored Pine & Holly Leaf Corner Sprig */}
      <svg
        viewBox="0 0 72 48"
        className={`absolute top-0 right-0 -scale-x-100 ${
          compact ? 'w-11 h-7' : 'w-14 h-9 sm:w-16 sm:h-10'
        }`}
      >
        <path
          d="M2,4 C14,2 25,8 30,18 C19,20 8,14 2,4 Z"
          fill="#065f46"
          stroke="#34d399"
          strokeWidth="0.8"
          strokeOpacity="0.55"
        />
        <path
          d="M4,10 C18,12 24,22 21,34 C11,29 5,20 4,10 Z"
          fill="#047857"
          stroke="#6ee7b7"
          strokeWidth="0.7"
          strokeOpacity="0.45"
        />
        <path
          d="M12,2 C26,1 38,5 44,12 C32,14 20,10 12,2 Z"
          fill="#10b981"
          fillOpacity="0.78"
        />
        <path
          d="M6,4 C16,3 24,6 28,11"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="2"
          strokeLinecap="round"
          strokeOpacity="0.78"
        />
        <circle cx="14" cy="11" r="3" fill={palette.berry} />
        <circle cx="19" cy="15" r="2.4" fill={palette.berry} />
        <circle cx="10" cy="16" r="2.1" fill={palette.berry} />
        <circle cx="13.2" cy="10" r="0.8" fill="#ffffff" fillOpacity="0.85" />
        <circle cx="34" cy="8" r="1.4" fill={palette.star} fillOpacity="0.9" />
      </svg>
    </div>
  );
}
