const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
// North galactic pole (J2000) and the galactic longitude of the north celestial pole.
const RA_NGP = 192.85948;
const DEC_NGP = 27.12825;
const L_NCP = 122.93192;

let cache: [number, number][] | null = null;

/** RA/Dec (degrees, J2000) of points along the galactic equator, every 4 degrees of longitude. */
export function galacticPlane(): [number, number][] {
  if (cache) return cache;
  const out: [number, number][] = [];
  const sd = Math.sin(DEC_NGP * D2R);
  const cd = Math.cos(DEC_NGP * D2R);
  for (let l = 0; l <= 360; l += 4) {
    const dl = (L_NCP - l) * D2R;
    const dec = Math.asin(cd * Math.cos(dl));
    const ra = RA_NGP * D2R + Math.atan2(Math.sin(dl), -sd * Math.cos(dl));
    out.push([(((ra * R2D) % 360) + 360) % 360, dec * R2D]);
  }
  cache = out;
  return out;
}
