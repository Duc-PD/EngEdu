const { test } = require('node:test');
const assert = require('node:assert/strict');
const { withRateLimit } = require('../server/rateLimit.cjs');

test('retries a short provider delay once and returns the response', async () => {
  let count = 0;
  const result = await withRateLimit('short', async () =>
    ++count === 1
      ? Response.json({ error: { details: [{ retryDelay: '0.02s' }] } }, { status: 429 })
      : new Response('ok'),
  );
  assert.equal(await result.text(), 'ok');
  assert.equal(count, 2);
});

test('does not retry a daily quota on the short generic delay sent by Gemini', async () => {
  let count = 0;
  await assert.rejects(
    withRateLimit('daily', async () => {
      count++;
      return Response.json(
        {
          error: {
            details: [
              { violations: [{ quotaId: 'RequestsPerDayPerProjectPerModel' }] },
              { retryDelay: '3s' },
            ],
          },
        },
        { status: 429 },
      );
    }),
    { status: 429, kind: 'daily', retryAfter: undefined },
  );
  assert.equal(count, 1);
});

test('honours Retry-After on subsequent requests to the same model only', async () => {
  let count = 0;
  const limited = async () => {
    count++;
    return Response.json({}, { status: 429, headers: { 'Retry-After': '120' } });
  };
  for (let i = 0; i < 2; i++)
    await assert.rejects(
      withRateLimit('limited', limited),
      (e) => e.status === 429 && e.retryAfter > 118,
    );
  assert.equal(count, 1);
  assert.equal((await withRateLimit('other', async () => new Response('ok'))).status, 200);
});
