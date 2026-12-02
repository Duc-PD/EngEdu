// Pack signed 16-bit, little-endian mono PCM as a seekable WAV file.
export function wave(chunks: ArrayBuffer[], rate = 24000) {
  const size = chunks.reduce((n, b) => n + b.byteLength, 0);
  const buffer = new ArrayBuffer(44 + size),
    bytes = new Uint8Array(buffer),
    view = new DataView(buffer);
  const tag = (offset: number, t: string) => {
    for (let i = 0; i < t.length; i++) bytes[offset + i] = t.charCodeAt(i);
  };
  tag(0, 'RIFF');
  view.setUint32(4, 36 + size, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, size, true);
  let offset = 44;
  for (const chunk of chunks) {
    bytes.set(new Uint8Array(chunk), offset);
    offset += chunk.byteLength;
  }
  return buffer;
}
