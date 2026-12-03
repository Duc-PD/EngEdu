const { setTimeout: delay } = require('node:timers/promises');

const cooldowns = new Map();
async function readLimit(response) {
  const body = await response.json().catch(() => ({}));
  const error = body?.error ?? {};
  const details = Array.isArray(error.details) ? error.details : [];
  const violations = details.flatMap((d) => d.violations ?? []);
  const daily = violations.some((v) => /perday|per_day/i.test(v.quotaId + ' ' + v.quotaMetric));
  const exhausted =
    error.code === 'insufficient_quota' || violations.some((v) => String(v.quotaValue) === '0');
  const header = response.headers.get('retry-after');
  let seconds;
  if (header) {
    seconds = /^\d+(?:\.\d+)?$/.test(header)
      ? Number(header)
      : (Date.parse(header) - Date.now()) / 1000;
  }
  if (!Number.isFinite(seconds) && !daily && !exhausted) {
    const retry = details.find((d) => /^\d+(?:\.\d+)?s$/.test(d.retryDelay));
    if (retry) seconds = parseFloat(retry.retryDelay);
  }
  return {
    kind: exhausted ? 'quota' : daily ? 'daily' : 'rate',
    until:
      seconds >= 0 && Number.isFinite(seconds)
        ? Date.now() + Math.max(1, Math.ceil(seconds)) * 1000
        : 0,
  };
}
function limited(limit) {
  return Object.assign(new Error('AI rate limit'), {
    status: 429,
    kind: limit.kind,
    retryAfter: limit.until ? Math.max(1, Math.ceil((limit.until - Date.now()) / 1000)) : undefined,
  });
}

// Wait once for a short provider-specified window. Daily limits require a later request.
async function withRateLimit(scope, send, signal) {
  for (let attempt = 0; ; attempt++) {
    const active = cooldowns.get(scope);
    if (active?.until > Date.now()) throw limited(active);
    cooldowns.delete(scope);
    signal?.throwIfAborted();
    const response = await send();
    if (response.status !== 429) return response;
    const limit = await readLimit(response);
    const existing = cooldowns.get(scope);
    if (existing && existing.until > limit.until) throw limited(existing);
    if (limit.until) cooldowns.set(scope, limit);
    const wait = limit.until - Date.now();
    if (attempt || limit.kind !== 'rate' || wait <= 0 || wait > 65000) throw limited(limit);
    await delay(wait, undefined, { signal });
  }
}
module.exports = { withRateLimit };
