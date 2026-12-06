import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { repoRoot } from './browser-journey.mjs'
import { createContinuousPreflightGate } from './continuous-preflight-gate.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'

const args = process.argv.slice(2),
  hold = args.includes('--hold'),
  chapter = args.includes('--chapter'),
  record = args.includes('--record'),
  headless = args.includes('--headless'),
  stopAt = args.includes('--stop-at') ? args[args.indexOf('--stop-at') + 1] : null,
  tape = resolve(args[args.indexOf('--tape') + 1])
assert(tape, 'continuous replay requires --tape')
const output = resolve(
  repoRoot,
  'build/e2e',
  `continuous-both-${new Date().toISOString().replace(/[:.]/g, '-')}`,
)
const terminal = stopAt ?? (chapter ? '024' : '006')
assert(/^(?:00[1-9]|01[0-9]|02[0-4])$/u.test(terminal), 'unknown continuous terminal')
await mkdir(output, { recursive: true })
const children = new Map(),
  engineReports = new Map(),
  arrivals = new Map()
let boundaryFailure
function assertBoundary(fragment, pair) {
  const left = pair.get('game')
  const right = pair.get('reforge')
  assert(left && right, `continuous ${fragment} missing an engine`)
  assert.equal(left.scene, Number(right.scene.slice(1)) + 1, `continuous ${fragment} scene differs`)
  const position = canonicalPosition(left.position)
  assert.deepEqual(
    position,
    canonicalPosition(right.position),
    `continuous ${fragment} party position differs`,
  )
  assert.equal(left.facing, right.runtime.facing, `continuous ${fragment} party facing differs`)
  if (fragment === '024') {
    assert.deepEqual([right.scene, position, left.facing], ['s021', [121, 52], 'right'])
    assert.equal(left.mode, 'explore')
    assert(!left.dialog && !right.runtime.dialogue && !right.runtime.scriptRunning)
  }
  return { scene: right.scene, position, facing: left.facing }
}
const preflight = createContinuousPreflightGate((engine, message) => {
  const participant = children.get(engine)
  if (participant?.connected && participant.exitCode === null) participant.send(message, () => {})
})
const start = (engine) => {
  const child = fork(
    fileURLToPath(new URL('./continuous-story-replay-engine.mjs', import.meta.url)),
    [
      engine === 'game' ? '--game' : '--reforge',
      headless ? '--headless' : '--headed',
      ...(chapter ? ['--chapter'] : []),
      ...(record ? ['--record'] : []),
      ...(stopAt ? ['--stop-at', stopAt] : []),
      ...(hold ? ['--hold'] : []),
      '--tape',
      tape,
    ],
    { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] },
  )
  children.set(engine, child)
  child.on('message', (message) => {
    if (message.preflightReady === true) {
      preflight.ready(engine)
      return
    }
    if (message.report) {
      engineReports.set(engine, message.report)
      return
    }
    if (!message.checkpoint) return
    const state = arrivals.get(message.checkpoint) ?? new Map()
    assert(!state.has(engine), `duplicate live handoff ${engine}/${message.checkpoint}`)
    state.set(engine, message.state)
    arrivals.set(message.checkpoint, state)
    if (state.size === 2) {
      try {
        assertBoundary(message.checkpoint, state)
      } catch (error) {
        boundaryFailure = {
          fragment: message.checkpoint,
          message: error.message,
          observations: Object.fromEntries(state),
        }
        for (const participant of children.values()) participant.kill('SIGTERM')
        return
      }
      if (!(hold && message.checkpoint === terminal))
        for (const participant of children.values())
          if (participant.connected && participant.exitCode === null)
            participant.send({ release: message.checkpoint }, () => {})
    }
  })
  child.on('error', () => {})
  child.on('exit', (code) => {
    if (code === 0) return
    for (const [otherEngine, participant] of children) {
      if (
        otherEngine !== engine &&
        participant.exitCode === null &&
        participant.signalCode === null
      )
        participant.kill('SIGTERM')
    }
  })
  return new Promise((resolveChild) =>
    child.once('exit', (code, signal) => resolveChild({ engine, code, signal })),
  )
}
const results = await Promise.all(['game', 'reforge'].map(start))
const receipt = {
  kind: 'continuous-story-replay',
  mode: 'story-only',
  tape,
  results,
  terminal,
  wholeChapter: false,
  ...(record ? { engineReports: Object.fromEntries(engineReports) } : {}),
  ...(boundaryFailure ? { boundaryFailure } : {}),
  preflight: preflight.receipt(),
  barriers: Object.fromEntries([...arrivals].map(([key, value]) => [key, [...value.keys()]])),
}
const boundaries = Array.from({ length: Number(terminal) }, (_, index) =>
  String(index + 1).padStart(3, '0'),
)
if (!boundaryFailure && results.every((result) => result.code === 0)) {
  if (record) assert.equal(engineReports.size, 2, 'continuous recording lacks browser reports')
  assert.deepEqual([...arrivals.keys()], boundaries, 'continuous story missed an ordered boundary')
  receipt.boundaries = [...arrivals].map(([fragment, pair]) => ({
    fragment,
    ...assertBoundary(fragment, pair),
  }))
  receipt.wholeChapter = terminal === '024'
}
await writeFile(resolve(output, 'continuous-both.json'), `${JSON.stringify(receipt, null, 2)}\n`)
assert(
  !boundaryFailure && results.every((result) => result.code === 0),
  `continuous story failed: ${JSON.stringify(results)}`,
)
console.log(`[continuous both] PASS ${output}`)
