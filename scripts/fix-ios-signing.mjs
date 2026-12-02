// Repairs iOS App Store signing on EAS for the app target and its OneSignal
// Notification Service Extension, so a non-interactive build can sign both.
// Run inside an EAS Workflow job (EXPO_TOKEN is provided there). No secrets are printed.
//   - both targets use the app target's distribution certificate
//   - both targets have the team's App Store Connect API key linked
//   - missing App Store build credentials for the extension are created
//   - stale App Store profiles are removed so the next build makes fresh ones
// APPLY=1 makes changes; otherwise it only prints what it would do.
import fs from 'node:fs';
const API = 'https://api.expo.dev/graphql';
const cfg = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo;
const APP_ID = cfg.extra.eas.projectId;
const MAIN = cfg.ios.bundleIdentifier;
const BUNDLES = [MAIN, `${MAIN}.OneSignalNotificationServiceExtension`];
const APPLY = process.env.APPLY === '1';
const token = process.env.EXPO_TOKEN;
if (!token) throw new Error('EXPO_TOKEN is not set');

async function gql(query, variables = {}) {
  const res = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ query, variables }) });
  const body = await res.json();
  if (body.errors?.length) throw new Error(JSON.stringify(body.errors.map((e) => e.message)));
  return body.data;
}

const Q = `query($id: String!) { app { byId(appId: $id) {
  id fullName ownerAccount { id name }
  iosAppCredentials {
    id
    appleAppIdentifier { id bundleIdentifier }
    appStoreConnectApiKeyForSubmissions { id keyIdentifier issuerIdentifier }
    iosAppBuildCredentialsList {
      id iosDistributionType
      distributionCertificate { id serialNumber developerPortalIdentifier validityNotAfter appleTeam { id appleTeamIdentifier } }
      provisioningProfile { id developerPortalIdentifier expiration }
    }
  }
} } }`;
const { app: { byId: app } } = await gql(Q, { id: APP_ID });
console.log(`Project ${app.fullName}, bundles ${BUNDLES.join(', ')}`);
for (const c of app.iosAppCredentials) {
  console.log(`\n${c.appleAppIdentifier.bundleIdentifier}: ASC key ${c.appStoreConnectApiKeyForSubmissions?.keyIdentifier ?? 'none'}`);
  for (const bc of c.iosAppBuildCredentialsList) console.log(`  ${bc.iosDistributionType}: cert ${bc.distributionCertificate?.serialNumber ?? 'none'} (portal ${bc.distributionCertificate?.developerPortalIdentifier ?? '-'}, to ${bc.distributionCertificate?.validityNotAfter ?? '-'}), profile ${bc.provisioningProfile?.developerPortalIdentifier ?? 'none'}`);
}

const credFor = (b) => app.iosAppCredentials.find((x) => x.appleAppIdentifier.bundleIdentifier === b);
const storeOf = (c) => c?.iosAppBuildCredentialsList.find((x) => x.iosDistributionType === 'APP_STORE');
const main = credFor(MAIN);
if (!main) throw new Error(`No iOS credentials for ${MAIN}`);
const now = Date.now();
// The app target's own certificate signs every good build, so it is used for the extension too.
const valid = (d) => d && new Date(d.validityNotAfter).getTime() > now;
const cert = [storeOf(main)?.distributionCertificate, ...app.iosAppCredentials.map((c) => storeOf(c)?.distributionCertificate)].find(valid);
if (!cert) throw new Error('No unexpired distribution certificate on this project');
console.log(`\nUsing distribution cert ${cert.serialNumber} (portal ${cert.developerPortalIdentifier}, team ${cert.appleTeam?.appleTeamIdentifier})`);

const { account: { byName: acct } } = await gql(`query($n: String!) { account { byName(accountName: $n) {
  appStoreConnectApiKeysPaginated(first: 50) { edges { node { id keyIdentifier issuerIdentifier name updatedAt appleTeam { appleTeamIdentifier } } } }
  appleAppIdentifiers(bundleIdentifier: "${BUNDLES[1]}") { id bundleIdentifier }
} } }`, { n: app.ownerAccount.name });
const team = cert.appleTeam?.appleTeamIdentifier;
const keys = acct.appStoreConnectApiKeysPaginated.edges.map((e) => e.node)
  .filter((k) => k.issuerIdentifier && (!k.appleTeam || !team || k.appleTeam.appleTeamIdentifier === team))
  .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
const linkKey = keys.find((k) => k.id === main.appStoreConnectApiKeyForSubmissions?.id) ?? keys[0];
console.log(`Team API keys: ${keys.map((k) => k.keyIdentifier).join(', ') || 'none'}; NSE bundle ids on account: ${acct.appleAppIdentifiers.map((a) => a.id).join(', ') || 'none'}`);

const plan = [];
let nse = credFor(BUNDLES[1]);
for (const b of BUNDLES) {
  let c = credFor(b);
  if (!c) {
    const aai = acct.appleAppIdentifiers.find((a) => a.bundleIdentifier === b);
    if (!aai) { console.log(`(no Apple app identifier for ${b} on the account yet; the build registers it)`); continue; }
    plan.push([`create iOS credentials for ${b}`, async () => {
      const r = await gql(`mutation($input: IosAppCredentialsInput!, $appId: ID!, $aai: ID!) { iosAppCredentials { createIosAppCredentials(iosAppCredentialsInput: $input, appId: $appId, appleAppIdentifierId: $aai) { id } } }`,
        { input: linkKey ? { appStoreConnectApiKeyForSubmissionsId: linkKey.id } : {}, appId: app.id, aai: aai.id });
      nse = { id: r.iosAppCredentials.createIosAppCredentials.id, iosAppBuildCredentialsList: [], appStoreConnectApiKeyForSubmissions: linkKey };
    }]);
    plan.push([`create App Store build credentials for ${b} with cert ${cert.serialNumber}`, () => gql(`mutation($input: IosAppBuildCredentialsInput!, $id: ID!) { iosAppBuildCredentials { createIosAppBuildCredentials(iosAppBuildCredentialsInput: $input, iosAppCredentialsId: $id) { id } } }`,
      { input: { iosDistributionType: 'APP_STORE', distributionCertificateId: cert.id }, id: nse.id })]);
    continue;
  }
  if (!c.appStoreConnectApiKeyForSubmissions?.issuerIdentifier && linkKey) {
    plan.push([`link API key ${linkKey.keyIdentifier} to ${b}`, () => gql(`mutation($id: ID!, $k: ID!) { iosAppCredentials { setAppStoreConnectApiKeyForSubmissions(id: $id, ascApiKeyId: $k) { id } } }`, { id: c.id, k: linkKey.id })]);
  }
  const bc = storeOf(c);
  if (!bc) {
    plan.push([`create App Store build credentials for ${b} with cert ${cert.serialNumber}`, () => gql(`mutation($input: IosAppBuildCredentialsInput!, $id: ID!) { iosAppBuildCredentials { createIosAppBuildCredentials(iosAppBuildCredentialsInput: $input, iosAppCredentialsId: $id) { id } } }`,
      { input: { iosDistributionType: 'APP_STORE', distributionCertificateId: cert.id }, id: c.id })]);
  } else if (bc.distributionCertificate?.id !== cert.id) {
    plan.push([`set ${b} cert to ${cert.serialNumber}`, () => gql(`mutation($id: ID!, $d: ID!) { iosAppBuildCredentials { setDistributionCertificate(id: $id, distributionCertificateId: $d) { id } } }`, { id: bc.id, d: cert.id })]);
  }
}
const stale = app.iosAppCredentials.filter((c) => BUNDLES.includes(c.appleAppIdentifier.bundleIdentifier)).map((c) => storeOf(c)?.provisioningProfile?.id).filter(Boolean);
if (process.env.CLEAR_PROFILES === '1' && stale.length) {
  plan.push([`remove ${stale.length} App Store profile(s) from EAS so the next build makes fresh ones`, () => gql(`mutation($ids: [ID!]!) { appleProvisioningProfile { deleteAppleProvisioningProfiles(ids: $ids) { id } } }`, { ids: stale })]);
}
console.log(`\n${APPLY ? 'Applying' : 'Would apply'}:`);
for (const [label, run] of plan) { console.log(`- ${label}`); if (APPLY) await run(); }
console.log(APPLY ? '\nDone.' : '\nDry run only.');
