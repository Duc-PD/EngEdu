// A non-silent 24 kHz mono PCM fixture, scaled to each mocked transcript.
exports.recording = (text) => {
  const cycle = Buffer.alloc(240);
  for (let i = 0; i < 120; i++)
    cycle.writeInt16LE(Math.round(4000 * Math.sin((2 * Math.PI * i) / 120)), i * 2);
  const seconds = Math.max(1, Math.ceil(text.split(/\s+/).length / 5));
  return Buffer.alloc(seconds * 48000).fill(cycle);
};
