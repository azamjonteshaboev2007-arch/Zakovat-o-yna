import type { AudioPresetId } from "../types/game";

/**
 * Generates an authentic PCM WAV Blob URL in the browser for audio-based Zakovat questions.
 * Produces crisp, clean musical / Morse / acoustic signals with zero external network dependencies.
 */
function encodeWavFromSamples(samples: Float32Array, sampleRate = 22050): string {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  const blob = new Blob([buffer], { type: "audio/wav" });
  return URL.createObjectURL(blob);
}

function addTone(
  samples: Float32Array,
  sampleRate: number,
  startSec: number,
  durSec: number,
  freq: number,
  amp: number,
  harmonics = false
) {
  const startIdx = Math.floor(startSec * sampleRate);
  const count = Math.floor(durSec * sampleRate);
  const fade = Math.min(Math.floor(0.015 * sampleRate), Math.floor(count / 4));

  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    if (idx >= samples.length) break;
    const t = i / sampleRate;
    let env = 1;
    if (i < fade) env = i / fade;
    else if (i > count - fade) env = (count - i) / fade;

    let val = Math.sin(2 * Math.PI * freq * t);
    if (harmonics) {
      val =
        0.65 * Math.sin(2 * Math.PI * freq * t) +
        0.25 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t * 2.5) +
        0.1 * Math.sin(2 * Math.PI * freq * 3 * t) * Math.exp(-t * 4);
    }
    samples[idx] += val * amp * env;
  }
}

export function createPresetAudioUrl(preset: AudioPresetId): string {
  const sampleRate = 22050;

  if (preset === "morse_sos") {
    const duration = 5.2;
    const samples = new Float32Array(Math.floor(duration * sampleRate));
    // ... --- ...
    const sequence: Array<[number, number]> = [
      [0.25, 0.14],
      [0.5, 0.14],
      [0.75, 0.14],
      [1.25, 0.42],
      [1.82, 0.42],
      [2.39, 0.42],
      [3.15, 0.14],
      [3.4, 0.14],
      [3.65, 0.14],
    ];
    for (const [start, len] of sequence) {
      addTone(samples, sampleRate, start, len, 680, 0.42, false);
    }
    return encodeWavFromSamples(samples, sampleRate);
  }

  if (preset === "pentatonic_scale") {
    const duration = 6.0;
    const samples = new Float32Array(Math.floor(duration * sampleRate));
    // Warm plucked string melody in Eastern scale (D4, E4, F#4, A4, B4, D5, B4, A4)
    const notes = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 493.88, 440.0];
    notes.forEach((freq, i) => {
      addTone(samples, sampleRate, 0.25 + i * 0.65, 0.58, freq, 0.45, true);
    });
    return encodeWavFromSamples(samples, sampleRate);
  }

  if (preset === "pendulum_clock") {
    const duration = 6.0;
    const samples = new Float32Array(Math.floor(duration * sampleRate));
    // Crisp mechanical tick-tock alternating pitches every 0.75s
    for (let i = 0; i < 8; i++) {
      const start = 0.25 + i * 0.7;
      const freq = i % 2 === 0 ? 1180 : 880;
      const len = 0.045;
      const startIdx = Math.floor(start * sampleRate);
      const count = Math.floor(len * sampleRate);
      for (let j = 0; j < count; j++) {
        const idx = startIdx + j;
        if (idx >= samples.length) break;
        const t = j / sampleRate;
        const decay = Math.exp(-t * 65);
        samples[idx] += Math.sin(2 * Math.PI * freq * t) * 0.55 * decay;
      }
    }
    return encodeWavFromSamples(samples, sampleRate);
  }

  // sonar_echo
  const duration = 5.6;
  const samples = new Float32Array(Math.floor(duration * sampleRate));
  const pings = [0.3, 2.9];
  for (const p of pings) {
    // Primary ping + 2 fading echoes
    addTone(samples, sampleRate, p, 0.22, 1320, 0.48, false);
    addTone(samples, sampleRate, p + 0.55, 0.2, 1320, 0.22, false);
    addTone(samples, sampleRate, p + 1.1, 0.18, 1320, 0.09, false);
  }
  return encodeWavFromSamples(samples, sampleRate);
}
