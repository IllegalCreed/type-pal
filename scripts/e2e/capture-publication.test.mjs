import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { createLocalCapture } from './capture-local.mjs'
import { recordedMediaSample } from './capture-media-fixture.mjs'

// The page and media programs are controlled here. The real controller owns
// listeners, writes the files, decides on publication and revokes failures.
async function publication(t, { health, duringEncoding, chunk, diagnostic, middleFrame } = {}) {
  const out = await mkdtemp(join(tmpdir(), 'capture-publication-test-'))
  t.after(() => rm(out, { recursive: true }))
  const { info, pcm, stats } = recordedMediaSample()
  const native = Buffer.from('webm')
  const receipt = join(out, 'capture.json')
  const target = join(out, 'story.mp4')
  const window = {
    __localCapture: {
      arm() {},
      state: () => ({ failures: [] }),
      finish: (abort) =>
        abort
          ? { ...stats, phase: 'failed', failures: ['capture aborted'] }
          : { ...stats, bytes: native.length },
      chunk: (offset, length) =>
        (chunk ?? native).subarray(offset, offset + length).toString('base64'),
    },
  }
  const page = Object.assign(new EventEmitter(), {
    evaluate: async (operation, value) => runInNewContext(`(${operation})`, { window })(value),
    isClosed: () => false,
  })
  const output = (command, args) => {
    if (command === 'ffprobe') return JSON.stringify(info)
    assert.equal(command, 'ffmpeg')
    if (args.includes('libx264')) {
      assert(!args.includes('-copyts') && !args.includes('-filter_complex'))
      assert.equal(args.at(-1), target)
      writeFileSync(target, 'encoded media fixture')
      duringEncoding?.(page)
      return Buffer.alloc(0)
    }
    if (args.includes('f32le')) return pcm
    if (args.includes('rawvideo')) {
      if (middleFrame && args.includes(join(out, 'story-frame-2.png'))) return middleFrame
      return Buffer.alloc(32 * 20 * 3, 32)
    }
    assert(args.at(-1).endsWith('.png'))
    writeFileSync(args.at(-1), 'frame fixture')
    return Buffer.alloc(0)
  }
  const program = (command, args) => ({
    status: 0,
    stdout: output(command, args),
    stderr: Buffer.from(args.includes('libx264') && diagnostic ? diagnostic : ''),
  })
  const spawn = t.mock.method(childProcess, 'spawnSync', program)
  syncBuiltinESMExports()
  t.after(() => {
    spawn.mock.restore()
    syncBuiltinESMExports()
  })
  const report = { fragment: '001', engine: 'game', revision: 'a'.repeat(40), hashes: {} }
  const capture = createLocalCapture({
    enabled: true,
    report,
    out,
    health: () => health?.({ target, receipt }),
  })
  const ownConsole = () => {}
  page.on('console', ownConsole)
  capture.observe(page)
  await capture.arm(page, { event: 'start' })
  return {
    report,
    encoded: () => existsSync(target),
    finish: () => capture.finish(page, { event: 'end' }),
    assertComplete: () => capture.assertComplete(),
    read: async () => JSON.parse(await readFile(receipt, 'utf8')),
    async cleanup(failed) {
      await capture.cleanup(failed)
      assert.deepEqual(page.eventNames(), ['console'])
      assert.deepEqual(page.listeners('console'), [ownConsole])
    },
  }
}

test('ordinary capture publishes one untrimmed recording and releases only its observers', async (t) => {
  const subject = await publication(t, { middleFrame: Buffer.alloc(32 * 20 * 3) })
  await subject.finish()
  subject.assertComplete()
  await subject.cleanup(false)
  const receipt = await subject.read()
  assert.equal(receipt.status, 'passed')
  assert.deepEqual(subject.report.media, receipt)
  assert.deepEqual(receipt.semanticEnd, { event: 'end' })
  assert.equal(receipt.timeline, undefined)
  assert.equal(receipt.native.sha256, createHash('sha256').update('webm').digest('hex'))
  assert.deepEqual(
    receipt.frames.map((frame) => frame.nonBlack),
    [true, false, true],
  )
})

for (const stage of ['encoding', 'receipt write']) {
  test(`health failure after ${stage} leaves a failed receipt and preserves the original error`, async (t) => {
    const failure = new Error('journey interrupted')
    let observed
    const subject = await publication(t, {
      health({ target, receipt }) {
        if (!existsSync(stage === 'encoding' ? target : receipt)) return
        observed = existsSync(receipt)
          ? JSON.parse(readFileSync(receipt, 'utf8')).status
          : 'unpublished'
        throw failure
      },
    })
    await assert.rejects(subject.finish, (error) => error === failure)
    assert.equal(observed, stage === 'encoding' ? 'unpublished' : 'passed')
    assert.throws(subject.assertComplete, /semantic end/)
    const receipt = await subject.read()
    assert.equal(receipt.status, 'failed')
    assert.equal(receipt.failure, String(failure))
    assert.equal(subject.report.media.status, 'failed')
    await subject.cleanup(true)
    const revoked = await subject.read()
    assert.equal(revoked.failure, String(failure))
    assert.equal(revoked.browser.phase, 'stopped', 'do not abort a recorder that already stopped')
    assert.equal(revoked.browser.bytes, 4)
  })
}

for (const [name, emit, expected] of [
  [
    'BGM failure while SFX remains',
    (page) =>
      page.emit('console', {
        type: () => 'warning',
        text: () => '[bgm] ✗ MIDI 后端初始化失败 → BGM 静默:',
      }),
    /MIDI 后端初始化失败/,
  ],
  [
    'SFX network failure while BGM remains',
    (page) =>
      page.emit('response', {
        status: () => 404,
        url: () => 'http://localhost/extracted/sounds/1.wav',
      }),
    /HTTP 404: .*1\.wav/,
  ],
]) {
  test(`capture rejects ${name}`, async (t) => {
    const subject = await publication(t, { duringEncoding: emit })
    await assert.rejects(subject.finish, /captured audio pipeline failed/)
    assert.throws(subject.assertComplete, /semantic end/)
    assert.equal(subject.report.errors.length, 1)
    assert.match(subject.report.errors[0], expected)
    assert.equal(subject.report.media.status, 'failed')
    assert.equal((await subject.read()).status, 'failed')
    await subject.cleanup(true)
  })
}

test('a short final WebM chunk is rejected before encoding', async (t) => {
  const subject = await publication(t, { chunk: Buffer.from('web') })
  await assert.rejects(subject.finish, /capture chunk length/)
  assert.equal(subject.encoded(), false)
  assert.throws(subject.assertComplete, /semantic end/)
  await subject.cleanup(true)
  assert.equal((await subject.read()).status, 'failed')
})

test('a missing decoded sample is not a black frame even if both other samples are lit', async (t) => {
  const subject = await publication(t, { middleFrame: Buffer.alloc(0) })
  await assert.rejects(subject.finish, /RGB sample 2/)
  await subject.cleanup(true)
  assert.equal((await subject.read()).status, 'failed')
})

test('a zero FFmpeg exit does not excuse a reported input error', async (t) => {
  const subject = await publication(t, { diagnostic: '[matroska,webm] File ended prematurely' })
  await assert.rejects(subject.finish, /ffmpeg.*File ended prematurely/)
  assert.equal(subject.encoded(), true)
  assert.throws(subject.assertComplete, /semantic end/)
  await subject.cleanup(true)
  const receipt = await subject.read()
  assert.equal(receipt.status, 'failed')
  assert.match(receipt.failure, /File ended prematurely/)
})

test('a receipt write error does not replace the primary journey failure', async (t) => {
  const primary = new Error('journey stopped during encoding')
  const subject = await publication(t, {
    health({ target, receipt }) {
      if (!existsSync(target)) return
      mkdirSync(receipt)
      throw primary
    },
  })
  await assert.rejects(subject.finish, (error) => error === primary)
  assert.equal(subject.report.media.failure, String(primary))
  assert.match(subject.report.media.receiptError, /EISDIR/)
  await assert.rejects(subject.cleanup(true), { code: 'EISDIR' })
})
