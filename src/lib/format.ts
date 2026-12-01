export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });

export const fmtAgo = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
};

export const money = (n: number | null | undefined) => (n == null ? '' : `£${Number(n).toFixed(2).replace(/\.00$/, '')}`);

export const colourLabel = { black_grey: 'Black & grey', colour: 'Colour', unsure: 'Not sure' } as const;

/** Builds the full client link (works on GitHub Pages sub-paths). */
export const portalUrl = (token: string) =>
  `${window.location.origin}${window.location.pathname}#/c/${token}`;

/** monzo.me links accept an amount and a description: monzo.me/name/50.00?d=Deposit */
export function monzoUrl(link: string, amount: number | null, ref: number) {
  if (!link) return '';
  try {
    const u = new URL(link.startsWith('http') ? link : `https://${link}`);
    if (u.hostname.endsWith('monzo.me') && amount) {
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length === 1) u.pathname = `/${parts[0]}/${Number(amount).toFixed(2)}`;
      u.searchParams.set('d', `Tattoo deposit #${ref}`);
    }
    return u.toString();
  } catch {
    return link;
  }
}
