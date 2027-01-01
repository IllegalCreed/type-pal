import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import { motionSession } from './motion-session-fixture.mjs'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'
import { verifyStoryMotion, verifyStoryPartyMotion } from './story-motion-contract.mjs'
import { verifyStoryHolds } from './story-presentation-intent.mjs'

test('cadence evidence rejects a missing tick at a fractional RAF deadline', async (t) => {
  const { motion, causes, errors } = await motionSession(t)
  // A captured Suzhou step crosses the 4096 ms binary precision boundary.
  // The preceding frame is actually early. Only the last one owes a step.
  let previous = 4072.4
  for (const now of [4072.4, 4089, 4105.7, 4122.4, 4139, 4155.7, 4172.4]) {
    globalThis.__openingCauseFrame({ now, realNow: now, frozen: false, stepping: false })
    motion.advanceCadence(now - previous, false)
    previous = now
  }
  assert.deepEqual(errors, [])
  const verify = (events) =>
    verifyStoryMotion({ causes: events, worldRenders: [] }, verifyMotionSlotLifetimes(events), [])
  verify(causes)
  const lost = structuredClone(causes)
  const last = lost.findLast((e) => e.phase === 'cadence')
  assert.deepEqual(last.after, { tick: 1, accumulator: 0 })
  last.after = { tick: 0, accumulator: last.before.accumulator + last.dt }
  assert.throws(() => verify(lost), /world cadence lost/)
})

test('slow actor strides account for freezes, rest beats and script authority', async (t) => {
  const { server, motion, actor, start, target, causes, errors, nextOrder } = await motionSession(t)
  const { walkTick, consumeScheduledMoveRest, restAfterMoveAttempt } =
    await server.ssrLoadModule('/src/entity-walk.ts')
  const commits = [],
    draws = []
  let now = 0
  globalThis.__openingCauseFrame({ now, realNow: now, frozen: false, stepping: false })
  motion.advanceCadence(0, false)
  const run = await start({
    kind: 'moveEntity',
    target,
    to: { col: 0.5, row: 0, height: 0 },
    speed: 'slow',
  })
  for (const [dt, frozen, held] of [
    [60, false, false],
    [40, false, false],
    [100, true, false],
    [100, false, false],
    [100, false, true],
    [100, false, false],
  ]) {
    now += dt
    if (held) motion.coordinator.authority.set('e62', { kind: 'script' })
    else motion.coordinator.authority.delete('e62')
    globalThis.__openingCauseFrame({ now, realNow: now, frozen: false, stepping: false })
    if (motion.advanceCadence(dt, frozen) && !held) {
      const cadence = consumeScheduledMoveRest(run.slot.speed, run.slot.slowRestPending)
      run.slot.slowRestPending = cadence.restPending
      if (cadence.attempt) {
        const before = actor.pos,
          result = walkTick(actor.pos, run.slot.to, run.slot.speed)
        actor.pos = result.pos
        commits.push({
          order: nextOrder(),
          tick: motion.worldTick,
          scene: 's003',
          sceneVisit: 1,
          from: [before.col, before.row],
          to: [actor.pos.col, actor.pos.row],
        })
        run.slot.slowRestPending = restAfterMoveAttempt(run.slot.speed)
        if (result.done) {
          run.slot.commitSettlement()
          run.slot.resolve()
          await run.done
        }
      }
    }
    draws.push({
      order: nextOrder(),
      sceneVisit: 1,
      causalFrame: causes.findLast((event) => event.phase === 'clock').clock,
    })
  }
  assert.deepEqual(actor.pos, { col: 0.5, row: 0, height: 0 })
  const verify = (events, steps = commits) =>
    verifyStoryMotion(
      { causes: events, worldRenders: draws },
      verifyMotionSlotLifetimes(events),
      [target],
      () => steps,
    )
  assert.equal(verify(causes)[0].commits.length, 2)
  const through = draws[2].order,
    prefix = {
      causes: causes.filter((e) => e.order <= through),
      worldRenders: draws.slice(0, 3),
      renderScope: { afterOrder: 0, throughOrder: through },
    },
    prefixMotion = verifyStoryMotion(
      prefix,
      verifyMotionSlotLifetimes(prefix.causes),
      [target],
      () => commits.filter((e) => e.order <= through),
    )
  assert.equal(
    verifyStoryHolds(prefix, [target], {
      motion: prefixMotion,
      partyMotion: [],
      waits: [],
      dialogues: [],
    }).length,
    3,
  )
  assert.throws(
    () =>
      verifyStoryHolds(prefix, [target], {
        motion: prefixMotion.map((route) => ({ ...route, terminal: 'motion-slot-settled' })),
        partyMotion: [],
        waits: [],
        dialogues: [],
      }),
    /unexplained draw after moveEntity/,
  )
  assert.throws(() => verify(causes, commits.slice(1)), /motion step|preceding position/)
  const late = structuredClone(commits)
  late[0].tick++
  assert.throws(() => verify(causes, late), /motion step/)
  const missingCadence = causes.filter((event) => !(event.phase === 'cadence' && event.dt === 60))
  assert.throws(() => verify(missingCadence), /continuity|cadence/)
  const omittedTake = structuredClone(causes)
  omittedTake.find(
    (event) => event.phase === 'cadence' && event.lifecycle.authority.e62,
  ).lifecycle.authority = {}
  assert.throws(() => verify(omittedTake), /motion step/)
  assert.deepEqual(errors, [])
})

test('the live party branch clears the authored pose on displacement and acknowledges arrival', async (t) => {
  const { server, motion, player, start, causes, errors } = await motionSession(t)
  const { partyWalkTick } = await server.ssrLoadModule('/src/entity-walk.ts')
  player.pos.col = 0.5
  let now = 0
  const file = 'packages/reforge/src/main.ts',
    source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  const code = instrumentOpeningTrace(source, file).code,
    ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const branches = []
  function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === 'advancePartyStep')
      branches.push(node)
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.equal(branches.length, 1, 'expected one live party movement branch')
  const [branch] = branches
  const motionContinuations = []
  let arrivalResets = 0
  const pointSources = []
  const originalPartyHook = globalThis.__openingCausePartyMotion
  globalThis.__openingCausePartyMotion = (phase, ...args) => {
    if (phase === 'step')
      assert.equal(
        pointSources.at(-1),
        'commit:player.pos',
        'causal snapshot ran before original position commit',
      )
    return originalPartyHook(phase, ...args)
  }
  const deps = {
    clearArrivalPose() {
      arrivalResets++
    },
    __openingPoint: (source) => pointSources.push(source),
    motion,
    player,
    partyWalkTick,
    settleWalkAnimation: (await server.ssrLoadModule('/src/sprite-anim.ts')).settleWalkAnimation,
    trail: [],
    pushTrail() {},
    deriveFollowers() {},
    updateCamera() {},
    worldPresentation: { clearPartyPoses() {} },
    motionContinuations,
  }
  const advance = new Function(
    'deps',
    ts.transpile(
      `
        const {${Object.keys(deps)}} = deps
        let walking = false, facing = 'down', stepFrame = 0
        let scriptedPartyLandingNeedsPaint = false
        let authoredPartyFacing = { owner: { running: true }, facing: 'left' }
        ${branch.getText(ast)}
        return () => {
          if (motion.partyMove) advancePartyStep(motion.partyMove, false)
          return authoredPartyFacing
        }
      `,
      { target: ts.ScriptTarget.ES2022 },
    ),
  )(deps)
  assert.equal(advance().facing, 'left', 'without displacement the authored pose remains')
  globalThis.__openingCauseFrame({ now, realNow: now, frozen: false, stepping: false })
  const run = await start({
    kind: 'moveParty',
    to: { col: 1.25, row: 0, height: 0 },
    speed: 'normal',
  })
  for (let i = 0; i < 2; i++) {
    now += 100
    globalThis.__openingCauseFrame({ now, realNow: now, frozen: false, stepping: false })
    assert(motion.advanceCadence(100, false))
    assert.equal(advance(), null, 'committed party displacement releases the authored pose')
    assert.equal(arrivalResets, i + 1)
    assert.deepEqual(player.pos, { col: i === 0 ? 0.875 : 1.25, row: 0, height: 0 })
    assert.equal(motionContinuations.length, i, 'only arrival queues the acknowledgement')
    for (const resume of motionContinuations.splice(0)) resume()
    await new Promise(setImmediate)
  }
  await run.done
  assert.equal(verifyStoryPartyMotion({ causes })[0].commits.length, 2)
  const steps = causes.filter((event) => event.phase === 'party-motion-step')
  // A live prefix owes the next cadence even before it has any terminal receipt.
  const omittedLast = causes.filter((event) => event.order < steps[1].order)
  assert.throws(() => verifyStoryPartyMotion({ causes: omittedLast }), /eligible step/)
  const wrongTarget = structuredClone(causes),
    wrongRegistration = wrongTarget.find((event) => event.phase === 'party-motion-registered')
  wrongRegistration.to = { ...wrongRegistration.to, col: 2 }
  assert.throws(() => verifyStoryPartyMotion({ causes: wrongTarget }), /endpoint/)
  const lostStep = causes.filter((event) => event !== steps[0])
  assert.throws(() => verifyStoryPartyMotion({ causes: lostStep }), /origin/)
  assert.deepEqual(errors, [])
})
