export function recordedMediaSample() {
  // capture-transcode decodes the first channel as 8 kHz mono f32, for this two-second clip.
  const pcm = Buffer.alloc(2 * 8000 * 4)
  for (let i = 0; i < pcm.length / 4; i++) pcm.writeFloatLE(Math.sin(i) * 0.1, i * 4)
  return {
    info: {
      format: { duration: '2' },
      streams: [
        { codec_type: 'video', codec_name: 'h264', width: 1280, height: 800 },
        { codec_type: 'audio', codec_name: 'aac', sample_rate: '48000' },
      ],
    },
    pcm,
    stats: {
      durationMs: 2000,
      phase: 'stopped',
      failures: [],
      canvasFrames: 120,
      videoFrames: 0,
      renderedFrames: 120,
      audioContexts: 2,
      cleanup: { complete: true, prototypesRestored: true, mixerClosed: true, tracksEnded: true },
    },
  }
}
