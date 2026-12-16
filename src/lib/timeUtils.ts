export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
}

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function getCountdownParts(targetMs: number, nowMs: number): CountdownParts {
  const diff = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, totalMs: diff };
}

export function formatCountdownCompact(targetMs: number, nowMs: number): string {
  const { days, hours, minutes, seconds } = getCountdownParts(targetMs, nowMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}g ${pad(hours)}s ${pad(minutes)}d ${pad(seconds)}sn`;
  }
  return `${pad(hours)}s ${pad(minutes)}d ${pad(seconds)}sn`;
}

export function getNextNewYearMs(nowMs: number): number {
  const now = new Date(nowMs);
  const nextYear = now.getFullYear() + 1;
  return new Date(nextYear, 0, 1, 0, 0, 0, 0).getTime();
}
