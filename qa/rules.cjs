'use strict';
// Account isolation against the repository's production rules, on the emulator.
const assert = require('node:assert/strict'), { randomUUID } = require('node:crypto');
const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-gamehub/databases/(default)/documents';
async function account() {
  const res = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: randomUUID() + '@example.test', password: randomUUID(), returnSecureToken: true }),
  });
  const { idToken, localId } = await res.json();
  return { token: idToken, uid: localId };
}
const value = (v) => Array.isArray(v) ? { arrayValue: { values: v.map(value) } }
  : typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v };
const fields = (data) => ({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, value(v)])) });
async function call(method, path, token, body) {
  const res = await fetch(DOCS + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: body && JSON.stringify(body),
  });
  return res.status;
}
const query = (collectionId, field, op, v) => ({ structuredQuery: { from: [{ collectionId }], where: { fieldFilter: { field: { fieldPath: field }, op, value: value(v) } } } });

(async () => {
  const [a, b] = [await account(), await account()];
  const zero = (uid) => ({ uid, username: 'p', totalGames: 0, wins: 0, losses: 0, draws: 0, points: 0 });
  let checks = 0;
  const expect = async (status, label, ...args) => {
    assert.equal(await call(...args), status, label);
    checks += 1;
    console.log('ok', label);
  };
  await expect(403, 'cannot create a profile with invented statistics', 'PATCH', '/players/' + a.uid, a.token, fields({ ...zero(a.uid), wins: 9 }));
  await expect(200, 'can create own zeroed profile', 'PATCH', '/players/' + a.uid, a.token, fields(zero(a.uid)));
  await expect(403, 'cannot create a profile for another account', 'PATCH', '/players/' + b.uid, a.token, fields(zero(b.uid)));
  await expect(200, 'owner reads own profile', 'GET', '/players/' + a.uid, a.token);
  await expect(403, 'another account cannot read it', 'GET', '/players/' + a.uid, b.token);
  await expect(403, 'signed out cannot read it', 'GET', '/players/' + a.uid);
  await expect(200, 'owner can rename', 'PATCH', '/players/' + a.uid + '?updateMask.fieldPaths=username', a.token, fields({ username: 'new' }));
  for (const field of ['wins', 'points', 'totalGames'])
    await expect(403, 'owner cannot write ' + field, 'PATCH', '/players/' + a.uid + '?updateMask.fieldPaths=' + field, a.token, fields({ [field]: 99 }));
  await expect(403, 'owner cannot delete the profile', 'DELETE', '/players/' + a.uid, a.token);
  await expect(403, 'players cannot be listed', 'GET', '/players', a.token);

  await expect(200, 'server-side seed of a match', 'PATCH', '/matches/' + a.uid, 'owner', fields({ playerUids: [a.uid], result: 'win' }));
  await expect(200, 'participant reads the match', 'GET', '/matches/' + a.uid, a.token);
  await expect(403, 'outsider cannot read the match', 'GET', '/matches/' + a.uid, b.token);
  await expect(403, 'participant cannot edit the match', 'PATCH', '/matches/' + a.uid, a.token, fields({ result: 'draw' }));
  await expect(200, 'own match history query', 'POST', ':runQuery', a.token, query('matches', 'playerUids', 'ARRAY_CONTAINS', a.uid));
  await expect(403, 'cannot query another history', 'POST', ':runQuery', b.token, query('matches', 'playerUids', 'ARRAY_CONTAINS', a.uid));

  for (const name of ['hubProfiles', 'hubEdges', 'hubHandles', 'xoProgress', 'xoLoginNames', 'hubSeasons']) {
    await call('PATCH', '/' + name + '/' + a.uid, 'owner', fields({ uid: a.uid }));
    await expect(403, 'browser cannot read ' + name, 'GET', '/' + name + '/' + a.uid, a.token);
  }
  await call('PATCH', '/hubRestrictions/' + a.uid, 'owner', fields({ uid: a.uid }));
  await expect(403, 'restricted account loses access', 'GET', '/players/' + a.uid, a.token);
  console.log('Firestore rules: ' + checks + ' isolation checks passed');
})().catch((error) => { console.error(error); process.exitCode = 1; });
