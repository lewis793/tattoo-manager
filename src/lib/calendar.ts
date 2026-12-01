const gcalStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** One-click "add to Google Calendar" link — no API keys or sign-in needed. */
export function googleCalendarUrl(opts: { title: string; startIso: string; hours: number; details?: string; location?: string }) {
  const start = new Date(opts.startIso);
  const end = new Date(start.getTime() + opts.hours * 3600_000);
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: opts.title,
    dates: `${gcalStamp(start)}/${gcalStamp(end)}`,
    details: opts.details ?? '',
  });
  if (opts.location) p.set('location', opts.location);
  return `https://calendar.google.com/calendar/render?${p}`;
}
