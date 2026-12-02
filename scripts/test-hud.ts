import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { appGate } from '../src/lib/gate';
import { findListMaxHeight } from '../src/lib/find-layout';
import { ONBOARDING_PERMISSIONS, ONBOARDING_SLIDES, ONBOARDING_STORAGE_KEY } from '../src/lib/onboarding';
import { COLORS, NV } from '../src/sky/theme';

let failed = 0;
const ok = (name: string, cond: boolean, info = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? ` ${info}` : ''}`);
  if (!cond) failed++;
};

const fits = (windowHeight: number, keyboardHeight: number, topInset: number) => {
  const list = findListMaxHeight(windowHeight, keyboardHeight, topInset);
  return list >= 0 && list + 160 + keyboardHeight + topInset <= windowHeight + 0.5;
};

ok('iPhone SE keeps the field and results above the keyboard', fits(667, 336, 20));
ok('iPhone SE list is still tappable', findListMaxHeight(667, 336, 20) >= 96);
ok('small phone with a tall keyboard does not overflow', fits(568, 260, 20));
const pro = findListMaxHeight(932, 346, 59);
ok('Pro Max list is taller than the SE list', pro > findListMaxHeight(667, 336, 20) && fits(932, 346, 59));
ok('hidden keyboard uses a tall results list', findListMaxHeight(852, 0, 47) >= 300 && findListMaxHeight(852, 0, 47) <= 440);

ok('onboarding key is v2', ONBOARDING_STORAGE_KEY === 'onboarded-v2');
ok(
  'onboarding slides match the night-vision flow',
  ONBOARDING_SLIDES.map((slide) => slide.title).join('|') ===
    'Point your phone at the sky|Interactive Sky Guide & Search|Night-Vision Friendly Viewing',
);
ok('slide 3 is the permissions step', ONBOARDING_PERMISSIONS.map((item) => item.name).join(',') === 'Location,Motion,Camera');

const index = readFileSync(resolve('src/app/index.tsx'), 'utf8');
const onboarding = readFileSync(resolve('src/app/onboarding.tsx'), 'utf8');
const onboardingLib = readFileSync(resolve('src/lib/onboarding.ts'), 'utf8');
const find = readFileSync(resolve('src/components/FindSheet.tsx'), 'utf8');
const paywall = readFileSync(resolve('src/components/Paywall.tsx'), 'utf8');
const paywallCopy = readFileSync(resolve('src/lib/paywall.ts'), 'utf8');
const purchases = readFileSync(resolve('src/lib/purchases.tsx'), 'utf8');
const hardPaywall = readFileSync(resolve('src/app/paywall.tsx'), 'utf8');
const layout = readFileSync(resolve('src/app/_layout.tsx'), 'utf8');

ok('onboarding storage key is v2', ONBOARDING_STORAGE_KEY === 'onboarded-v2' && onboardingLib.includes("export const ONBOARDING_STORAGE_KEY = 'onboarded-v2'"));
ok('sky screen uses the shared onboarding flag', index.includes('useOnboarded') && index.includes('appGate') && !index.includes('onboarded-v1'));
ok('onboarding completion can open the hard paywall', onboarding.includes('complete()') && onboarding.includes("'/paywall'") && !onboarding.includes('onboarded-v1'));

const ready = { onboardedLoaded: true, purchasesReady: true, purchasesConfigured: true };
ok('not onboarded goes to onboarding', appGate({ ...ready, onboarded: false, isPro: false }) === 'onboarding');
ok('onboarded without pro goes to the hard paywall', appGate({ ...ready, onboarded: true, isPro: false }) === 'paywall');
ok('onboarded with pro goes to the sky', appGate({ ...ready, onboarded: true, isPro: true }) === 'sky');
ok('storage still loading holds the gate', appGate({ ...ready, onboardedLoaded: false, onboarded: false, isPro: false }) === 'loading');
ok('purchases still loading holds the gate', appGate({ ...ready, purchasesReady: false, onboarded: true, isPro: false }) === 'loading');
ok('hard paywall screen cannot dismiss', hardPaywall.includes('dismissible={false}') && !hardPaywall.includes('Continue with free') && !hardPaywall.includes('Not now') && !hardPaywall.includes('Skip'));
ok('hardware back is swallowed on the hard paywall', hardPaywall.includes('hardwareBackPress'));
ok('paywall route locks swipe back', layout.includes('name="paywall"') && layout.includes('gestureEnabled: false') && layout.includes('fullScreenGestureEnabled: false'));
ok('dismissible paywall still has continue with free', paywall.includes('paywall-dismiss') && paywall.includes('dismissible'));
ok('find sheet avoids the keyboard and keeps taps', find.includes('KeyboardAvoidingView') && find.includes("behavior={Platform.OS === 'ios' ? 'padding' : 'height'}") && find.includes('keyboardShouldPersistTaps="handled"'));
ok('paywall headline and palette are unchanged', paywallCopy.includes('See the full sky tonight') && paywall.includes('COLORS'));
ok('purchases still buy the RevenueCat package', purchases.includes('Purchases.purchasePackage') && purchases.includes("PRO_ENTITLEMENT = 'pro'"));
ok('hud amber is distinct from the paywall blue', NV.accent !== COLORS.accent && NV.bg === '#05070E' && NV.raised === '#0A0F1F');

const forbidden = [/\bartificial intelligence\b/i, /\bmedical\b/i, /\bdiagnos/i, /\btherapy\b/i, /\btreatment\b/i, /\bAI\b/];
for (const [name, text] of [
  ['onboarding copy', [...ONBOARDING_SLIDES.flatMap((slide) => [slide.title, slide.body]), ...ONBOARDING_PERMISSIONS.flatMap((item) => [item.name, item.why])].join('\n')],
  ['onboarding screen', onboarding],
  ['find sheet', find],
] as const) {
  const hit = forbidden.find((pattern) => pattern.test(text));
  ok(`${name} has no AI or medical claims`, !hit, hit ? String(hit) : '');
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
