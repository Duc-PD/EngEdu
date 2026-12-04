const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { middleware } = require('../server/ai.cjs');

test('Google consent, project selection, unique learner keys, reuse, isolation and logout', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engedu-auth-test-'));
  const server = http.createServer((req, res) =>
    middleware(req, res, () => res.writeHead(404).end()),
  );
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port,
    base = origin + '/engedu-api/v1';
  const before = {};
  for (const [k, v] of Object.entries({
    ENGEDU_AUTH_DIR: dir,
    ENGEDU_PUBLIC_ORIGIN: origin,
    GOOGLE_OAUTH_CLIENT_ID: 'test-client',
    GOOGLE_OAUTH_CLIENT_SECRET: 'test-secret',
  })) {
    before[k] = process.env[k];
    process.env[k] = v;
  }
  t.after(async () => {
    await new Promise((r) => server.close(r));
    for (const [k, v] of Object.entries(before)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const localFetch = globalThis.fetch;
  const resources = new Map(),
    calls = [],
    enabled = new Set();
  let identified = 'a';
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    const url = new URL(input);
    const body =
      options.body && (typeof options.body === 'string' ? JSON.parse(options.body) : options.body);
    const token = options.headers?.Authorization?.replace(/^Bearer /, '');
    if (url.host === 'oauth2.googleapis.com') {
      assert.equal(body.get('client_secret'), 'test-secret');
      assert.ok(body.get('code_verifier'));
      return Response.json({
        access_token: 'access-' + identified,
        scope: 'openid email https://www.googleapis.com/auth/cloud-platform',
        expires_in: 3600,
      });
    }
    if (url.host === 'openidconnect.googleapis.com')
      return Response.json({
        sub: identified,
        email: identified + '@example.test',
        email_verified: true,
      });
    if (
      url.host === 'cloudresourcemanager.googleapis.com' &&
      url.pathname === '/v1/projects/test-a'
    ) {
      assert.equal(token, 'access-a');
      return Response.json({ projectId: 'test-a', projectNumber: '100', lifecycleState: 'ACTIVE' });
    }
    if (
      url.host === 'cloudresourcemanager.googleapis.com' &&
      url.pathname === '/v3/projects:search'
    )
      return Response.json({
        projects: [
          { name: 'projects/100', state: 'ACTIVE', projectId: 'test-a', displayName: 'Practice' },
        ],
      });
    if (url.host === 'serviceusage.googleapis.com') {
      if (url.pathname.endsWith('services:batchEnable')) {
        assert.deepEqual(body.serviceIds, [
          'apikeys.googleapis.com',
          'generativelanguage.googleapis.com',
        ]);
        body.serviceIds.forEach((service) => enabled.add(service));
        return Response.json({ name: 'operations/enable-test' });
      }
      if (url.pathname === '/v1/operations/enable-test') return Response.json({ done: true });
      return Response.json({
        state: enabled.has(url.pathname.split('/').pop()) ? 'ENABLED' : 'DISABLED',
      });
    }
    if (url.host === 'apikeys.googleapis.com') {
      if (options.method === 'POST') {
        assert.deepEqual(body.restrictions, {
          apiTargets: [{ service: 'generativelanguage.googleapis.com' }],
        });
        const resource = url.pathname + '/' + url.searchParams.get('keyId');
        assert.ok(!resources.has(resource));
        resources.set(resource, { token, restrictions: body.restrictions });
        return Response.json({ done: true });
      }
      const record = resources.get(url.pathname.replace(/\/keyString$/, ''));
      if (!record) return Response.json({}, { status: 404 });
      assert.equal(record.token, token);
      return Response.json(
        url.pathname.endsWith('/keyString') ? { keyString: 'gemini-' + token } : record,
      );
    }
    if (url.host === 'generativelanguage.googleapis.com') {
      calls.push(options.headers['x-goog-api-key']);
      return Response.json({ candidates: [{ content: { parts: [{ text: '{}' }] } }] });
    }
    throw Error('Unexpected upstream');
  });
  const req = (route, body, cookie, extra = {}) =>
    localFetch(base + route, {
      method: body === undefined ? 'GET' : 'POST',
      redirect: 'manual',
      headers: {
        ...(cookie && { cookie }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...extra,
      },
      body: JSON.stringify(body),
    });
  async function googleLogin(id, device = '') {
    identified = id;
    const start = await req('/auth/login' + device);
    const google = new URL(start.headers.get('location'));
    assert.equal(google.origin, 'https://accounts.google.com');
    assert.equal(google.searchParams.get('code_challenge_method'), 'S256');
    const route = '/auth/callback?code=abc&state=' + google.searchParams.get('state');
    assert.equal((await req(route)).status, 400);
    return req(route, undefined, start.headers.getSetCookie()[0].split(';')[0]);
  }
  async function login(id) {
    const callback = await googleLogin(id);
    assert.equal(callback.status, 303);
    return callback.headers
      .getSetCookie()
      .find((h) => h.startsWith('engedu_session='))
      .split(';')[0];
  }
  const ai = (cookie, sub) =>
    req('/chat/completions', { messages: [{ role: 'user', content: 'Practice' }] }, cookie, {
      'X-EngEdu-User': sub,
    });
  assert.equal((await ai('', 'a')).status, 401);
  const a = await login('a');
  assert.equal((await ai(a, 'a')).status, 424);
  const headerA = { 'X-EngEdu-User': 'a' },
    headerB = { 'X-EngEdu-User': 'b' };
  assert.equal((await req('/auth/provision', { project: '100' }, a, headerB)).status, 401);
  assert.equal(
    (await (await req('/auth/projects', undefined, a, headerA)).json()).projects[0].number,
    '100',
  );
  assert.equal((await req('/auth/provision', { project: 'bad project' }, a, headerA)).status, 400);
  const byId = await (await req('/auth/provision', { project: ' test-a ' }, a, headerA)).json();
  assert.equal(byId.ready, true);
  assert.equal(byId.project, '100');
  const b = await login('b');
  assert.equal(
    (await (await req('/auth/provision', { project: '100' }, b, headerB)).json()).ready,
    true,
  );
  assert.equal(resources.size, 2);
  assert.equal((await ai(a, 'b')).status, 401);
  assert.equal((await ai(a, 'a')).status, 200);
  assert.equal((await ai(b, 'b')).status, 200);
  assert.deepEqual(calls, ['gemini-access-a', 'gemini-access-b']);
  await req('/auth/logout', {}, a, headerA);
  assert.equal((await ai(a, 'a')).status, 401);
  const again = await login('a');
  const state = await (await req('/auth/session', undefined, again)).json();
  assert.equal(state.ready, true);
  assert.ok(!JSON.stringify(state).includes('gemini-access'));
  assert.equal(resources.size, 2);
  const device = await (await req('/auth/device', {})).json();
  const page = await googleLogin('b', '?device=' + device.id);
  const match = (await page.text()).match(/[A-F0-9]{8}/);
  assert.ok(match);
  assert.equal(
    (await req('/auth/exchange', { ...device, proof: 'incorrect', code: match[0] })).status,
    401,
  );
  const paired = await (await req('/auth/exchange', { ...device, code: match[0] })).json();
  assert.ok(paired.token);
  assert.equal(paired.user.id, 'b');
  assert.equal((await req('/auth/exchange', { ...device, code: match[0] })).status, 401);
});
