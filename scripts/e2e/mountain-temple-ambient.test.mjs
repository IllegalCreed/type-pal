import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyTempleAmbient } from './mountain-temple-ambient.mjs'

test('an ambient sound across a fragment boundary requires the original active caller', () => {
  const sound = (scene, entity, runId, startAtMs) => {
    const sceneSession = `${scene}:2`
    const source = { scene, runId, activityId: runId + 1, runnerId: runId + 2 }
    return {
      start: {
        ...source,
        phase: 'run-started',
        atMs: startAtMs,
        author: { scene, entity, sceneSession, channel: 'auto' },
        self: { scene, entity },
      },
      played: {
        ...source,
        phase: 'leaf-completed',
        atMs: startAtMs + 200,
        lifecycle: { sceneSession },
        occurrence: { command: { command: { kind: 'playSound', asset: 'sound.pal.066' } } },
      },
    }
  }
  const hillside = sound('s006', 'e168', 10, 100)
  const grounds = sound('s007', 'e173', 20, 400)
  const trace = { causes: [hillside.played, grounds.start, grounds.played] }
  const verify = (prior) =>
    verifyTempleAmbient('reforge', trace, [], { startAtMs: 200, endAtMs: 700 }, prior)
  assert.deepEqual(verify([{ causes: [hillside.start] }]), [
    { scene: 's006', id: 66, atMs: 300 },
    { scene: 's007', id: 66, atMs: 600 },
  ])
  assert.throws(() => verify([]), /missing native ambient caller/)
  const { author } = hillside.start
  assert.throws(
    () =>
      verify([{ causes: [{ ...hillside.start, author: { ...author, sceneSession: 's006:1' } }] }]),
    /ambient sound belongs to another scene visit/,
  )
  assert.throws(
    () => verify([{ causes: [hillside.start, { phase: 'run-ended', runId: 10, atMs: 250 }] }]),
    /ambient sound outside the caller lifetime/,
  )
})

test('a hillside sound before the first key needs an uninterrupted visit through exit', () => {
  const commands = {
    38641: { opcode: 9, operands: [8, 0, 0] },
    38642: { opcode: 71, operands: [66, 0, 0] },
    38643: { opcode: 6, operands: [60, 38648, 0] },
  }
  const cursor = (tick) => ({ ip: 38641 + Math.max(0, tick - 7), idle: tick < 8 ? tick : 0 })
  const step = (tick) => {
    const before = cursor(tick)
    const ip = before.ip
    const row = {
      actor: 168,
      scene: 's006',
      autoCallId: tick + 1,
      atMs: tick * 100,
      tick,
      occurrence: { id: tick + 1, ip },
    }
    return [
      { ...row, phase: 'command', channel: 'auto', ip, command: commands[ip] },
      { ...row, phase: 'auto-step', before, after: cursor(tick + 1) },
    ]
  }
  const previous = { causes: step(0) }
  const bridge = {
    from: '014',
    to: '015',
    causes: Array.from({ length: 8 }, (_, i) => step(i + 1)).flat(),
  }
  const last = step(9)
  const grounds = { ...step(8)[0], atMs: 2200, actor: 173, scene: 's007' }
  const check = (causes) =>
    verifyTempleAmbient(
      'game',
      { causes },
      commands,
      { startAtMs: 850, endAtMs: 2300 },
      [previous, bridge],
      9,
    )
  assert.deepEqual(check([...last, grounds]), [
    { scene: 's006', id: 66, atMs: 800 },
    { scene: 's007', id: 66, atMs: 2200 },
  ])
  assert.throws(() => check([grounds]), /ended before contact/)
  assert.throws(() => check(last), /no native insect audio in s007/)
  bridge.causes.splice(-2, 1)
  assert.throws(() => check([...last, grounds]), /missing original hillside ambient command/)
})
