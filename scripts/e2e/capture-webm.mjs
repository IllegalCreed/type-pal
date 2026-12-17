import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { open } from 'node:fs/promises'

const chunkBytes = 1024 * 1024

// A live prefix has different EOF semantics from the finalized WebM.
// Preserve the decoder result for decodedWarmupProof, including stderr.
export function probeTitleFrames(bytes) {
  return spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_frames',
      '-show_entries',
      'frame=best_effort_timestamp_time',
      '-of',
      'json',
      'pipe:0',
    ],
    { input: bytes, encoding: 'utf8', timeout: 10_000, maxBuffer: 1024 * 1024 },
  )
}

// The chapter runner checks its watchdog before every chunk. Both
// profiles must receive exactly the bytes promised by the stopped Blob.
export async function writeNativeRecording(page, path, size, beforeChunk) {
  assert(Number.isSafeInteger(size) && size > 0, 'invalid capture byte length')
  const hash = createHash('sha256')
  const handle = await open(path, 'wx')
  try {
    for (let offset = 0; offset < size; offset += chunkBytes) {
      beforeChunk?.()
      const encoded = await page.evaluate(
        ({ offset, length }) => window.__localCapture.chunk(offset, length),
        { offset, length: chunkBytes },
      )
      const bytes = Buffer.from(encoded, 'base64')
      assert.equal(bytes.length, Math.min(chunkBytes, size - offset), 'capture chunk length')
      await handle.writeFile(bytes)
      hash.update(bytes)
    }
  } finally {
    await handle.close()
  }
  return hash.digest('hex')
}
