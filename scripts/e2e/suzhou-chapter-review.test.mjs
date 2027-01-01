import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { hashRepositoryFiles } from './evidence-dependencies.mjs'
import { reviewSuzhouChapter } from './suzhou-chapter-review.mjs'

test('a signed retry without a source edit keeps the original comparison on hold', async (t) => {
  const output = await mkdtemp(join(tmpdir(), 'chapter-review-'))
  t.after(() => rm(output, { recursive: true, force: true }))
  const paths = ['scripts/e2e/baihe-arrival-compare.mjs']
  const initial = await hashRepositoryFiles(repoRoot, paths)
  const failure = join(output, '037-review-1.json')
  const retry = join(output, '037-review-1.retry')
  let created = false
  let sent = false
  const review = await reviewSuzhouChapter({
    output,
    paths,
    initial,
    chapter: 3,
    aborted() {
      if (!created && existsSync(failure)) {
        writeFileSync(retry, '')
        created = true
        return false
      }
      if (!sent && created) {
        writeFileSync(retry, sha256(readFileSync(failure)))
        sent = true
        return false
      }
      return sent
    },
  })
  try {
    // A missing raw recording is a real hold. Simulate an operator sending
    // the retry for exactly that finding, followed by cancellation.
    const inputs = ['game', 'reforge'].map((engine) => ({
      engine,
      directory: output,
      receipt: { path: 'continuous-037-live.json' },
    }))
    const result = await review.compare('037', inputs)
    assert.equal(result.status, 'needs-review')
    assert.match(result.findings[0].error, /ENOENT.*continuous-037-live\.json/u)
    assert.equal(readFileSync(`${retry}.unchanged`, 'utf8'), sha256(readFileSync(failure)))
    assert.equal(review.attempts.length, 1)
    assert.deepEqual(review.hashes(), initial)
    assert(!existsSync(join(output, '037-comparison.json')))
  } finally {
    await review.close()
  }
})

test('paired preflight binds both decoders and film files before walking to the general', async () => {
  const { chapterStorySources, dockPlan, verifyChapterSources } = await import(
    './suzhou-chapter.mjs'
  )
  const film = [
    'data/extracted/data/animation/rng-00.rle',
    'projects/pal/assets/migrated/frame-animations/000.tpfs',
    'packages/game/src/shell/rng-player.ts',
    'packages/reforge/src/frame-animation-player.ts',
  ]
  for (const engine of ['game', 'reforge']) {
    const before = await chapterStorySources(engine, dockPlan(3)('047'))
    const declared = await chapterStorySources(engine, dockPlan(3)())
    assert(before.every((path) => declared.includes(path)))
    assert(film.every((path) => declared.includes(path) && !before.includes(path)))
    const required = Object.fromEntries(declared.map((path) => [path, sha256(path)]))
    const recording = {
      hashes: { ...required },
      dependencies: { definition: { declared }, hashes: { ...required } },
    }
    verifyChapterSources(required, recording)
    const [raw, migrated] = film
    recording.dependencies.definition.declared = declared.filter((path) => path !== raw)
    assert.throws(() => verifyChapterSources(required, recording), /undeclared.*rng-00/u)
    recording.dependencies.definition.declared = declared
    // The browser and the dependency graph can agree on a stale digest.
    recording.hashes[migrated] = recording.dependencies.hashes[migrated] = required[raw]
    assert.throws(() => verifyChapterSources(required, recording), /unbound.*000.tpfs/u)
  }
})

test('a control handoff requires an idle film layer on either side of the movie observer', async () => {
  const { verifySuzhouHandoff } = await import('./suzhou-encounter-handoff.mjs')
  const row = {
    id: 0,
    atMs: 12,
    lit: true,
    slots: [],
    marks: [],
    world: { scene: 's065', camera: [320, 192] },
    cast: [{ id: 'party' }],
  }
  const report = {
    fragment: '048',
    engine: 'reforge',
    markers: { start: { frameId: 0 }, end: { frameId: 0 } },
  }
  const read = (effects, previous) =>
    verifySuzhouHandoff(
      [{ ...row, effects }],
      report,
      { worldRenders: [{ order: 1, atMs: 10, scene: 's065' }] },
      previous,
      {},
    ).handoff
  const old = read({ shake: 0 })
  const film = read({ shake: 0, film: null }, old)
  assert.deepEqual(read({ shake: 0 }, film), old)
  assert.throws(() => read({ shake: 0, film: { frame: 63 } }, film), /film across control/)
  assert.throws(() => read({ shake: 0, filmWrite: true }, old), /film across control/)
  assert.throws(() => read({ shake: 2, film: null }, old), /chapter handoff/)
})

test('the hall handoff follows each lamp through every update before the first paint', async () => {
  const { verifySuzhouHandoff } = await import('./suzhou-encounter-handoff.mjs')
  const scene = 's159'
  const position = [880, 1160]
  const lamp = { id: 'e2656', asset: 8, position, facing: 'down', rect: [873, 1146, 14, 21] }
  const report = {
    fragment: '123',
    engine: 'game',
    markers: { start: { frameId: 0 }, end: { frameId: 0 } },
  }
  const state = (frame) => ({ position, frame, facing: 'down', ip: 35650 + frame })
  const causes = [3, 1].map((frame, i) => ({
    order: i + 1,
    phase: 'auto-step',
    actor: 2656,
    scene,
    sceneVisit: 1,
    before: state(frame),
    after: state(i + 1),
  }))
  const read = (pose, actions, prior) => {
    const cast = [{ id: 'party' }, { ...lamp, ...pose }]
    const row = {
      id: 0,
      atMs: 20,
      world: { scene },
      effects: {},
      slots: [],
      marks: [],
      lit: true,
      cast,
    }
    const worldRenders = [{ scene, sceneVisit: 1, order: 3, atMs: 19 }]
    return verifySuzhouHandoff([row], report, { worldRenders, causes: actions }, prior, {}).handoff
  }
  const prior = read({ frame: 3 }, [])
  assert.equal(read({ frame: 2 }, causes, prior).cast[1][4], 2)
  assert.throws(() => read({ frame: 2 }, causes.slice(1), prior), /e2656/)
  assert.throws(() => read({ frame: 1 }, causes, prior), /chapter handoff/)
  assert.throws(() => read({ frame: 2, position: [880, 1192] }, causes, prior), /chapter handoff/)
})

test('Guiyin uses the real checkpoint drivers and keeps optional visits off the live route', async () => {
  const { chapterStorySources, dockPlan, wholeChapter, requestedChapter } = await import(
    './suzhou-chapter.mjs'
  )
  const { storyComparators } = await import('./story-comparison-registry.mjs')
  const { guiyinComparators } = await import('./guiyin-chapter-checks.mjs')
  const { guiyinGoal } = await import('./guiyin-chapter.mjs')
  const plan = dockPlan(4)
  assert.throws(() => requestedChapter({ baihe: true, guiyin: true }), /choose one chapter/)
  assert.equal(requestedChapter({ guiyin: true, 'stop-at': '055' }), 4)
  assert.equal(requestedChapter({ guiyin: true }), 4)
  const prefix = plan('055')
  assert.deepEqual(prefix, ['053', '054', '055'])
  assert.equal(wholeChapter(4, prefix.at(-1)), false)
  assert.equal(wholeChapter(4, '052'), false)
  assert.equal(wholeChapter(4, '064'), false)
  assert.equal(guiyinGoal.fragment, '065')
  assert.equal(wholeChapter(4, plan().at(-1)), true)
  for (const id of [...plan(), '053-plea', '053-maidens', '061-doors', '065-guide']) {
    assert.equal(typeof storyComparators.get(id), 'function', id)
    assert.equal(storyComparators.get(id), guiyinComparators.get(id))
    if (id.includes('-')) assert.throws(() => plan(id), /unregistered/)
  }
  for (const engine of ['game', 'reforge']) {
    await assert.rejects(chapterStorySources(engine, ['053', '055']), assert.AssertionError)
    const drivers = await chapterStorySources(engine, prefix)
    assert(drivers.includes('projects/pal/content/scenes/s055.json'))
    assert(!drivers.includes('projects/pal/content/scenes/s051.json'))
    assert(!drivers.includes('data/extracted/data/scene/67.json'))
    const trail = await chapterStorySources(engine, plan())
    assert(trail.includes('projects/pal/content/maps/map-078.json'))
    assert(trail.includes('data/extracted/data/scene/67.json'))
    assert(trail.includes('projects/pal/content/maps/map-073.json'))
  }
})

test('a restored village frame before the first input marker belongs to the Guiyin handoff', async () => {
  const { verifySuzhouHandoff } = await import('./suzhou-encounter-handoff.mjs')
  const row = {
    atMs: 11,
    lit: true,
    slots: [],
    marks: [],
    effects: { shake: 0 },
    world: { scene: 's049', camera: [960, 624] },
    cast: [{ id: 'party' }],
  }
  const report = {
    fragment: '053',
    engine: 'reforge',
    markers: { start: { frameId: 1 }, end: { frameId: 2 } },
  }
  const trace = { worldRenders: [{ order: 1, atMs: 10, scene: 's049' }] }
  const frames = [0, 1, 2].map((id) => ({ ...row, id, atMs: 11 + id }))
  const verify = (rows) => verifySuzhouHandoff(rows, report, trace, undefined, {})
  assert.deepEqual(
    verify(frames).handoffFrames.map((x) => x.frame),
    [0, 1, 2],
  )
  assert.throws(() => verify(frames.slice(1)), assert.AssertionError)
  frames[0].world = { ...row.world, camera: [944, 624] }
  assert.throws(() => verify(frames), /chapter handoff/)
  frames[0] = { ...row, id: 0, slots: [{ slot: 'narration' }] }
  assert.throws(() => verify(frames), /ink across control handoff/)
})

test('the outskirts endpoint rejects a transient city trigger even if control returns', async () => {
  const { verifyOutskirts, outskirtsGoal } = await import('./guiyin-chapter.mjs')
  const { outskirts } = await import('./guiyin-outskirts.mjs')
  const { hillside } = await import('./guiyin-hillside.mjs')
  assert.equal(outskirtsGoal(hillside), undefined)
  assert.equal(outskirtsGoal(outskirts), outskirts)
  const step = {
    ...outskirts.freshStep,
    completion: { ...outskirts.freshStep.completion, scene: 's079' },
  }
  assert.throws(() => outskirtsGoal({ ...outskirts, freshStep: step }), assert.AssertionError)
  const trace = {
    final: { control: true, routeReady: true, routeDialogue: false, scene: 's083' },
    worldRenders: [{ scene: 's083' }],
    causes: [],
  }
  for (const game of [true, false]) {
    const trigger = game
      ? { phase: 'command', channel: 'trigger', actor: 1571, ip: 12958 }
      : { phase: 'run-started', author: { entity: 'e1571' } }
    verifyOutskirts(trace, game)
    assert.throws(
      () => verifyOutskirts({ ...trace, causes: [trigger] }, game),
      /city entrance triggered/,
    )
    assert.throws(
      () =>
        verifyOutskirts(
          { ...trace, worldRenders: [{ scene: 's079' }, ...trace.worldRenders] },
          game,
        ),
      /city painted/,
    )
  }
})

test('the forest handoff accepts only an idle pose completed between the two paints', async () => {
  const { forestBoundary } = await import('./miao-wildlife.mjs')
  const { verifySuzhouHandoff } = await import('./suzhou-encounter-handoff.mjs')
  const stage = { scene: 's192', sceneVisit: 1 }
  const id = 'e3300'
  const pose = { position: [720, 1272], facing: 'down', frame: 7 }
  const command = { kind: 'setEntityFrame', target: { scene: stage.scene, entity: id }, frame: 6 }
  const events = {
    game: {
      phase: 'auto-step',
      actor: 3300,
      before: pose,
      after: { ...pose, frame: 6 },
      occurrence: { ip: 36608, command: { opcode: 20, operands: [6, 0, 0] } },
    },
    reforge: {
      phase: 'leaf-completed',
      occurrence: { self: command.target, timing: 'auto', command: { kind: 'leaf', command } },
    },
  }
  const worldRenders = [
    { scene: 's186', order: 1, atMs: 1 },
    { ...stage, order: 3, atMs: 101 },
    { ...stage, order: 6, atMs: 201 },
  ]
  for (const [engine, event] of Object.entries(events)) {
    const report = {
      fragment: '161',
      engine,
      markers: { start: { frameId: 0 }, end: { frameId: 1 } },
    }
    const rows = worldRenders.map(({ scene, atMs }, index) => ({
      id: index,
      atMs,
      lit: true,
      marks: [],
      slots: [],
      effects: {},
      world: { scene },
      cast: [{ id: 'party' }, ...(index ? [{ id, ...pose, frame: index === 1 ? 7 : 6 }] : [])],
    }))
    const cause = { ...stage, order: 5, ...event }
    const story = { worldRenders, causes: [cause] }
    const inspect = () => verifySuzhouHandoff(rows, report, story, undefined, {}, forestBoundary)
    assert.equal(inspect().handoff.cast[1][4], 6)
    cause.order = 7
    assert.throws(inspect, /chapter handoff/)
    cause.order = 5
    rows[2].cast[1].facing = 'up'
    assert.throws(inspect, /chapter handoff/)
  }
})

test('Guiyin submits the final water tick before parking and preserves the draw queue', async () => {
  const { stripGame } = await import('./baihe-pool-clocks.mjs')
  const { verifySuzhouHandoff } = await import('./suzhou-encounter-handoff.mjs')
  const actor = JSON.parse(
    readFileSync(join(repoRoot, 'data/extracted/data/scene/69.json')),
  ).eventObjects.find((a) => a.id === 1373)
  assert.equal(actor.autoLabel, 'L_35624')
  const command = { op: 'raw', opcode: 135, operands: [0, 0, 0], label: actor.autoLabel }
  const reset = { op: 'end', reset: true, resetTo: 35624, idleFrames: 0 }
  const script = { 35624: command, 35625: reset }
  const updates = [
    {
      order: 2,
      tick: 1,
      before: { ip: 35625, frame: 4 },
      occurrence: { ip: 35625, command: reset },
      after: { ip: 35624, frame: 4 },
    },
    {
      order: 4,
      tick: 2,
      before: { ip: 35624, frame: 4 },
      occurrence: { ip: 35624, command },
      after: { ip: 35625, frame: 0 },
    },
  ]
  const water = {
    id: 'e1373',
    asset: 300,
    position: [592, 1896],
    facing: 'down',
    rect: [565, 1754, 54, 149],
    drawOrder: 67,
  }
  const rows = [4, 4, 0].map((frame, id) => ({
    id,
    atMs: 100 * id,
    lit: true,
    slots: [],
    marks: [],
    effects: {},
    world: { scene: 's069', camera: [400, 1736] },
    cast: [{ id: 'party' }, { ...water, frame }],
  }))
  rows[0].world = { scene: 's068', camera: [736, 784] }
  rows[0].cast = [{ id: 'party' }]
  const report = {
    fragment: '058',
    engine: 'game',
    markers: { start: { frameId: 0 }, end: { frameId: 1 } },
  }
  const worldRenders = rows.map((row) => ({
    atMs: row.atMs,
    scene: row.world.scene,
    order: 2 * row.id + 1,
  }))
  function project(head, _, trace, _source, _pool, tail) {
    const next = stripGame(
      actor,
      { autoCursor: { ip: 35625 }, scriptedFrame: 4 },
      updates,
      [1, 2],
      script,
      5,
    )
    assert.equal(head[0].world.scene, 's068')
    return new Map(
      tail.map((row) => [row.id, new Map([['e1373', next(trace.worldRenders[row.id])]])]),
    )
  }
  const verify = () => verifySuzhouHandoff(rows, report, { worldRenders }, undefined, {}, project)
  assert.equal(verify().handoff.cast[1][4], 0)
  rows[2].cast[1].frame = 4
  assert.throws(verify, /chapter handoff 2/)
  rows[2].cast[1] = { ...water, frame: 0, drawOrder: 66 }
  assert.throws(verify, /chapter handoff 2/)
})
