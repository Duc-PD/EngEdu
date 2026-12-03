const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { setTimeout: delay } = require('node:timers/promises');
const { conversation } = require('./conversation.cjs');
const { withRateLimit } = require('./rateLimit.cjs');

const prefix = '/engedu-api/v1';
const routes = new Set([
  '/chat/completions',
  '/chat/turn',
  '/audio/speech',
  '/audio/transcriptions',
]);
const voices = ['Kore', 'Puck', 'Aoede'];
let savedKey;
function geminiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (savedKey) return savedKey;
  const file = path.join(__dirname, '../.engedu-key.dpapi');
  if (process.platform !== 'win32' || !fs.existsSync(file)) return '';
  savedKey = execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $hex=[Console]::In.ReadToEnd().Trim(); $cipher=New-Object byte[] ($hex.Length/2); for($i=0;$i -lt $cipher.Length;$i++){$cipher[$i]=[Convert]::ToByte($hex.Substring(2*$i,2),16)}; $bytes=[Security.Cryptography.ProtectedData]::Unprotect($cipher,$null,'CurrentUser'); [Text.Encoding]::Unicode.GetString($bytes)",
    ],
    {
      input: fs.readFileSync(file),
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
    },
  ).trim();
  return savedKey;
}
function fail(status) {
  return Object.assign(new Error('AI request failed'), { status });
}
const reply = (res, code, type, data) =>
  res
    .writeHead(code, {
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    .end(data);
async function readBody(req, max) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) throw fail(413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
const jsonType = 'application/json';
async function geminiRequest(route, body, contentType, key, signal) {
  const config = {};
  let system, parts;
  let model = process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite';
  if (route === '/audio/transcriptions') {
    const form = await new Response(body, { headers: { 'Content-Type': contentType } }).formData();
    const file = form.get('file');
    if (!file?.size || typeof file.arrayBuffer !== 'function') throw fail(400);
    system =
      'Transcribe only the English speech in the recording verbatim. Preserve grammatical errors, false starts and repetitions. Return empty text for silence.';
    parts = [
      {
        inlineData: {
          mimeType: file.type.split(';')[0] || 'audio/mp4',
          data: Buffer.from(await file.arrayBuffer()).toString('base64'),
        },
      },
    ];
  } else {
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      throw fail(400);
    }
    if (route === '/audio/speech') {
      if (typeof data.input !== 'string' || !data.input.trim() || data.input.length > 4200)
        throw fail(400);
      const grammar = ['grammar-en-GB', 'grammar-en-US'].includes(data.voiceProfile);
      if ((grammar || data.voiceProfile === 'echo-en-GB') && !data.cast?.length) {
        const speechModel = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts';
        if (/^gemini-3\.8-flash(?:-lite)?-tts$/.test(speechModel)) {
          const voice = data.voiceProfile === 'grammar-en-US' ? 'Sulafat' : 'en-gb-assistant-1';
          const style = grammar
            ? String(data.instructions || 'Read the supplied English naturally.').slice(0, 1500)
            : 'Relaxed, warm one-to-one conversation. Let contractions flow and ask the question with genuine curiosity.';
          return singleVoiceSpeech(data.input, voice, style, speechModel, key, signal);
        }
      }
      model = process.env.GEMINI_TTS_MODEL || 'gemini-3.1-flash-tts-preview';
      const cast = Array.isArray(data.cast)
        ? data.cast
            .filter((s) => typeof s === 'string' && /^[A-Za-z][A-Za-z '-]{0,39}$/.test(s))
            .slice(0, 3)
        : [];
      const configFor = (voiceName) => ({ prebuiltVoiceConfig: { voiceName } });
      // The native multi-speaker configuration accepts two speakers per request.
      const present = cast.filter((s) =>
        data.input.split('\n').some((line) => line.startsWith(s + ':')),
      );
      config.responseModalities = ['AUDIO'];
      config.speechConfig =
        present.length === 2
          ? {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: present.map((speaker) => ({
                  speaker,
                  voiceConfig: configFor(voices[cast.indexOf(speaker)]),
                })),
              },
            }
          : {
              voiceConfig: configFor(
                !cast.length && (grammar || data.voiceProfile === 'echo-en-GB')
                  ? 'Sulafat'
                  : voices[Math.max(0, cast.indexOf(present[0]))],
              ),
            };
      const script =
        present.length === 1
          ? data.input
              .split('\n')
              .map((line) =>
                line.startsWith(present[0] + ':')
                  ? line.slice(present[0].length + 1).trimStart()
                  : line,
              )
              .join('\n')
          : data.input;
      parts = [
        {
          text:
            String(data.instructions || '') +
            '\nPerform this exact script. Speak only the script, omitting speaker labels.\n\n' +
            script,
        },
      ];
    } else {
      const messages = data.messages;
      if (!Array.isArray(messages) || !messages.every((m) => m && typeof m.content === 'string'))
        throw fail(400);
      system = messages
        .filter((m) => m.role === 'system')
        .map((m) => m.content)
        .join('\n');
      parts = messages.filter((m) => m.role === 'user').map((m) => ({ text: m.content }));
      if (!parts.length) throw fail(400);
      config.responseMimeType = jsonType;
    }
  }
  const output = await generateGemini(model, system, parts, config, key, signal);
  return formatOutput(route, output);
}
async function singleVoiceSpeech(text, voice, style, model, key, signal) {
  const response = await withRateLimit(
    model,
    () =>
      fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        signal,
        headers: { 'x-goog-api-key': key, 'Content-Type': jsonType },
        body: JSON.stringify({
          model,
          store: false,
          input: [
            {
              type: 'user_input',
              content: [
                {
                  type: 'text',
                  text,
                  annotations: [{ type: 'speech_metadata', style }],
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: { speech_config: [{ voice }] },
        }),
      }),
    signal,
  );
  if (!response.ok) throw fail(response.status);
  const result = await response.json();
  if (result.status !== 'completed') throw fail(502);
  const audio = (result.steps ?? [])
    .filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content ?? [])
    .filter((p) => p.type === 'audio');
  if (!audio.length) throw fail(502);
  return [
    'application/octet-stream',
    Buffer.concat(
      audio.map((p) => {
        if (p.mime_type !== 'audio/wav' || !p.data) throw fail(502);
        return pcmFromWave(Buffer.from(p.data, 'base64'));
      }),
    ),
  ];
}
// The playback client takes mono PCM at 24 kHz. A WAV can contain extra chunks before its audio.
function pcmFromWave(wav) {
  if (
    wav.length < 44 ||
    wav.toString('ascii', 0, 4) !== 'RIFF' ||
    wav.toString('ascii', 8, 12) !== 'WAVE'
  )
    throw fail(502);
  let validFormat = false;
  for (let offset = 12; offset + 8 <= wav.length;) {
    const kind = wav.toString('ascii', offset, offset + 4),
      size = wav.readUInt32LE(offset + 4),
      start = offset + 8;
    if (start + size > wav.length) throw fail(502);
    if (kind === 'fmt ' && size >= 16)
      validFormat =
        wav.readUInt16LE(start) === 1 &&
        wav.readUInt16LE(start + 2) === 1 &&
        wav.readUInt32LE(start + 4) === 24000 &&
        wav.readUInt16LE(start + 14) === 16;
    if (kind === 'data' && validFormat && size > 0 && size % 2 === 0)
      return wav.subarray(start, start + size);
    offset = start + size + (size % 2);
  }
  throw fail(502);
}
async function generateGemini(model, system, parts, config, key, signal) {
  const generate = () =>
    fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(model) +
        ':generateContent',
      {
        method: 'POST',
        signal,
        headers: { 'x-goog-api-key': key, 'Content-Type': jsonType },
        body: JSON.stringify({
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          contents: [{ role: 'user', parts }],
          generationConfig: config,
        }),
      },
    );
  let response = await withRateLimit(model, generate, signal);
  if (response.status === 503) {
    await response.body?.cancel();
    await delay(1500, undefined, { signal });
    response = await withRateLimit(model, generate, signal);
  }
  if (!response.ok) throw fail(response.status);
  const result = await response.json();
  const candidate = result.candidates?.[0];
  if (config.responseModalities?.includes('AUDIO') && candidate?.finishReason !== 'STOP')
    throw fail(502);
  return candidate?.content?.parts || [];
}
function formatOutput(route, output) {
  if (route === '/audio/speech') {
    const parts = output.filter((p) => !p.thought && p.inlineData).map((p) => p.inlineData);
    if (
      !parts.length ||
      parts.some(
        (p) =>
          !p.data ||
          !/^audio\/(?:l16|pcm)\b/i.test(p.mimeType) ||
          (/rate=/i.test(p.mimeType) && !/rate=24000\b/i.test(p.mimeType)),
      )
    )
      throw fail(502);
    return [
      'application/octet-stream',
      Buffer.concat(parts.map((p) => Buffer.from(p.data, 'base64'))),
    ];
  }
  const text = output
    .filter((p) => !p.thought)
    .map((p) => p.text || '')
    .join('');
  if (!text && route !== '/audio/transcriptions') throw fail(502);
  return [
    jsonType,
    JSON.stringify(
      route === '/audio/transcriptions' ? { text } : { choices: [{ message: { content: text } }] },
    ),
  ];
}
function allowed(req) {
  const ip = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
  const local = ['127.0.0.1', '::1', 'localhost'];
  const addresses = Object.values(os.networkInterfaces())
    .flat()
    .filter(Boolean)
    .map((i) => i.address);
  const host = new URL('http://' + req.headers.host).hostname.replace(/^\[|\]$/g, '');
  return (
    (local.includes(ip) || ip === process.env.ENGEDU_DEVICE_IP) &&
    [...local, ...addresses].includes(host) &&
    (!req.headers.origin || new URL(req.headers.origin).host === req.headers.host)
  );
}
async function middleware(req, res, next) {
  const url = req.url.split('?')[0];
  if (!url.startsWith(prefix + '/')) return next();
  const route = url.slice(prefix.length);
  const controller = new AbortController();
  const close = () => controller.abort();
  res.on('close', close);
  const timer = setTimeout(close, 115000);
  try {
    if (!allowed(req)) throw fail(403);
    if (req.method !== 'POST' || !routes.has(route)) throw fail(404);
    const key = geminiKey();
    const openai = process.env.OPENAI_API_KEY || process.env.EXPO_PUBLIC_OPENAI_API_KEY;
    if (!key && !openai) throw fail(424);
    const contentType = req.headers['content-type'] || '';
    const upload =
      route === '/audio/transcriptions' ||
      (route === '/chat/turn' && /^multipart\/form-data\b/i.test(contentType));
    if (!(upload ? /^multipart\/form-data\b/i : /^application\/json\b/i).test(contentType))
      throw fail(415);
    const body = await readBody(req, upload ? 15 * 1024 * 1024 : 250 * 1024);
    if (route === '/chat/turn') {
      const turn = await conversation(
        body,
        contentType,
        key,
        openai,
        controller.signal,
        generateGemini,
      );
      reply(res, 200, jsonType, JSON.stringify(turn));
    } else if (key) {
      const [type, result] = await geminiRequest(route, body, contentType, key, controller.signal);
      reply(res, 200, type, result);
    } else {
      let payload = body;
      if (route === '/audio/speech') {
        const { cast, voiceProfile, ...speech } = JSON.parse(body);
        payload = JSON.stringify(speech);
      }
      const r = await withRateLimit(
        'openai' + route,
        () =>
          fetch('https://api.openai.com/v1' + route, {
            method: 'POST',
            signal: controller.signal,
            headers: { Authorization: 'Bearer ' + openai, 'Content-Type': contentType },
            body: payload,
          }),
        controller.signal,
      );
      if (!r.ok) throw fail(r.status);
      reply(
        res,
        200,
        r.headers.get('content-type') || jsonType,
        Buffer.from(await r.arrayBuffer()),
      );
    }
  } catch (e) {
    if (!res.destroyed && !res.headersSent) {
      if (e.retryAfter) res.setHeader('Retry-After', String(e.retryAfter));
      reply(
        res,
        e.status || (controller.signal.aborted ? 504 : 502),
        jsonType,
        e.status === 429
          ? JSON.stringify({ error: 'rate_limit', kind: e.kind ?? 'rate' })
          : '{"error":"ai_request_failed"}',
      );
    }
  } finally {
    clearTimeout(timer);
    res.off('close', close);
  }
}
module.exports = { middleware, geminiRequest, geminiKey };
