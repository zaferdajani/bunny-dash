#!/usr/bin/env node
/**
 * Hands a TestFlight build to every tester group (owner, 2026-11-17: "Why don't my employees see an update button on
 * their TestFlight? They're still on version 7." — builds 8–15 were uploaded but never added to the testers' group).
 *
 * Waits until Apple has finished processing the build (up to WAIT_MINUTES, default 45), then:
 *   - every tester group that does not already get every build: the build is added to it;
 *   - if any of those groups are external testers (people outside the Apple team), the build gets its
 *     "What to test" text and is submitted for Apple's tester review (Apple then releases it to them);
 *   - internal groups get it at once.
 * Prints what it did, never a key. Exits 1 only when the build never finished processing or Apple refused the
 * hand-out, so the run shows red and says why; a build already in a group or already submitted is not an error.
 *
 * Env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (.p8), BUILD_NUMBER (the CFBundleVersion = the TestFlight run number),
 *      BUNDLE_ID (default com.zaferdajani.bunnydash), WHAT_TO_TEST (optional text), WAIT_MINUTES (optional).
 */
import { readFileSync } from 'node:fs';
import { createPrivateKey, sign } from 'node:crypto';

const API = 'https://api.appstoreconnect.apple.com/v1';
const b64url = (b) => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

/** Which groups need the build added (pure — the spec tests it). */
export function groupsNeedingBuild(groups, groupIdsAlreadyHoldingBuild) {
  const holding = new Set(groupIdsAlreadyHoldingBuild);
  return groups.filter((g) => {
    const a = g.attributes ?? {};
    if (holding.has(g.id)) return false;
    if (a.isInternalGroup && a.hasAccessToAllBuilds) return false; // internal "all builds" groups get it by themselves
    return true;
  });
}

/** Whether Apple's tester review is needed for this hand-out (pure). */
export function needsBetaReview(groupsAdded) {
  return groupsAdded.some((g) => !g.attributes?.isInternalGroup);
}

function token(keyId, issuer, pem) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }));
  const body = b64url(JSON.stringify({ iss: issuer, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }));
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64url(sig)}`;
}

async function main() {
  const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH, BUILD_NUMBER } = process.env;
  const bundleId = process.env.BUNDLE_ID || 'com.zaferdajani.bunnydash';
  const waitMinutes = Number(process.env.WAIT_MINUTES || 45);
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_KEY_PATH || !BUILD_NUMBER) {
    console.log('::error::ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH and BUILD_NUMBER are required.');
    process.exit(1);
  }
  const pem = readFileSync(ASC_KEY_PATH, 'utf8');
  const call = async (method, path, body) => {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token(ASC_KEY_ID, ASC_ISSUER_ID, pem)}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* not json */ }
    return { status: res.status, json };
  };

  const apps = await call('GET', `/apps?filter[bundleId]=${encodeURIComponent(bundleId)}&limit=1`);
  const appId = apps.json?.data?.[0]?.id;
  if (!appId) { console.log(`::error::No App Store Connect app for ${bundleId} (Apple answered ${apps.status}).`); process.exit(1); }

  // 1. Wait for the build to finish processing.
  let build = null;
  const until = Date.now() + waitMinutes * 60_000;
  while (Date.now() < until) {
    const r = await call('GET', `/builds?filter[app]=${appId}&filter[version]=${encodeURIComponent(BUILD_NUMBER)}&limit=1`);
    build = r.json?.data?.[0] ?? null;
    const state = build?.attributes?.processingState;
    console.log(`Build ${BUILD_NUMBER}: ${state ?? 'not visible yet'}`);
    if (state === 'VALID') break;
    if (state === 'FAILED' || state === 'INVALID') { console.log(`::error::Apple marked build ${BUILD_NUMBER} ${state}.`); process.exit(1); }
    await new Promise((r2) => setTimeout(r2, 60_000));
  }
  if (build?.attributes?.processingState !== 'VALID') { console.log(`::error::Build ${BUILD_NUMBER} was not processed within ${waitMinutes} minutes; run "TestFlight: hand a build to testers" again later.`); process.exit(1); }

  // 2. Groups, and which already hold the build.
  const groups = (await call('GET', `/apps/${appId}/betaGroups?limit=200`)).json?.data ?? [];
  const holding = ((await call('GET', `/builds/${build.id}/betaGroups?limit=200`)).json?.data ?? []).map((g) => g.id);
  const todo = groupsNeedingBuild(groups, holding);
  console.log(`Tester groups: ${groups.length}; already holding build ${BUILD_NUMBER}: ${holding.length}; to add: ${todo.length}.`);
  let failed = false;

  // 3. External testers need "What to test" + Apple's tester review before they see it.
  if (needsBetaReview(todo)) {
    const whatsNew = process.env.WHAT_TO_TEST || 'New Bunny Dash build. Please update and report anything that does not work.';
    const locs = (await call('GET', `/builds/${build.id}/betaBuildLocalizations`)).json?.data ?? [];
    const en = locs.find((l) => l.attributes?.locale?.startsWith('en'));
    const loc = en
      ? await call('PATCH', `/betaBuildLocalizations/${en.id}`, { data: { type: 'betaBuildLocalizations', id: en.id, attributes: { whatsNew } } })
      : await call('POST', '/betaBuildLocalizations', { data: { type: 'betaBuildLocalizations', attributes: { locale: 'en-US', whatsNew }, relationships: { build: { data: { type: 'builds', id: build.id } } } } });
    if (loc.status >= 300) console.log(`::warning::"What to test" not saved (Apple answered ${loc.status}).`);
  }

  for (const g of todo) {
    // A build that turned VALID a moment ago is sometimes "not found" by the group for a few seconds (build 26,
    // 2026-12-10: 404, then fine on a second run). Ask again a few times before calling it a failure.
    let r = await call('POST', `/betaGroups/${g.id}/relationships/builds`, { data: [{ type: 'builds', id: build.id }] });
    // Build 27 (2026-12-10): four tries over 80 seconds were still answered 404; a run four minutes later was fine.
    // So: up to ten tries, 45 seconds apart (about seven minutes).
    for (let again = 0; again < 10 && r.status === 404; again++) {
      await new Promise((done) => setTimeout(done, 45000));
      r = await call('POST', `/betaGroups/${g.id}/relationships/builds`, { data: [{ type: 'builds', id: build.id }] });
    }
    const ok = r.status === 204 || r.status === 200;
    console.log(`  ${ok ? 'added to' : 'NOT added to'} "${g.attributes?.name}" (${g.attributes?.isInternalGroup ? 'internal' : 'external'})${ok ? '' : ` — Apple answered ${r.status}`}`);
    if (!ok) failed = true;
  }

  // A build already waiting for, in, or past Apple's tester review is not submitted again (Apple answers 422).
  const detail = (await call('GET', `/builds/${build.id}/buildBetaDetail`)).json?.data?.attributes ?? {};
  const external = String(detail.externalBuildState ?? '');
  const alreadyReviewed = ['WAITING_FOR_BETA_REVIEW', 'IN_BETA_REVIEW', 'BETA_APPROVED', 'IN_BETA_TESTING', 'IN_EXPORT_COMPLIANCE_REVIEW'].includes(external);
  if (alreadyReviewed) console.log(`Apple's tester review: ${external} — nothing to submit.`);

  if (needsBetaReview(todo) && !alreadyReviewed) {
    const r = await call('POST', '/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions', relationships: { build: { data: { type: 'builds', id: build.id } } } } });
    const already = r.status === 409;
    if (r.status === 201 || already) console.log(already ? 'Already submitted for Apple\'s tester review.' : 'Submitted for Apple\'s tester review — external testers get it once Apple approves.');
    else { console.log(`::error::Submitting for tester review failed (Apple answered ${r.status}): ${JSON.stringify(r.json?.errors?.[0]?.detail ?? '')}`); failed = true; }
  }
  process.exit(failed ? 1 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.log(`::error::${e?.message ?? e}`); process.exit(1); });
}
