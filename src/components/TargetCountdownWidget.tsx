import React, { useEffect, useState } from 'react';
import { getElapsedDayFromAnchor } from '../lib/deadlines';
import { getKolkataDateKey } from '../lib/sectionStreaks';

const TARGET_TIMESTAMP_MS = Date.parse('2027-03-28T00:00:00+05:30');
const TOTAL_COUNTDOWN_DAYS = 86;

interface CountdownSnapshot {
  distance: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  todayKey: string;
}

function readCountdownSnapshot(): CountdownSnapshot {
  const now = Date.now();
  const distance = TARGET_TIMESTAMP_MS - now;
  const todayKey = getKolkataDateKey(new Date(now));

  if (distance <= 0) {
    return { distance: 0, days: 0, hours: 0, minutes: 0, seconds: 0, todayKey };
  }

  const totalSeconds = Math.floor(distance / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { distance, days, hours, minutes, seconds, todayKey };
}

function DialBadge({
  value,
  label,
  progress,
}: {
  value: string;
  label: string;
  progress: number;
}) {
  const size = 92;
  const strokeWidth = 3;
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, progress));
  const strokeDashoffset = circumference * (1 - clamped);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex h-20 w-20 sm:h-[92px] sm:w-[92px] items-center justify-center rounded-full bg-zinc-950/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <svg
          className="absolute inset-0 h-full w-full -rotate-90"
          viewBox={`0 0 ${size} ${size}`}
          aria-hidden="true"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={clamped > 0.2 ? '#f59e0b' : '#d97706'}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>
        <span className="relative font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums leading-none">
          {value}
        </span>
      </div>
      <span className="text-[10px] font-medium uppercase tracking-widest text-zinc-300">
        {label}
      </span>
    </div>
  );
}

export function TargetCountdownWidget() {
  const [snap, setSnap] = useState<CountdownSnapshot>(() => readCountdownSnapshot());

  useEffect(() => {
    const id = window.setInterval(() => {
      setSnap(readCountdownSnapshot());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const dayNumber = getElapsedDayFromAnchor(snap.todayKey, 90);
  const reached = snap.distance <= 0;

  const daysText = reached ? '00' : String(snap.days);
  const hoursText = reached ? '00' : String(snap.hours).padStart(2, '0');
  const minutesText = reached ? '00' : String(snap.minutes).padStart(2, '0');
  const secondsText = reached ? '00' : String(snap.seconds).padStart(2, '0');

  return (
    <section
      aria-label="March 28, 2027 target countdown"
      className="relative overflow-hidden rounded-xl border border-white/10 bg-zinc-900/55 px-5 py-5 sm:px-7 sm:py-6 backdrop-blur-md"
    >
      {/* Soft ambient gradient backdrop (teal, slate, warm amber) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_18%,rgba(20,184,166,0.14),transparent_52%),radial-gradient(ellipse_at_88%_82%,rgba(245,158,11,0.14),transparent_52%),radial-gradient(ellipse_at_50%_50%,rgba(51,65,85,0.28),transparent_70%)]"
      />

      <div className="relative flex flex-col items-center text-center gap-4">
        <div className="space-y-1">
          <h2 className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-white/95">
            DATAFORGE · MARCH 28, 2027 TARGET
          </h2>
          <p className="text-[11px] text-zinc-300/90 tabular-nums">
            90-Day Interview Prep · Day {dayNumber} of 90
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
          <DialBadge
            value={daysText}
            label="DAYS"
            progress={reached ? 0 : snap.days / TOTAL_COUNTDOWN_DAYS}
          />
          <DialBadge
            value={hoursText}
            label="HOURS"
            progress={reached ? 0 : snap.hours / 24}
          />
          <DialBadge
            value={minutesText}
            label="MINUTES"
            progress={reached ? 0 : snap.minutes / 60}
          />
          <DialBadge
            value={secondsText}
            label="SECONDS"
            progress={reached ? 0 : snap.seconds / 60}
          />
        </div>

        {reached && (
          <div className="rounded border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-amber-300">
            Deadline Reached
          </div>
        )}
      </div>
    </section>
  );
}
