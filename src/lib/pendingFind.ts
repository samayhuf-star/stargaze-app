/** Set by a planet card before returning to the sky, then consumed once the sky screen is focused. */
let pending: string | null = null;

export function requestFind(id: string) {
  pending = id;
}

export function takeFind(): string | null {
  const id = pending;
  pending = null;
  return id;
}
