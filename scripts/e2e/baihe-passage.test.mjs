import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { passageSource, verifyAdmission } from './baihe-passage-compare.mjs'
import { patrolPhase } from './baihe-passage-hunt.mjs'
import { waveBeforeFirstComposite } from './baihe-pool-clocks.mjs'
import { repoRoot } from './browser-journey.mjs'

const source = await passageSource()

test('Blackwater admits the three ordinary callers but refuses the real script on enemy 409', () => {
  verifyAdmission(source)
  const encounter = [61, 1184, 41593, 64, [[409, 860]], 96, 36]
  assert.throws(() => verifyAdmission(source, [encounter]), /scripted enemy 409/)
})

test('a chase reset preserves the current foot unless a standing command ran', () => {
  const pattern = (ip, n) =>
    Array.from({ length: n }, (_, i) => patrolPhase(source.commands, ip, i).kind)
  assert.deepEqual(pattern(41124, 5), ['move', 'hold', 'move', 'hold', 'move'])
  assert.deepEqual(pattern(41105, 9), [
    'move',
    'move',
    'move',
    'move',
    'stand',
    'hold',
    'hold',
    'hold',
    'move',
  ])
})

// Compare a full native cycle with the authored auto commands. A random
// jump to an address executes it immediately; a zero target retries next beat.
function native(roll) {
  const result = []
  for (let ip = 38658, t = 0; t < 400; ) {
    const op = source.commands[ip]
    if (op.op === 'end') {
      assert.equal(op.resetTo, 38658)
      return [...result, [t + 1, 'reset']]
    }
    const [a, b] = op.operands
    if (op.opcode === 6 && roll() >= a) {
      if (b) ip = b
      else t++
      continue
    }
    if (op.opcode === 71) result.push([t, a])
    t += op.opcode === 9 ? a : 1
    ip++
  }
  assert.fail('ambient loop failed to reset')
}
function projected(body, roll) {
  const result = []
  let t = 0
  function run(ops) {
    for (const op of ops) {
      if (op.kind === 'wait') t += op.ms / 100
      else if (op.kind === 'playSound') result.push([t, Number(op.asset.split('.').at(-1))])
      else if (op.kind === 'breakLoop') return true
      else if (op.kind === 'branch') {
        assert.equal(op.cond.kind, 'chance')
        if (roll() <= op.cond.percent && run(op.then)) return true
      } else {
        assert.equal(op.kind, 'loop')
        if (op.mode === 'while')
          assert.deepEqual([op.cond.kind, op.cond.cond.kind], ['not', 'chance'])
        else assert.equal(op.mode, 'forever')
        while (op.mode === 'forever' || roll() > op.cond.cond.percent) {
          assert(t < 400)
          if (run(op.body)) break
        }
      }
    }
    return false
  }
  run(body)
  return [...result, [t, 'reset']]
}

test('L38658 retries, skips the middle sound and loops the tail on native beats', async () => {
  const scripts = JSON.parse(
    await readFile(resolve(repoRoot, 'projects/pal/content/shared-scripts.json')),
  )
  const [outer] = scripts['environment-sound-three-stage'].body
  assert.equal(outer.mode, 'forever')
  const checks = [6, 5, 49, 10, 9, 10, 9, 4, 3, 30, 50, 9, 3, 29, 2, 1]
  function execute(task) {
    const rolls = [...checks]
    const result = task(() => {
      assert(rolls.length, 'extra random draw')
      return rolls.shift()
    })
    assert.deepEqual(rolls, [])
    return result
  }
  const expected = execute(native)
  assert.deepEqual(
    expected.map((x) => x[1]),
    [60, 61, 62, 62, 'reset'],
  )
  assert.deepEqual(
    execute((draw) => projected(outer.body, draw)),
    expected,
  )
})

test('blood pool entry counts only proved advances before the first sampled draw', () => {
  for (const engine of ['game', 'reforge']) {
    const game = engine === 'game'
    const base = { scene: 's059', sceneVisit: 1 }
    const park = { native: { tick: 40 } }
    const report = { engine, frameResume: { native: { park, epoch: structuredClone(park) } } }
    const worldRenders = [],
      causes = []
    let tick = 40
    for (const advance of game ? [1, 1] : [0, 1, 0]) {
      const renderId = worldRenders.length + 1
      const frameId = renderId + 80
      const before = { tick }
      tick += advance
      causes.push({
        ...base,
        order: renderId * 2,
        clock: { frameId },
        ...(game
          ? { phase: 'auto-batch-start', tick }
          : { phase: 'cadence', before, after: { tick }, frozen: false }),
      })
      worldRenders.push({
        ...base,
        tick,
        renderId,
        previousRenderId: renderId - 1 || null,
        causalFrame: { frameId },
        order: renderId * 2 + 1,
      })
    }
    const row = { effects: { fieldMotion: { wave: [2, 3, game] } } }
    const check = () =>
      waveBeforeFirstComposite({ worldRenders, causes }, report, row, worldRenders.at(-1))
    assert.equal(check(), 1)
    row.effects.fieldMotion.wave[2] = !game
    assert.throws(check)
    row.effects.fieldMotion.wave[2] = game
    causes[0].clock.frameId++
    assert.throws(check)
    causes.shift()
    assert.throws(check)
  }
})

test('a blood pool patrol adds only the foreground it owns at the viewport edge', async () => {
  const { coverBeforeArrival } = await import('./suzhou-city-cover.mjs')
  const { hashRepositoryFiles } = await import('./evidence-dependencies.mjs')
  const hashes = await hashRepositoryFiles(repoRoot, [
    'projects/pal/content/maps/map-076.json',
    'data/extracted/data/tilemap/76.json',
  ])
  const scene = JSON.parse(
    await readFile(resolve(repoRoot, 'data/extracted/data/scene/59.json'), 'utf8'),
  )
  const patrol = { id: 'e1055', position: [880, 1288], rect: [877, 1247, 6, 48] }
  const tile = { tile: 69, rect: [-80, 88, 32, 15], depth: 1319, revealedParty: 0 }
  const prior = { tile: 83, rect: [192, 0, 32, 15], depth: 1232, revealedParty: 0 }
  const row = { world: { camera: [880, 1176], cover: [prior, tile] }, cast: [patrol] }
  const before = (ids) => coverBeforeArrival(row, scene, hashes, new Set(ids), 6)
  assert.deepEqual(before(['e1055']), [prior])
  assert.deepEqual(before(['e1057']), [prior, tile])
  tile.depth++
  assert.throws(() => before(['e1055']), /unknown tile/)
})
