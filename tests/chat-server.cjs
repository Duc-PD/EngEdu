const { test } = require('node:test');
const assert = require('node:assert/strict');
const { conversation } = require('../server/conversation.cjs');
const { geminiRequest } = require('../server/ai.cjs');

test('Chat and Grammar select the requested voice and keep delivery directions outside the script', async (t) => {
  const requests = [];
  const configured = process.env.GEMINI_TTS_MODEL;
  delete process.env.GEMINI_TTS_MODEL;
  t.after(() => {
    if (configured !== undefined) process.env.GEMINI_TTS_MODEL = configured;
  });
  const wave = Buffer.from(
    '524946462600000057415645666d74201000000001000100c05d000080bb00000200100064617461020000000102',
    'hex',
  );
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    requests.push(JSON.parse(init.body));
    if (_url.endsWith('/interactions'))
      return Response.json({
        status: 'completed',
        steps: [
          {
            type: 'model_output',
            content: [{ type: 'audio', mime_type: 'audio/wav', data: wave.toString('base64') }],
          },
        ],
      });
    return Response.json({
      candidates: [
        {
          finishReason: 'STOP',
          content: { parts: [{ inlineData: { mimeType: 'audio/l16;rate=24000', data: 'AQI=' } }] },
        },
      ],
    });
  });
  const script = 'Ah, I see. Which part did you enjoy most?';
  for (const extra of [{ voiceProfile: 'echo-en-GB' }, {}]) {
    const [format, samples] = await geminiRequest(
      '/audio/speech',
      Buffer.from(JSON.stringify({ input: script, cast: [], ...extra })),
      'application/json',
      'test',
      undefined,
    );
    assert.equal(format, 'application/octet-stream');
    assert.deepEqual([...samples], [1, 2]);
  }
  assert.equal(requests[0].generation_config.speech_config[0].voice, 'en-gb-assistant-1');
  assert.equal(requests[0].input[0].content[0].text, script);
  assert.equal(requests[0].store, false);
  assert.equal(
    requests[1].generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,
    'Kore',
  );
  assert.ok(requests[1].contents[0].parts[0].text.endsWith(script));
  const instructions = 'Say the headword once as a verb.';
  for (const [profile, voice] of [
    ['grammar-en-GB', 'en-gb-assistant-1'],
    ['grammar-en-US', 'Sulafat'],
  ]) {
    const [, samples] = await geminiRequest(
      '/audio/speech',
      Buffer.from(JSON.stringify({ input: 'record', voiceProfile: profile, instructions })),
      'application/json',
      'test',
    );
    assert.deepEqual([...samples], [1, 2]);
    const last = requests.at(-1);
    const content = last.input[0].content[0];
    assert.equal(content.text, 'record');
    assert.equal(content.annotations[0].style, instructions);
    assert.equal(last.generation_config.speech_config[0].voice, voice);
  }
  wave.writeUInt32LE(16000, 24);
  await assert.rejects(
    geminiRequest(
      '/audio/speech',
      Buffer.from(JSON.stringify({ input: script, voiceProfile: 'echo-en-GB' })),
      'application/json',
      'test',
    ),
    { status: 502 },
  );
});

async function recording(history = [], bytes = [1, 2]) {
  const form = new FormData();
  form.set('context', JSON.stringify({ topic: 'Travel', history }));
  form.set('file', new Blob([Uint8Array.from(bytes)], { type: 'audio/wav' }), 'practice.wav');
  const req = new Response(form);
  return [Buffer.from(await req.arrayBuffer()), req.headers.get('content-type')];
}
const reply = {
  hearing: 'clear',
  transcript: 'No.',
  reply_en: 'Got it.',
  translation_vi: 'Mình hiểu rồi.',
  grammar_tip: null,
  missing_detail: '',
};

test('sends audio and conversation context together and accepts a clear one-word answer', async () => {
  const history = [
    { role: 'assistant', content: 'Did you go?', hearing: 'partial', fragment: 'I wanted to go' },
  ];
  const args = await recording(history);
  const result = await conversation(
    ...args,
    'test',
    null,
    undefined,
    async (_model, _system, parts) => {
      assert.deepEqual(JSON.parse(parts[0].text).history, history);
      assert.deepEqual(parts[1].inlineData, { mimeType: 'audio/wav', data: 'AQI=' });
      return [{ text: JSON.stringify(reply) }];
    },
  );
  assert.equal(result.hearing, 'clear');
  assert.equal(result.transcript, 'No.');
});
test('an unheard turn discards guessed words; a missing detail keeps only the fragment and no correction', async () => {
  const args = await recording();
  const fake = (data) => async () => [{ text: JSON.stringify({ ...reply, ...data }) }];
  const unclear = await conversation(
    ...args,
    'test',
    null,
    undefined,
    fake({ hearing: 'unclear', transcript: 'imagined words' }),
  );
  assert.equal(unclear.transcript, '');
  assert.match(unclear.reply_en, /again/);
  const partial = await conversation(
    ...args,
    'test',
    null,
    undefined,
    fake({
      missing_detail: 'destination',
      transcript: 'I went to',
      reply_en: 'Where did you go?',
      grammar_tip: 'Unreliable correction',
    }),
  );
  assert.equal(partial.hearing, 'partial');
  assert.equal(partial.grammar_tip, null);
  assert.equal(partial.transcript, 'I went to');
});
test('a digitally silent browser recording gets a repeat prompt without a provider request', async () => {
  const args = await recording(
    [{ role: 'assistant', hearing: 'unclear', content: 'Could you repeat that?' }],
    [],
  );
  const result = await conversation(...args, 'test', null, undefined, () =>
    assert.fail('unexpected API call'),
  );
  assert.equal(result.hearing, 'unclear');
  assert.match(result.reply_en, /mic/i);
});
test('OpenAI fallback distinguishes an uncertain segment from dependable words and an upstream error', async (t) => {
  const args = await recording();
  let requests = 0;
  const mock = t.mock.method(globalThis, 'fetch', async (url, opts) => {
    requests++;
    if (url.endsWith('/audio/transcriptions')) {
      assert.equal(opts.body.get('response_format'), 'verbose_json');
      return Response.json({
        segments: [
          { text: 'I need a ticket to', avg_logprob: -0.2, no_speech_prob: 0.1 },
          { text: 'an uncertain place', avg_logprob: -1.4, no_speech_prob: 0.1 },
        ],
      });
    }
    const context = JSON.parse(JSON.parse(opts.body).messages[1].content);
    assert.equal(context.recognized, 'I need a ticket to');
    assert.equal(context.missingSpeech, true);
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              ...reply,
              hearing: 'partial',
              reply_en: 'Which destination?',
            }),
          },
        },
      ],
    });
  });
  const result = await conversation(...args, null, 'test');
  assert.equal(requests, 2);
  assert.equal(result.hearing, 'partial');
  assert.equal(result.transcript, 'I need a ticket to');
  mock.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  await assert.rejects(conversation(...args, null, 'test'), { status: 429 });
});
