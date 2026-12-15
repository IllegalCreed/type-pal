import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { createContinuousRecording } from './continuous-story-recording.mjs'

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
