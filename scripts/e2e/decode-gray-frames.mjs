import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'

async function readSamples(stream, frameSize, inspect) {
  const samples = []
  let leftover = Buffer.alloc(0)
  for await (const chunk of stream) {
    const frames = leftover.length ? Buffer.concat([leftover, chunk]) : chunk
    const complete = frames.length - (frames.length % frameSize)
    for (let offset = 0; offset < complete; offset += frameSize) {
      samples.push(inspect(frames.subarray(offset, offset + frameSize)))
    }
    leftover = frames.subarray(complete)
  }
  assert.equal(leftover.length, 0, 'incomplete decoded video frame')
  return samples
}

async function readPresentationTimestamps(stream) {
  const times = []
  const diagnostics = []
  for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
    const frame = /\bn:\s*\d+\s+pts:\s*-?\d+\s+pts_time:(\S+)/u.exec(line)
    if (frame) times.push(Number(frame[1]))
    else if (line.trim() && !line.includes('Parsed_showinfo')) {
      diagnostics.push(line)
      if (diagnostics.length > 8) diagnostics.shift()
    }
  }
  return { times, diagnostics }
}

/** Keep the native frame clock. A generated constant-rate sampling grid can miss a bad frame. */
export async function decodeGrayFrames(path, panel, { width, height, scale, inspect }) {
  const viewport = panel === undefined ? '' : `crop=640:400:${panel * 640}:0,`
  const filter = `${viewport}scale=${width}:${height}:flags=${scale},showinfo`
  const child = spawn(
    'ffmpeg',
    [
      '-nostdin',
      '-hide_banner',
      '-copyts',
      '-loglevel',
      'info',
      '-i',
      path,
      '-map',
      '0:v:0',
      '-an',
      '-vf',
      filter,
      '-fps_mode',
      'passthrough',
      '-pix_fmt',
      'gray',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )
  try {
    const [samples, { times, diagnostics }, [status, signal]] = await Promise.all([
      readSamples(child.stdout, width * height, inspect),
      readPresentationTimestamps(child.stderr),
      once(child, 'close'),
    ])
    assert.equal(status, 0, `frame decoder failed (${status ?? signal})\n${diagnostics.join('\n')}`)
    assert(
      times.length > 0 && times.length === samples.length,
      'each decoded video frame needs its native presentation timestamp',
    )
    return times.map((seconds, index) => {
      assert(
        Number.isFinite(seconds) && (!index || seconds > times[index - 1]),
        'decoded timestamps must increase',
      )
      return { seconds, ...samples[index] }
    })
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill()
  }
}
