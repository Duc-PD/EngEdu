import { wave } from './wave';

// Decode the browser's native recording (often Opus/WebM) into a consistent speech input.
// Only digital silence can be discarded locally. Quiet speech must still reach the listener.
export async function prepareChatAudio(blob: Blob): Promise<Blob> {
  if (!blob.size || typeof OfflineAudioContext === 'undefined' || blob.size > 15 * 1024 * 1024)
    return blob;
  try {
    const rate = 24000;
    const context = new OfflineAudioContext(1, 1, rate);
    const audio = await context.decodeAudioData(await blob.arrayBuffer());
    const size = audio.length * 2;
    if (size + 44 > 15 * 1024 * 1024) return blob;
    const buffer = new ArrayBuffer(size);
    const view = new DataView(buffer);
    const channels = Array.from({ length: audio.numberOfChannels }, (_, i) =>
      audio.getChannelData(i),
    );
    let peak = 0;
    for (let i = 0; i < audio.length; i++) {
      let sum = 0;
      for (const channel of channels) {
        const value = channel[i];
        sum += value;
        peak = Math.max(peak, Math.abs(value));
      }
      const mono = Math.max(-1, Math.min(1, sum / channels.length));
      view.setInt16(i * 2, Math.round(mono * (mono < 0 ? 32768 : 32767)), true);
    }
    return new Blob(peak === 0 ? [] : [wave([buffer], audio.sampleRate)], { type: 'audio/wav' });
  } catch {
    // Safari and some MediaRecorder codecs may not expose a decoder.
    return blob;
  }
}
