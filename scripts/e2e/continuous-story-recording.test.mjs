import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { createContinuousRecording, installFrameTiming } from './continuous-story-recording.mjs'

function recordingPage() {
  const page = new EventEmitter()
  page.isClosed = () => false
  const owner = () => {}
  const events = ['console', 'response', 'requestfailed']
  for (const name of events) page.on(name, owner)
  const recording = createContinuousRecording({ page, engine: 'game', health() {} })
  const assertReleased = () => {
    for (const name of events) assert.deepEqual(page.listeners(name), [owner], name)
  }
  return { page, recording, assertReleased }
}

test('abort before encoder startup drops the audio observers without losing the browser’s listeners', async () => {
  const { page, recording, assertReleased } = recordingPage()
  for (const event of ['console', 'response', 'requestfailed'])
    assert.equal(page.listenerCount(event), 2)
  await recording.abort()
  assertReleased()
})

test('failed startup stops capture only once and releases observers even if abort fails', async () => {
  const { page, recording, assertReleased } = recordingPage()
  const startup = new Error('arm rejected')
  const cleanup = new Error('page lost')
  const capture = {
    arm() {
      throw startup
    },
    finish(abort) {
      assert.equal(abort, true)
      throw cleanup
    },
  }
  page.evaluate = (operation, value) => {
    const run = runInNewContext(`(${operation})`, { window: { __localCapture: capture } })
    return run(value)
  }
  await assert.rejects(recording.arm('/intro.mp4'), (error) => error === startup)
  await assert.rejects(recording.abort(), (error) => error === cleanup)
  await recording.abort()
  assertReleased()
})

test('slow-frame diagnostics drain queued and delivered entries once across capture boundaries', () => {
  const queued = []
  let deliver
  const host = {
    performance,
    PerformanceObserver: class {
      static supportedEntryTypes = ['long-animation-frame']
      constructor(fn) {
        deliver = (entries) => fn({ getEntries: () => entries })
      }
      observe({ type }) {
        assert.equal(type, 'long-animation-frame')
      }
      takeRecords() {
        return queued.splice(0)
      }
    },
  }
  runInNewContext(`(${installFrameTiming})()`, host)
  const entry = { startTime: 125, duration: 100, renderStart: 188, scripts: [] }
  deliver([entry])
  queued.push({
    ...entry,
    startTime: 250,
    scripts: [{ duration: 72, sourceFunctionName: 'paint' }],
  })
  const first = host.__readChapterFrameTiming()
  assert.deepEqual(
    Array.from(first.frames, (frame) => frame.startTime),
    [125, 250],
  )
  assert.equal(first.frames[1].scripts[0].function, 'paint')
  assert.equal(first.frames[1].scripts[0].duration, 72)
  deliver(Array(513).fill(entry))
  const second = host.__readChapterFrameTiming()
  assert.equal(second.frames.length + second.omitted, 513)
  assert.equal(second.omitted, 1)
  assert.equal(host.__readChapterFrameTiming().frames.length, 0)
  assert.equal(first.frames.length, 2)
})
