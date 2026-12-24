export const NIGHT_RED = {
  star: '#ff6a5c',
  line: 'rgba(255,90,76,0.35)',
  label: '#ff8a7c',
  planet: '#ff5040',
  horizon: 'rgba(255,90,76,0.55)',
  accent: '#ff5a4c',
};

export const COLORS = {
  line: 'rgba(120,170,255,0.30)',
  label: 'rgba(210,225,255,0.85)',
  constLabel: 'rgba(130,170,255,0.55)',
  horizon: 'rgba(255,255,255,0.35)',
  accent: '#7fb2ff',
  panel: 'rgba(8,12,26,0.78)',
  panelBorder: 'rgba(160,190,255,0.18)',
  text: '#e8efff',
  muted: '#8e9bbd',
};

/**
 * Dark night-vision HUD for the sky, search, guide, and settings.
 * The paywall keeps COLORS so its purchase screen stays as shipped.
 */
export const NV = {
  bg: '#05070E',
  raised: '#0A0F1F',
  glass: 'rgba(10,15,31,0.88)',
  glassBorder: 'rgba(94,230,160,0.26)',
  text: '#F5F8FF',
  muted: '#A7B0C9',
  accent: '#5EE6A0',
  accentSoft: 'rgba(94,230,160,0.16)',
  ink: '#002A15',
  line: 'rgba(94,230,160,0.55)',
  label: 'rgba(240,250,245,0.96)',
  constLabel: 'rgba(94,230,160,0.85)',
  horizon: 'rgba(94,230,160,0.55)',
  milky: 'rgba(190,215,255,0.10)',
};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** Sky background colour from the Sun's altitude: deep night below -18°, daylight blue above 0°. */
export function skyColor(sunAlt: number, night: boolean): string {
  if (night) return '#0a0000';
  const t = Math.max(0, Math.min(1, (sunAlt + 18) / 18));
  const a = hex('#05070E');
  const b = hex('#3a5f8f');
  return toHex(a.map((v, i) => v + (b[i] - v) * t));
}
