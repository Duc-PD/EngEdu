const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const api = 'https://apikeys.googleapis.com/v2/';
const usage = 'https://serviceusage.googleapis.com/v1/';
const gemini = 'generativelanguage.googleapis.com';
const projectNumberPattern = /^[1-9]\d{0,19}$/;
const denied = (status, message) => Object.assign(new Error(message), { status });

async function google(url, token, project, payload, signal) {
  const r = await fetch(url, {
    method: payload === undefined ? 'GET' : 'POST',
    redirect: 'error',
    signal,
    headers: {
      Authorization: 'Bearer ' + token,
      ...(project && { 'x-goog-user-project': project }),
      ...(payload !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: JSON.stringify(payload),
  });
  if (!r.ok) {
    if (r.status === 403) {
      const fault = await r.json().catch(() => null);
      const disabled = fault?.error?.details?.find(
        (detail) => detail.reason === 'SERVICE_DISABLED',
      );
      if (disabled?.metadata?.service === 'serviceusage.googleapis.com')
        throw denied(
          403,
          'Hãy bật Service Usage API trong dự án Google Cloud đã chọn, đợi dịch vụ kích hoạt rồi thử kết nối lại.',
        );
      if (disabled?.metadata?.service === 'cloudresourcemanager.googleapis.com')
        throw denied(
          403,
          'Chưa bật Cloud Resource Manager API cho ứng dụng. Bạn có thể nhập số dự án (Project number) để tiếp tục.',
        );
    }
    const messages = {
      401: 'Quyền Google đã hết hạn. Hãy đăng nhập lại.',
      403: 'Google từ chối thao tác. Hãy kiểm tra quyền quản lý API Keys, Service Usage và trạng thái xác minh của dự án.',
      404: 'Không tìm thấy dự án hoặc khóa đã chọn.',
      409: 'Google đang xử lý khóa này.',
      429: 'Google đang giới hạn yêu cầu quản lý dự án. Hãy thử lại sau.',
    };
    throw denied(r.status, messages[r.status] || 'Google Cloud chưa hoàn thành yêu cầu.');
  }
  return r.json();
}
async function resolveProjectNumber(input, token, signal) {
  const reference = typeof input === 'string' ? input.trim() : '';
  if (projectNumberPattern.test(reference)) return reference;
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(reference))
    throw denied(
      400,
      'Hãy nhập Project ID hoặc Project number trong phần thông tin dự án Google Cloud.',
    );
  const project = await google(
    'https://cloudresourcemanager.googleapis.com/v1/projects/' + reference,
    token,
    null,
    undefined,
    signal,
  );
  if (
    project.projectId !== reference ||
    project.lifecycleState !== 'ACTIVE' ||
    !projectNumberPattern.test(project.projectNumber)
  )
    throw denied(400, 'Không tìm thấy dự án Google Cloud đang hoạt động với ID này.');
  return project.projectNumber;
}
async function finishOperation(base, op, token, project, signal) {
  while (!op.done) {
    if (!/^operations\/[\w.-]+$/.test(op.name))
      throw denied(502, 'Google trả về mã thao tác không hợp lệ.');
    await delay(850, undefined, { signal });
    op = await google(base + op.name, token, project, undefined, signal);
  }
  if (op.error)
    throw denied(
      400,
      'Google Cloud chưa hoàn thành thao tác. Hãy kiểm tra quyền trong dự án đã chọn.',
    );
}
async function listProjects(token, pageToken) {
  const url = new URL('https://cloudresourcemanager.googleapis.com/v3/projects:search');
  url.searchParams.set('pageSize', '100');
  if (pageToken) url.searchParams.set('pageToken', pageToken);
  const data = await google(url, token, null, undefined, AbortSignal.timeout(15000));
  return {
    projects: (data.projects ?? [])
      .filter((p) => p.state === 'ACTIVE' && /^projects\/\d+$/.test(p.name))
      .map((p) => ({
        number: p.name.slice(9),
        label: p.displayName || p.projectId,
        id: p.projectId,
      })),
    next: data.nextPageToken,
  };
}
async function studentKey({ token, sub, clientId, project, create, signal }) {
  if (!projectNumberPattern.test(project))
    throw denied(400, 'Hãy chọn dự án hoặc nhập số dự án Google Cloud.');
  const parent = 'projects/' + project;
  const keys = parent + '/locations/global/keys';
  const id =
    'engedu-' +
    createHash('sha256')
      .update(clientId + '\0' + sub)
      .digest('hex')
      .slice(0, 32);
  const resource = keys + '/' + id;
  if (create) {
    const required = ['apikeys.googleapis.com', gemini];
    const states = await Promise.all(
      required.map((service) =>
        google(usage + parent + '/services/' + service, token, project, undefined, signal),
      ),
    );
    const missing = required.filter((_, i) => states[i].state !== 'ENABLED');
    if (missing.length)
      await finishOperation(
        usage,
        await google(
          usage + parent + '/services:batchEnable',
          token,
          project,
          { serviceIds: missing },
          signal,
        ),
        token,
        project,
        signal,
      );
  }
  const get = () => google(api + resource, token, project, undefined, signal);
  let key;
  try {
    key = await get();
  } catch (e) {
    if (!create || e.status !== 404) throw e;
    try {
      const op = await google(
        api + keys + '?keyId=' + id,
        token,
        project,
        { displayName: 'EngEdu', restrictions: { apiTargets: [{ service: gemini }] } },
        signal,
      );
      await finishOperation(api, op, token, project, signal);
    } catch (createError) {
      if (createError.status !== 409) throw createError;
    }
    // Another login may have started creation of the same deterministic key.
    for (let i = 0; ; i++) {
      try {
        key = await get();
        break;
      } catch (e) {
        if (e.status !== 404 || i >= 8) throw e;
        await delay(1000, undefined, { signal });
      }
    }
  }
  const targets = key.restrictions?.apiTargets;
  if (key.deleteTime || targets?.length !== 1 || targets[0].service !== gemini)
    throw denied(
      409,
      'Khóa EngEdu hiện tại cần được giới hạn cho Generative Language API trong dự án này.',
    );
  const result = await google(api + resource + '/keyString', token, project, undefined, signal);
  if (typeof result.keyString !== 'string' || !result.keyString)
    throw denied(502, 'Google chưa trả về khóa cho dự án.');
  return result.keyString;
}
module.exports = { studentKey, listProjects, resolveProjectNumber, denied };
