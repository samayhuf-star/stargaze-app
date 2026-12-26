/** Set by a planet card before returning to the sky, then consumed once the sky screen is focused. */
let pending: string | null = null;
let pendingView: { ra: number; dec: number; fov: number } | null = null;

export function requestFind(id: string) {
  pending = id;
}

export function takeFind(): string | null {
  const id = pending;
  pending = null;
  return id;
}

/** Ask the sky screen to centre on a J2000 position (RA/Dec degrees), e.g. a constellation centre. */
export function requestView(ra: number, dec: number, fov = 55) {
  pendingView = { ra, dec, fov };
}

export function takeView() {
  const v = pendingView;
  pendingView = null;
  return v;
}

let pendingIss = false;

/** Ask the sky screen to switch the ISS layer on and look at it. */
export function requestIssTrack() {
  pendingIss = true;
}

export function takeIssTrack() {
  const v = pendingIss;
  pendingIss = false;
  return v;
}
