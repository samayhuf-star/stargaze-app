import * as Astronomy from 'astronomy-engine';
import { upcomingShowers } from './showers';

export type SkyEvent = { id: string; date: Date; title: string; note: string; kind: 'moon' | 'shower' | 'season' | 'eclipse' };

const MOON_NAMES = ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'];

/** Upcoming sky events within `days`: moon phases, meteor showers, equinoxes and solstices, lunar and solar eclipses. */
export function upcomingEvents(from: Date, days = 90): SkyEvent[] {
  const end = from.getTime() + days * 86400000;
  const out: SkyEvent[] = [];

  let q = Astronomy.SearchMoonQuarter(from);
  for (let i = 0; i < 16 && q.time.date.getTime() < end; i++) {
    out.push({ id: `moon-${q.time.date.getTime()}`, date: q.time.date, title: MOON_NAMES[q.quarter], note: q.quarter === 2 ? 'Best night for the Moon, worst for faint stars' : q.quarter === 0 ? 'Darkest skies for faint stars and galaxies' : 'Half the Moon is lit', kind: 'moon' });
    q = Astronomy.NextMoonQuarter(q);
  }

  for (const s of upcomingShowers(from, 9)) {
    if (s.peak.getTime() <= end) out.push({ id: `shower-${s.name}`, date: s.peak, title: `${s.name} peak`, note: `Up to ${s.zhr} an hour. ${s.moonNote}`, kind: 'shower' });
  }

  const seasons = Astronomy.Seasons(from.getUTCFullYear());
  const next = Astronomy.Seasons(from.getUTCFullYear() + 1);
  const list: [string, Date][] = [
    ['March equinox', seasons.mar_equinox.date], ['June solstice', seasons.jun_solstice.date], ['September equinox', seasons.sep_equinox.date], ['December solstice', seasons.dec_solstice.date],
    ['March equinox', next.mar_equinox.date], ['June solstice', next.jun_solstice.date],
  ];
  for (const [title, date] of list) if (date.getTime() >= from.getTime() && date.getTime() <= end) out.push({ id: `season-${title}-${date.getTime()}`, date, title, note: 'Day and night change pace', kind: 'season' });

  const le = Astronomy.SearchLunarEclipse(from);
  if (le.peak.date.getTime() <= end) out.push({ id: `lunar-${le.peak.date.getTime()}`, date: le.peak.date, title: `${le.kind === 'total' ? 'Total' : le.kind === 'partial' ? 'Partial' : 'Penumbral'} lunar eclipse`, note: 'Visible wherever the Moon is up at that time', kind: 'eclipse' });
  const se = Astronomy.SearchGlobalSolarEclipse(from);
  if (se.peak.date.getTime() <= end) out.push({ id: `solar-${se.peak.date.getTime()}`, date: se.peak.date, title: `${se.kind === 'total' ? 'Total' : se.kind === 'annular' ? 'Annular' : 'Partial'} solar eclipse`, note: 'Only visible from part of the world. Never look at the Sun without proper eclipse glasses', kind: 'eclipse' });

  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}
