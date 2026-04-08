/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export class AudioPlayer {
  private audioContext: AudioContext | null = null;
  private nextStartTime: number = 0;
  private isPlaying: boolean = false;

  constructor() {
    this.audioContext = new AudioContext({ sampleRate: 24000 });
  }

  async play(base64Data: string) {
    if (!this.audioContext) return;

    const arrayBuffer = this.base64ToArrayBuffer(base64Data);
    const float32Data = this.pcm16ToFloat32(arrayBuffer);
    
    const audioBuffer = this.audioContext.createBuffer(1, float32Data.length, 24000);
    audioBuffer.getChannelData(0).set(float32Data);

    const source = this.audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.audioContext.destination);

    const currentTime = this.audioContext.currentTime;
    if (this.nextStartTime < currentTime) {
      this.nextStartTime = currentTime;
    }

    source.start(this.nextStartTime);
    this.nextStartTime += audioBuffer.duration;
    this.isPlaying = true;

    source.onended = () => {
      // Check if this was the last chunk
      if (this.audioContext && this.nextStartTime <= this.audioContext.currentTime) {
        this.isPlaying = false;
      }
    };
  }

  stop() {
    // To stop, we really need to track all active sources, but for a stream,
    // we can just reset the nextStartTime and let current ones finish or close context.
    // For interruptions, closing and recreating is safest.
    this.audioContext?.close();
    this.audioContext = new AudioContext({ sampleRate: 24000 });
    this.nextStartTime = 0;
    this.isPlaying = false;
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }

  private pcm16ToFloat32(buffer: ArrayBuffer): Float32Array {
    const view = new DataView(buffer);
    const len = buffer.byteLength / 2;
    const float32 = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const pcm = view.getInt16(i * 2, true);
      float32[i] = pcm / 0x8000;
    }
    return float32;
  }

  get active() {
    return this.isPlaying;
  }
}
