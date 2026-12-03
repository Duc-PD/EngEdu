const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, createHash } = require('node:crypto');
const { studentKey, listProjects, denied } = require('./student-key.cjs');
const prefix = '/engedu-api/v1/auth';
const scope = 'https://www.googleapis.com/auth/cloud-platform';
const minute = 60000;
const random = () => randomBytes(32).toString('base64url');
const hash = (value) => createHash('sha256').update(value).digest('base64url');
const sessions = new Map(),
  flows = new Map(),
  devices = new Map();
const dir = () => process.env.ENGEDU_AUTH_DIR || path.join(__dirname, '../.engedu-auth');
const origin = () => new URL(process.env.ENGEDU_PUBLIC_ORIGIN || 'http://127.0.0.1:8082').origin;
const callback = () => origin() + prefix + '/callback';
function config() {
  let web = {};
  try {
    web = JSON.parse(fs.readFileSync(path.join(dir(), 'google-client.json'), 'utf8')).web || {};
  } catch (e) {
    if (e.code !== 'ENOENT') throw denied(503, 'Tệp cấu hình OAuth Web của EngEdu không hợp lệ.');
  }
  const id = process.env.GOOGLE_OAUTH_CLIENT_ID || web.client_id,
    secret = process.env.GOOGLE_OAUTH_CLIENT_SECRET || web.client_secret;
  if (!id || !secret) throw denied(503, 'Quản trị viên cần cấu hình Google OAuth Web cho EngEdu.');
  if (
    !/^https:\/\//.test(origin()) &&
    !['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin()).hostname)
  )
    throw denied(503, 'Máy chủ đăng nhập Google cần dùng HTTPS.');
  return { id, secret };
}
function expired(map, id) {
  const item = map.get(id);
  if (item && item.until > Date.now()) return item;
  map.delete(id);
}
const sweep = setInterval(() => {
  for (const map of [sessions, flows, devices]) for (const k of map.keys()) expired(map, k);
  for (const s of sessions.values()) if (s.grantUntil < Date.now()) delete s.grant;
}, minute);
sweep.unref();
function cookie(req, name) {
  return (req.headers.cookie || '')
    .split(/;\s*/)
    .find((v) => v.startsWith(name + '='))
    ?.slice(name.length + 1);
}
function setCookie(res, name, value, age) {
  const flags =
    '; HttpOnly; SameSite=Lax; Path=/engedu-api/v1; Max-Age=' +
    age +
    (origin().startsWith('https:') ? '; Secure' : '');
  res.appendHeader('Set-Cookie', name + '=' + value + flags);
}
function session(req) {
  const bearer = req.headers.authorization;
  const token = bearer?.startsWith('Bearer ') ? bearer.slice(7) : cookie(req, 'engedu_session');
  return token && expired(sessions, hash(token));
}
function view(s) {
  return {
    user: { id: s.sub, email: s.email },
    ready: !!s.key,
    project: s.project || '',
    canProvision: !!s.grant && s.grantUntil > Date.now(),
  };
}
function respond(res, status, body, type = 'application/json') {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}
const redirect = (res, url) => {
  res.writeHead(303, {
    Location: url,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  });
  res.end();
};
async function jsonBody(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > 4096) throw denied(413, 'Yêu cầu quá lớn.');
    chunks.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString() || '{}') ?? {};
  } catch {
    throw denied(400, 'Yêu cầu không hợp lệ.');
  }
}
function projectFile(sub) {
  return path.join(dir(), 'projects', hash(sub) + '.txt');
}
function remember(sub, project) {
  const file = projectFile(sub);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = file + '.' + random();
  fs.writeFileSync(temp, project, { mode: 0o600 });
  fs.renameSync(temp, file);
}
function previous(sub) {
  try {
    return fs.readFileSync(projectFile(sub), 'utf8');
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    return '';
  }
}
async function identify(code, flow, client) {
  const signal = AbortSignal.timeout(20000);
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    redirect: 'error',
    signal,
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: client.id,
      client_secret: client.secret,
      redirect_uri: callback(),
      code_verifier: flow.verifier,
    }),
  });
  if (!response.ok) throw denied(401, 'Google chưa xác nhận phiên đăng nhập. Hãy đăng nhập lại.');
  const result = await response.json();
  if (typeof result.access_token !== 'string' || !result.access_token)
    throw denied(401, 'Phiên Google không hợp lệ.');
  // Identity comes directly from Google using the access token exchanged by this server.
  const identity = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    signal,
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + result.access_token },
  });
  if (!identity.ok) throw denied(401, 'Không xác minh được tài khoản Google.');
  const user = await identity.json();
  if (
    typeof user.sub !== 'string' ||
    !user.sub ||
    typeof user.email !== 'string' ||
    user.email_verified !== true
  )
    throw denied(401, 'Cần một tài khoản Google có email đã xác minh.');
  return {
    sub: user.sub,
    email: user.email,
    grant: (result.scope || '').split(' ').includes(scope) ? result.access_token : undefined,
    grantUntil: Date.now() + Math.min(10 * minute, Number(result.expires_in || 0) * 1000),
    until: Date.now() + 12 * 60 * minute,
  };
}
function issue(s) {
  const token = random();
  sessions.set(hash(token), s);
  return token;
}
async function auth(req, res, route) {
  const url = new URL(req.url, origin());
  const method = req.method;
  if (route === '/auth/session' && method === 'GET') {
    const active = session(req);
    if (active) return respond(res, 200, view(active));
    let setup = '';
    try {
      config();
    } catch (e) {
      setup = e.message;
    }
    return respond(res, 200, { user: null, setup, callback: callback() });
  }
  if (route === '/auth/device' && method === 'POST') {
    config();
    const id = random(),
      proof = random();
    devices.set(id, { proof: hash(proof), until: Date.now() + 10 * minute, tries: 0 });
    return respond(res, 200, { id, proof, url: origin() + prefix + '/login?device=' + id });
  }
  if (route === '/auth/exchange' && method === 'POST') {
    const { id, proof, code } = await jsonBody(req),
      d = expired(devices, id);
    if (!d || typeof proof !== 'string' || d.proof !== hash(proof))
      throw denied(401, 'Phiên kết nối thiết bị không hợp lệ.');
    if (++d.tries > 5) {
      devices.delete(id);
      throw denied(401, 'Hãy đăng nhập lại để nhận mã mới.');
    }
    if (!d.account || typeof code !== 'string' || d.code !== code.toUpperCase().trim())
      throw denied(400, 'Mã xác nhận trên trình duyệt chưa đúng.');
    devices.delete(id);
    return respond(res, 200, { ...view(d.account), token: issue(d.account) });
  }
  if (route === '/auth/login' && method === 'GET') {
    const client = config(),
      device = url.searchParams.get('device');
    if (device && !expired(devices, device))
      throw denied(400, 'Phiên kết nối thiết bị đã hết hạn.');
    const state = random(),
      verifier = random();
    flows.set(state, { verifier, device, until: Date.now() + 10 * minute });
    setCookie(res, 'engedu_login', state, 600);
    const to = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    to.search = new URLSearchParams({
      client_id: client.id,
      redirect_uri: callback(),
      response_type: 'code',
      scope: 'openid email ' + scope,
      state,
      code_challenge: hash(verifier),
      code_challenge_method: 'S256',
      access_type: 'online',
      prompt: 'select_account',
    }).toString();
    return redirect(res, to.href);
  }
  if (route === '/auth/callback' && method === 'GET') {
    const state = url.searchParams.get('state'),
      flow = expired(flows, state);
    if (!flow || state !== cookie(req, 'engedu_login'))
      throw denied(400, 'Phiên đăng nhập đã hết hạn. Hãy mở EngEdu và thử lại.');
    flows.delete(state);
    setCookie(res, 'engedu_login', '', 0);
    const code = url.searchParams.get('code');
    if (!code)
      return respond(
        res,
        403,
        'Bạn có thể quay lại EngEdu và đăng nhập khi sẵn sàng.',
        'text/plain; charset=utf-8',
      );
    const client = config(),
      s = await identify(code, flow, client);
    s.project = previous(s.sub);
    if (s.project && s.grant) {
      try {
        s.key = await studentKey({
          token: s.grant,
          sub: s.sub,
          clientId: client.id,
          project: s.project,
          create: false,
          signal: AbortSignal.timeout(15000),
        });
        delete s.grant;
      } catch {
        /* The student can reconnect or choose a different project after signing in. */
      }
    }
    if (flow.device) {
      const d = expired(devices, flow.device);
      if (!d) throw denied(400, 'Phiên kết nối điện thoại đã hết hạn.');
      d.account = s;
      d.code = randomBytes(4).toString('hex').toUpperCase();
      d.until = Date.now() + 3 * minute;
      return respond(
        res,
        200,
        'Quay lại ứng dụng EngEdu và nhập mã ' + d.code + '. Mã có hiệu lực 3 phút.',
        'text/plain; charset=utf-8',
      );
    }
    const old = cookie(req, 'engedu_session');
    if (old) sessions.delete(hash(old));
    setCookie(res, 'engedu_session', issue(s), 12 * 3600);
    return redirect(res, origin() + '/');
  }
  const s = session(req);
  if (!s || req.headers['x-engedu-user'] !== s.sub)
    throw denied(401, 'Hãy đăng nhập Google để tiếp tục.');
  if (route === '/auth/logout' && method === 'POST') {
    const token = req.headers.authorization?.slice(7) || cookie(req, 'engedu_session');
    if (token) sessions.delete(hash(token));
    delete s.grant;
    delete s.key;
    s.until = 0;
    setCookie(res, 'engedu_session', '', 0);
    return respond(res, 200, { user: null });
  }
  if (!s.grant || s.grantUntil <= Date.now())
    throw denied(403, 'Hãy đăng nhập lại và đồng ý cấp quyền Google Cloud để kết nối dự án.');
  if (route === '/auth/projects' && method === 'GET')
    return respond(res, 200, await listProjects(s.grant, url.searchParams.get('pageToken')));
  if (route === '/auth/provision' && method === 'POST') {
    const { project } = await jsonBody(req);
    if (typeof project !== 'string' || !/^[1-9]\d{0,19}$/.test(project))
      throw denied(400, 'Số dự án không hợp lệ.');
    if (s.busy) throw denied(409, 'Đang kết nối dự án của bạn.');
    s.busy = true;
    try {
      const key = await studentKey({
        token: s.grant,
        sub: s.sub,
        clientId: config().id,
        project,
        create: true,
        signal: AbortSignal.timeout(90000),
      });
      if (s.until <= Date.now()) throw denied(401, 'Phiên học đã kết thúc.');
      remember(s.sub, project);
      s.key = key;
      s.project = project;
      delete s.grant;
      return respond(res, 200, view(s));
    } finally {
      s.busy = false;
    }
  }
  throw denied(404, 'Không tìm thấy chức năng này.');
}
module.exports = { auth, session, origin, prefix };
