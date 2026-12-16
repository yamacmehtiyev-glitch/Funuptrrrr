import { useEffect, useMemo, useState } from 'react';
import { getCountdownParts, getNextNewYearMs } from '../lib/timeUtils';
import { FestiveCardOverlay } from './FestiveDecor';

interface NewYearCountdownProps {
  label: string;
}

export function NewYearCountdown({ label }: NewYearCountdownProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const targetMs = useMemo(() => getNextNewYearMs(nowMs), [nowMs]);
  const parts = useMemo(() => getCountdownParts(targetMs, nowMs), [targetMs, nowMs]);
  const targetYear = useMemo(() => new Date(targetMs).getFullYear(), [targetMs]);

  return (
    <div className="ny-festive-card rounded-2xl border border-amber-300/30 bg-[#071024]/92 px-4 py-3 pt-5 shadow-[0_12px_36px_rgba(0,0,0,0.4)] shrink-0">
      <FestiveCardOverlay variant="gold" compact />
      <p className="relative z-10 text-[11px] font-semibold text-amber-200/90 mb-1.5">
        {targetYear} · {label}
      </p>
      <div className="relative z-10 grid grid-cols-4 gap-3 text-center">
        <div>
          <div className="font-mono-num text-lg sm:text-xl font-bold text-white">
            {String(parts.days).padStart(2, '0')}
          </div>
          <div className="text-[10px] text-slate-400">Gün</div>
        </div>
        <div>
          <div className="font-mono-num text-lg sm:text-xl font-bold text-white">
            {String(parts.hours).padStart(2, '0')}
          </div>
          <div className="text-[10px] text-slate-400">Saat</div>
        </div>
        <div>
          <div className="font-mono-num text-lg sm:text-xl font-bold text-white">
            {String(parts.minutes).padStart(2, '0')}
          </div>
          <div className="text-[10px] text-slate-400">Dakika</div>
        </div>
        <div>
          <div className="font-mono-num text-lg sm:text-xl font-bold text-teal-300">
            {String(parts.seconds).padStart(2, '0')}
          </div>
          <div className="text-[10px] text-slate-400">Saniye</div>
        </div>
      </div>
    </div>
  );
}
