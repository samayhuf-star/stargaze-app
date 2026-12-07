import * as Astronomy from 'astronomy-engine';
import type { Observer } from './types';

const MIN = 60 * 1000;
const SAMPLE = 30 * MIN;

export type Optics = 'naked-eye' | 'binoculars' | 'telescope';
export type Visibility = 'Excellent' | 'Good' | 'Poor' | 'Not visible tonight';

export type PlanetId = 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune';

type PlanetDef = { id: PlanetId; body: Astronomy.Body; optics: Optics; color: string };

export const PLANETS: readonly PlanetDef[] = [
  { id: 'Mercury', body: Astronomy.Body.Mercury, optics: 'naked-eye', color: '#d9d3c7' },
  { id: 'Venus', body: Astronomy.Body.Venus, optics: 'naked-eye', color: '#ffe7a3' },
  { id: 'Mars', body: Astronomy.Body.Mars, optics: 'naked-eye', color: '#ff8a5c' },
  { id: 'Jupiter', body: Astronomy.Body.Jupiter, optics: 'naked-eye', color: '#ffd7a1' },
  { id: 'Saturn', body: Astronomy.Body.Saturn, optics: 'naked-eye', color: '#ead9a0' },
  { id: 'Uranus', body: Astronomy.Body.Uranus, optics: 'binoculars', color: '#9ee7e4' },
  { id: 'Neptune', body: Astronomy.Body.Neptune, optics: 'telescope', color: '#8fb4ff' },
];

const BY_ID = new Map(PLANETS.map((p) => [p.id, p]));

export function planetDef(id: string): PlanetDef | undefined {
  return BY_ID.get(id as PlanetId);
}

export const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'] as const;

export function compass(az: number): string {
  return COMPASS[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];
}

/** Great-circle separation in degrees. */
export function separation(a: { alt: number; az: number }, b: { alt: number; az: number }): number {
  const d2r = Math.PI / 180;
  const a1 = a.alt * d2r;
  const a2 = b.alt * d2r;
  const daz = (b.az - a.az) * d2r;
  const cos = Math.sin(a1) * Math.sin(a2) + Math.cos(a1) * Math.cos(a2) * Math.cos(daz);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

/**
 * How easy the planet is to see on one night.
 * Altitude is the highest point while the Sun is at least 6° down.
 * Elongation is the angle from the Sun at that moment.
 */
export function visibilityRating(maxAlt: number, elongation: number, mag: number, optics: Optics): Visibility {
  if (maxAlt < 8 || elongation < 15) return 'Not visible tonight';
  const high = maxAlt >= 28;
  const mid = maxAlt >= 15;
  const far = elongation >= 28;
  const clear = elongation >= 18;
  if (optics !== 'naked-eye') {
    if (high && far) return 'Excellent';
    if (mid && clear) return 'Good';
    return 'Poor';
  }
  if (high && far && mag <= 1) return 'Excellent';
  if (mid && clear && mag <= 1.8) return 'Good';
  return 'Poor';
}

export function countNakedEyeVisible(rows: readonly { optics: Optics; rating: Visibility }[]): number {
  return rows.filter((row) => row.optics === 'naked-eye' && row.rating !== 'Not visible tonight').length;
}

function observer(obs: Observer): Astronomy.Observer {
  return new Astronomy.Observer(obs.lat, obs.lon, 0);
}

function horizon(body: Astronomy.Body, date: Date, ob: Astronomy.Observer): { alt: number; az: number } {
  const eq = Astronomy.Equator(body, date, ob, true, true);
  const hor = Astronomy.Horizon(date, ob, eq.ra, eq.dec, 'normal');
  return { alt: hor.altitude, az: hor.azimuth };
}

function constellationName(body: Astronomy.Body, date: Date, ob: Astronomy.Observer): string {
  const eq = Astronomy.Equator(body, date, ob, false, true);
  return Astronomy.Constellation(eq.ra, eq.dec).name;
}

/** 3pm local on the evening that contains `now` (before dawn counts as the previous evening). */
export function nightSearchStart(now: Date): Date {
  const start = new Date(now);
  if (start.getHours() < 6) start.setDate(start.getDate() - 1);
  start.setHours(15, 0, 0, 0);
  return start;
}

function darkWindow(ob: Astronomy.Observer, from: Date): { start: Date; end: Date } | null {
  const dusk = Astronomy.SearchAltitude(Astronomy.Body.Sun, ob, -1, from, 1.2, -6);
  if (!dusk) {
    if (horizon(Astronomy.Body.Sun, from, ob).alt < -6) {
      const dawn = Astronomy.SearchAltitude(Astronomy.Body.Sun, ob, +1, from, 1.2, -6);
      return { start: from, end: dawn ? dawn.date : new Date(from.getTime() + 12 * 60 * MIN) };
    }
    return null;
  }
  const dawn = Astronomy.SearchAltitude(Astronomy.Body.Sun, ob, +1, dusk.date, 1.2, -6);
  const end = dawn ? dawn.date : new Date(dusk.date.getTime() + 10 * 60 * MIN);
  const cap = new Date(dusk.date.getTime() + 16 * 60 * MIN);
  return { start: dusk.date, end: end.getTime() < cap.getTime() ? end : cap };
}

export type NightSample = {
  maxAlt: number;
  azAtMax: number;
  elongation: number;
  bestTime: Date | null;
  rating: Visibility;
};

/** Highest point of one planet during the night that starts at `from` (use `nightSearchStart`). */
export function sampleNight(body: Astronomy.Body, optics: Optics, ob: Astronomy.Observer, from: Date): NightSample {
  const empty: NightSample = { maxAlt: -90, azAtMax: 0, elongation: 0, bestTime: null, rating: 'Not visible tonight' };
  const window = darkWindow(ob, from);
  if (!window) return empty;
  let maxAlt = -90;
  let azAtMax = 0;
  let elongation = 0;
  let bestTime: Date | null = null;
  for (let t = window.start.getTime(); t <= window.end.getTime(); t += SAMPLE) {
    const date = new Date(t);
    const pos = horizon(body, date, ob);
    if (pos.alt > maxAlt) {
      maxAlt = pos.alt;
      azAtMax = pos.az;
      elongation = separation(pos, horizon(Astronomy.Body.Sun, date, ob));
      bestTime = date;
    }
  }
  const mag = Astronomy.Illumination(body, bestTime ?? from).mag;
  return { maxAlt, azAtMax, elongation, bestTime, rating: visibilityRating(maxAlt, elongation, mag, optics) };
}

function eventDate(body: Astronomy.Body, ob: Astronomy.Observer, direction: number, from: Date): Date | null {
  const hit = Astronomy.SearchRiseSet(body, ob, direction, from, 1.2);
  return hit ? hit.date : null;
}

export type PlanetCard = {
  id: PlanetId;
  optics: Optics;
  mag: number;
  alt: number;
  az: number;
  constellation: string;
  rise: Date | null;
  transit: Date | null;
  set: Date | null;
  rating: Visibility;
  elongation: number;
  bestTime: Date | null;
};

export function planetCard(id: string, obs: Observer, now: Date): PlanetCard | null {
  const def = planetDef(id);
  if (!def) return null;
  const ob = observer(obs);
  const pos = horizon(def.body, now, ob);
  const sun = horizon(Astronomy.Body.Sun, now, ob);
  const from = nightSearchStart(now);
  const night = sampleNight(def.body, def.optics, ob, from);
  const transit = Astronomy.SearchHourAngle(def.body, ob, 0, from, +1);
  return {
    id: def.id,
    optics: def.optics,
    mag: Astronomy.Illumination(def.body, now).mag,
    alt: pos.alt,
    az: pos.az,
    constellation: constellationName(def.body, now, ob),
    rise: eventDate(def.body, ob, +1, from),
    transit: transit.time.date,
    set: eventDate(def.body, ob, -1, from),
    rating: night.rating,
    elongation: night.bestTime ? night.elongation : separation(pos, sun),
    bestTime: night.bestTime,
  };
}

export type BestNight = {
  start: Date;
  rating: Visibility;
  bestTime: Date | null;
  direction: string;
  maxAlt: number;
};

export function bestNights(id: string, obs: Observer, now: Date, nights = 7): BestNight[] {
  const def = planetDef(id);
  if (!def) return [];
  const ob = observer(obs);
  const first = nightSearchStart(now);
  return Array.from({ length: nights }, (_, i) => {
    const start = new Date(first.getTime() + i * 24 * 60 * MIN);
    const night = sampleNight(def.body, def.optics, ob, start);
    return {
      start,
      rating: night.rating,
      bestTime: night.bestTime,
      direction: night.bestTime ? compass(night.azAtMax) : '—',
      maxAlt: night.maxAlt,
    };
  });
}

export type Alignment = {
  start: Date;
  /** Naked-eye planets above the horizon together while the sky is dark. */
  count: number;
  names: string[];
  bestTime: Date | null;
  direction: string;
  marks: { name: string; alt: number; az: number; color: string }[];
  orbits: { name: string; angle: number; color: string }[];
};

function directionSpan(azs: number[]): string {
  if (azs.length === 0) return '—';
  if (azs.length === 1) return compass(azs[0]);
  const sorted = [...azs].sort((a, b) => a - b);
  let gapAt = 0;
  let gap = sorted[0] + 360 - sorted[sorted.length - 1];
  for (let i = 1; i < sorted.length; i++) {
    const g = sorted[i] - sorted[i - 1];
    if (g > gap) {
      gap = g;
      gapAt = i;
    }
  }
  const start = sorted[gapAt];
  const end = sorted[(gapAt + sorted.length - 1) % sorted.length];
  if (Math.min(gap, 360 - gap) > 40 && Math.abs(((end - start + 540) % 360) - 180) > 40) return `${compass(start)} to ${compass(end)}`;
  const mid = start + ((((end - start) % 360) + 360) % 360) / 2;
  return compass(mid);
}

/** How the planets line up on the night that starts at `from`. */
export function alignmentNight(obs: Observer, from: Date): Alignment {
  const ob = observer(obs);
  const window = darkWindow(ob, from);
  const orbits = PLANETS.map((p) => {
    const v = Astronomy.HelioVector(p.body, from);
    return { name: p.id, angle: Math.atan2(v.y, v.x), color: p.color };
  });
  if (!window) {
    return { start: from, count: 0, names: [], bestTime: null, direction: '—', marks: [], orbits };
  }
  let bestCount = 0;
  let bestTime: Date | null = null;
  let bestMarks: Alignment['marks'] = [];
  for (let t = window.start.getTime(); t <= window.end.getTime(); t += SAMPLE) {
    const date = new Date(t);
    const marks = PLANETS.filter((p) => p.optics === 'naked-eye')
      .map((p) => ({ name: p.id, ...horizon(p.body, date, ob), color: p.color }))
      .filter((m) => m.alt >= 10);
    if (marks.length > bestCount) {
      bestCount = marks.length;
      bestTime = date;
      bestMarks = marks;
    }
  }
  return {
    start: from,
    count: bestCount,
    names: bestMarks.map((m) => m.name),
    bestTime,
    direction: directionSpan(bestMarks.map((m) => m.az)),
    marks: bestMarks,
    orbits,
  };
}

export function weekAlignments(obs: Observer, now: Date, nights = 28): Alignment[] {
  const first = nightSearchStart(now);
  return Array.from({ length: nights }, (_, i) => alignmentNight(obs, new Date(first.getTime() + i * 24 * 60 * MIN)));
}
