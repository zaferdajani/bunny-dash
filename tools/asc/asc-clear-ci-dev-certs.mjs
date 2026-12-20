#!/usr/bin/env node
/**
 * Removes the development certificates that earlier TestFlight builds left in the Apple account (owner, 2026-11-17:
 * "Clear them automatically"). Every build runs on a fresh Apple machine, and Xcode's cloud-managed signing makes a
 * new "Apple Development … Created via API" certificate there; its private key dies with the machine, so the
 * certificate can never be used again, and after about ten builds Apple refuses to make another ("Your account has
 * reached the maximum number of certificates").
 *
 * Only DEVELOPMENT / IOS_DEVELOPMENT certificates whose name says "Created via API" are revoked. Distribution
 * certificates (TestFlight / App Store), certificates made on a person's own Mac, and push keys are never touched.
 * Revoking a development certificate does not affect any build already uploaded or any app already installed.
 *
 * Never fails the build: a problem is printed and the archive step runs as before. Prints names and counts only,
 * never the key.
 *
 * Env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (the .p8 written by the workflow). Flag --dry-run lists without revoking.
 */
import { readFileSync } from 'node:fs';
import { createPrivateKey, sign } from 'node:crypto';

const DRY = process.argv.includes('--dry-run');
const API = 'https://api.appstoreconnect.apple.com/v1';

/** The rule, kept pure so the spec can test it. */
export function isLeftoverCiCertificate(cert) {
  const a = cert?.attributes ?? {};
  const type = String(a.certificateType ?? '');
  if (type !== 'DEVELOPMENT' && type !== 'IOS_DEVELOPMENT') return false;
  const label = `${a.name ?? ''} ${a.displayName ?? ''}`;
  return /created via api/i.test(label);
}

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function token(keyId, issuer, pem) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }));
  const body = b64url(JSON.stringify({ iss: issuer, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' }));
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64url(sig)}`;
}

async function main() {
  const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH } = process.env;
  if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_KEY_PATH) { console.log('Certificate clean-up skipped: the API key is not set.'); return; }
  const jwt = token(ASC_KEY_ID, ASC_ISSUER_ID, readFileSync(ASC_KEY_PATH, 'utf8'));
  const headers = { Authorization: `Bearer ${jwt}` };

  const res = await fetch(`${API}/certificates?filter[certificateType]=DEVELOPMENT,IOS_DEVELOPMENT&limit=200`, { headers });
  if (!res.ok) { console.log(`Certificate clean-up skipped: Apple answered ${res.status} to the list.`); return; }
  const certs = (await res.json()).data ?? [];
  const leftovers = certs.filter(isLeftoverCiCertificate);
  console.log(`Development certificates in the account: ${certs.length}; left by earlier builds: ${leftovers.length}.`);
  for (const c of certs) {
    if (!leftovers.includes(c)) console.log(`  kept: ${c.attributes?.name ?? '(no name)'} (${c.attributes?.certificateType})`);
  }
  let revoked = 0;
  for (const c of leftovers) {
    if (DRY) { console.log(`  would revoke: ${c.attributes?.name} (expires ${c.attributes?.expirationDate ?? '?'})`); continue; }
    const del = await fetch(`${API}/certificates/${encodeURIComponent(c.id)}`, { method: 'DELETE', headers });
    if (del.status === 204) revoked += 1;
    else console.log(`  could not revoke ${c.attributes?.name}: Apple answered ${del.status}.`);
  }
  if (!DRY) console.log(`Revoked ${revoked} leftover development certificate(s).`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.log(`Certificate clean-up skipped: ${e?.message ?? e}`); });
}
