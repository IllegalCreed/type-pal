import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

// FFmpeg can exit successfully after writing a partial stream. At error
// verbosity any diagnostic makes the decoded bytes or published clip unusable.
export async function ffmpegOutput(args, maxBuffer = 1024 * 1024) {
  const { stdout, stderr } = await run('ffmpeg', ['-v', 'error', '-nostdin', ...args], {
    encoding: 'buffer',
    maxBuffer,
  })
  const diagnostic = stderr.toString().trim()
  assert(!diagnostic, `ffmpeg: ${diagnostic}`)
  return stdout
}
