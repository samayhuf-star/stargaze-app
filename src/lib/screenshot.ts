import type { RawPackage } from './paywall';
import type { Observer } from '../sky/types';

/** Compile-time flag. Production bundles leave this unset, so the block below never runs. */
export const SCREENSHOT_MODE = process.env.EXPO_PUBLIC_SCREENSHOT_MODE === '1';

/** London, 22 Dec 2026, 23:30 UTC. Mars, Jupiter and Saturn are up together after dusk. */
export const SCREENSHOT_OBS: Observer = { lat: 51.5, lon: -0.12 };
export const SCREENSHOT_NOW = new Date('2026-12-22T23:30:00Z');

export const SHOTS = ['sky', 'planet', 'tonight', 'alignments', 'week', 'find', 'onboarding', 'paywall'] as const;
export type Shot = (typeof SHOTS)[number];

let shot: Shot = 'sky';
const listeners = new Set<() => void>();

export function getShot(): Shot {
  return shot;
}

export function setShot(next: Shot) {
  if (shot === next) return;
  shot = next;
  listeners.forEach((listener) => listener());
}

export function subscribeShot(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function shotFromName(value: string | null | undefined): Shot | null {
  return (SHOTS as readonly string[]).includes(value ?? '') ? (value as Shot) : null;
}

export function shotFromUrl(url: string | null): Shot {
  if (!url) return 'sky';
  const query = url.split('?')[1] ?? '';
  return shotFromName(new URLSearchParams(query).get('shot')) ?? 'sky';
}

export function pathForShot(next: Shot): string {
  switch (next) {
    case 'planet':
      return '/planet/Jupiter';
    case 'week':
      return '/planet/Jupiter?focus=week';
    case 'tonight':
      return '/tonight';
    case 'alignments':
      return '/alignments';
    case 'onboarding':
      return '/onboarding';
    case 'paywall':
      return '/paywall';
    default:
      return '/';
  }
}

const trial = { price: 0, periodNumberOfUnits: 7, periodUnit: 'DAY' };

/** StoreKit is not available on the simulator. These are the list prices the paywall should show. */
export const SCREENSHOT_PACKAGES: RawPackage[] = [
  { identifier: '$rc_weekly', packageType: 'WEEKLY', product: { identifier: 'shot.weekly', priceString: '$2.99', price: 2.99, title: 'Weekly', introPrice: trial } },
  { identifier: '$rc_monthly', packageType: 'MONTHLY', product: { identifier: 'shot.monthly', priceString: '$5.99', price: 5.99, title: 'Monthly', introPrice: trial } },
  { identifier: '$rc_annual', packageType: 'ANNUAL', product: { identifier: 'shot.yearly', priceString: '$29.99', price: 29.99, title: 'Yearly', introPrice: trial } },
  { identifier: '$rc_lifetime', packageType: 'LIFETIME', product: { identifier: 'shot.lifetime', priceString: '$39.99', price: 39.99, title: 'Lifetime', introPrice: null } },
];
