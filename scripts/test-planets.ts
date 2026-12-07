import { bestNights, compass, countNakedEyeVisible, planetCard, separation, visibilityRating, weekAlignments } from '../src/sky/planets';

let failed = 0;
const ok = (name: string, cond: boolean, info = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? ` ${info}` : ''}`);
  if (!cond) failed++;
};

ok('compass wraps through north', compass(0) === 'N' && compass(359) === 'N' && compass(90) === 'E');
ok('separation of the same point is zero', separation({ alt: 20, az: 10 }, { alt: 20, az: 10 }) < 1e-6);
ok('separation across the sky is large', separation({ alt: 0, az: 0 }, { alt: 0, az: 90 }) > 80 && separation({ alt: 0, az: 0 }, { alt: 0, az: 90 }) < 100);

ok('low or sun-hugging planet is not visible', visibilityRating(4, 40, -2, 'naked-eye') === 'Not visible tonight' && visibilityRating(40, 10, -4, 'naked-eye') === 'Not visible tonight');
ok('bright high planet is excellent', visibilityRating(45, 40, -2, 'naked-eye') === 'Excellent');
ok('middling planet is good', visibilityRating(20, 22, 1, 'naked-eye') === 'Good');
ok('dim low naked-eye planet is poor', visibilityRating(12, 20, 1.2, 'naked-eye') === 'Poor');
ok('telescope planet can still rate the geometry', visibilityRating(40, 50, 7.8, 'telescope') === 'Excellent');
ok(
  'naked-eye count ignores optics-only worlds and hidden planets',
  countNakedEyeVisible([
    { optics: 'naked-eye', rating: 'Good' },
    { optics: 'naked-eye', rating: 'Not visible tonight' },
    { optics: 'telescope', rating: 'Excellent' },
    { optics: 'binoculars', rating: 'Good' },
  ]) === 1,
);

const nyc = { lat: 40.7, lon: -74 };
const now = new Date('2026-06-15T02:00:00Z');
const jupiter = planetCard('Jupiter', nyc, now);
ok('Jupiter card has a magnitude and a place in the sky', !!jupiter && jupiter.mag > -4 && jupiter.mag < 2 && Number.isFinite(jupiter.alt) && Number.isFinite(jupiter.az));
ok('Jupiter names a constellation', !!jupiter && jupiter.constellation.length > 2);
ok('rise, transit and set are dated when the planet crosses the sky', !!jupiter && (!jupiter.rise || jupiter.rise instanceof Date) && jupiter.transit instanceof Date && (!jupiter.set || jupiter.set instanceof Date));
if (jupiter?.rise && jupiter.set && jupiter.transit) {
  const span = Math.abs(jupiter.set.getTime() - jupiter.rise.getTime());
  ok('rise and set are within a day of each other', span < 20 * 3600 * 1000, `${(span / 3600000).toFixed(1)}h`);
}
ok('unknown planet has no card', planetCard('Pluto', nyc, now) === null);

const week = bestNights('Venus', nyc, now, 7);
ok('a week has seven nights', week.length === 7);
ok('each night has a rating', week.every((n) => ['Excellent', 'Good', 'Poor', 'Not visible tonight'].includes(n.rating)));
ok('best time is during the evening that was searched', week.every((n, i) => !n.bestTime || Math.abs(n.bestTime.getTime() - (week[0].start.getTime() + i * 86400000)) < 20 * 3600 * 1000));

const nights = weekAlignments(nyc, now, 14);
ok('two weeks of alignments', nights.length === 14);
ok('naked-eye count stays within 0 to 5', nights.every((n) => n.count >= 0 && n.count <= 5 && n.names.length === n.count));
ok('a busy night names the planets that are up together', nights.some((n) => n.count >= 2) && nights.every((n) => n.names.every((name) => ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].includes(name))));
ok('orbit angles exist for all seven planets', nights[0].orbits.length === 7 && nights[0].orbits.every((o) => Number.isFinite(o.angle)));

const up = nights.find((n) => n.count >= 2);
ok('grouped planets report a compass direction', !up || up.direction !== '—');

console.log(jupiter ? `Jupiter ${jupiter.rating} mag ${jupiter.mag.toFixed(1)} in ${jupiter.constellation} alt ${jupiter.alt.toFixed(0)}` : 'no Jupiter');
console.log(nights.filter((n) => n.count >= 3).map((n) => `${n.start.toISOString().slice(0, 10)} ${n.count} ${n.names.join('+')}`).join(' | ') || 'no 3-planet nights in this fortnight');

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
