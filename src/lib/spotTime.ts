import type { Spot } from '@/data/mock';

export type SpotGroup = 'Today' | 'Yesterday' | 'This Week' | 'Earlier';

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Which History section a spot belongs to, computed from its real timestamp. */
export function groupForSpot(spot: Pick<Spot, 'savedAt'>, now = new Date()): SpotGroup {
  const saved = new Date(spot.savedAt);
  const today = startOfDay(now).getTime();
  const day = 86_400_000;
  const savedDay = startOfDay(saved).getTime();
  if (savedDay >= today) return 'Today';
  if (savedDay >= today - day) return 'Yesterday';
  if (savedDay >= today - 6 * day) return 'This Week';
  return 'Earlier';
}

export function formatTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/**
 * Time label matching the design:
 *   Today      → "9:41 AM"
 *   Yesterday  → "Yesterday, 6:15 PM"
 *   Older      → "May 20, 2024 · 3:30 PM"
 */
export function timeLabelForSpot(spot: Pick<Spot, 'savedAt'>, now = new Date()): string {
  const d = new Date(spot.savedAt);
  const group = groupForSpot(spot, now);
  if (group === 'Today') return formatTime(d);
  if (group === 'Yesterday') return `Yesterday, ${formatTime(d)}`;
  const date = d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  return `${date} · ${formatTime(d)}`;
}

/** "Today, 9:41 AM" style label used on Spot Details / Success. */
export function savedLabelForSpot(spot: Pick<Spot, 'savedAt'>, now = new Date()): string {
  const group = groupForSpot(spot, now);
  if (group === 'Today') return `Today, ${formatTime(new Date(spot.savedAt))}`;
  return timeLabelForSpot(spot, now);
}
