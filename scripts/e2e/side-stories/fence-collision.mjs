import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { withRecordedKey } from '../input-ledger.mjs'
import { storyTraceSource } from '../story-trace-source.mjs'

const target = { scene: 's004', position: [102, 79] }
const fromGrid = { col: 102, row: 79, height: 0 }
const occupiedGrid = { col: 101, row: 79, height: 0 }
const blockedKey = 'ArrowLeft'
const minimumAttempts = 3

const gameMovement = '    if (isWalkable(ctx.tilemap, nx, ny, gs.npcs, 0, true)) {'
const gameObserver = `    const canTakeStep = isWalkable(ctx.tilemap, nx, ny, gs.npcs, 0, true)
    const fenceAttempts = (globalThis as { __fenceAttempts?: unknown[] }).__fenceAttempts
    if (fenceAttempts) fenceAttempts.push({
      atMs: performance.now(), tick: gs.frameNum, scene: gs.wNumScene - 1,
      from: [gs.party.x, gs.party.y], to: [nx, ny], facing, accepted: canTakeStep,
      terrainOpen: isWalkable(ctx.tilemap, nx, ny, [], 0, true),
      occupiedBy: gs.npcs.filter(npc => (npc.sState ?? 1) >= 2 && Math.abs(npc.x - nx) + Math.abs(npc.y - ny) * 2 < 16)
        .map(({ id, x, y, sState }) => ({ id, x, y, sState })),
    })
    if (canTakeStep) {`
const reforgeMovement =
  '    motion.recordTrace(debugLayers.collision, activeScene.scene.id, intents, plan.outcomes)'
const reforgeObserver = `    const fenceAttempts = (globalThis as { __fenceAttempts?: unknown[] }).__fenceAttempts
    motion.recordTrace(debugLayers.collision || Boolean(fenceAttempts), activeScene.scene.id, intents, plan.outcomes)
    if (fenceAttempts && plan.outcomes.some(({ actor }) => actor.kind === 'party')) {
      const step = motion.dumpTrace().findLast(row => row.actor === '0:party' && row.worldTick === motion.worldTick)
      if (step) fenceAttempts.push({ ...step, atMs: performance.now() })
    }`

/** Read the ordinary collision decision. Reforge already exposes its native motion trace. */
export function observeFenceMovement(engine) {
  assert(['game', 'reforge'].includes(engine), 'unknown fence observer engine')
  const [file, anchor, observer] =
    engine === 'game'
      ? ['packages/game/src/core/scene-system.ts', gameMovement, gameObserver]
      : ['packages/reforge/src/main.ts', reforgeMovement, reforgeObserver]
  return {
    name: `005-fence-${engine}-movement-evidence`,
    enforce: 'pre',
    apply: 'serve',
    transform(source, id) {
      if (storyTraceSource(id) !== file) return null
      assert.equal(source.split(anchor).length, 2, 'fence observer anchor must be unique')
      return { code: source.replace(anchor, observer), map: null }
    },
  }
}

function blockedByCarpenter(engine, step) {
  if (engine === 'game') {
    return (
      step.scene === 4 &&
      step.facing === 'left' &&
      step.accepted === false &&
      step.terrainOpen === true &&
      equal(step.from, [368, 1448]) &&
      equal(step.to, [352, 1440]) &&
      equal(step.occupiedBy, [{ id: 112, x: 352, y: 1440, sState: 2 }])
    )
  }
  return (
    engine === 'reforge' &&
    step.scene === target.scene &&
    step.actor === '0:party' &&
    step.source === 'player' &&
    step.outcome === 'blocked' &&
    step.blockReason === 'actor:1:e112' &&
    equal(step.from, fromGrid) &&
    equal(step.proposed, occupiedGrid) &&
    equal(step.to, fromGrid)
  )
}

export function hasFenceRejections(engine, attempts) {
  if (!Array.isArray(attempts) || attempts.length < minimumAttempts) return false
  let lastTick = -Infinity
  let lastTime = -Infinity
  for (const step of attempts) {
    if (!Number.isFinite(step?.atMs) || step.atMs < lastTime) return false
    const tick = engine === 'game' ? step.tick : step.worldTick
    if (!Number.isSafeInteger(tick) || tick <= lastTick || !blockedByCarpenter(engine, step))
      return false
    lastTick = tick
    lastTime = step.atMs
  }
  return true
}

function sampleFence(game) {
  const actor = game
    ? window.__tpgs.npcs.find(({ id }) => id === 112)
    : window.__rfScene.entities.find(({ id }) => id === 'e112')
  const collider = !actor
    ? null
    : game
      ? {
          id: actor.id,
          point: [actor.x, actor.y],
          state: actor.sState,
          trigger: actor.triggerLabel,
        }
      : {
          id: actor.id,
          point: [actor.pos.col, actor.pos.row, actor.pos.height],
          hidden: !!actor.hidden,
          collide: !!actor.collide,
        }
  const { order, worldRender } = window.__readErrandDrive(Number.MAX_SAFE_INTEGER)
  return { atMs: performance.now(), collider, order, world: worldRender }
}

/** Hold one genuine key through three native movement attempts and release it on every exit. */
export async function verifyFenceHold({ engine, page, report, phase, scene, control, ready, at }) {
  assert(at(await control(), target), `${phase}: wrong starting point`)
  assert.equal(scene, target.scene)
  const game = engine === 'game'
  const from = await page.evaluate(sampleFence, game)
  const metadata = { phase, scene, scope: 'story', reason: 'attempt to walk left into Lin' }
  await page.evaluate(() => {
    window.__fenceAttempts = []
  })
  let attemptRows
  try {
    await withRecordedKey({
      keyboard: page.keyboard,
      key: blockedKey,
      metadata,
      onInput: (event) => report.actions.push(event),
      async body() {
        const result = await page.waitForFunction(
          (minimum) => (window.__fenceAttempts.length >= minimum ? window.__fenceAttempts : false),
          minimumAttempts,
          { timeout: 5000, polling: 'raf' },
        )
        try {
          attemptRows = await result.jsonValue()
        } finally {
          await result.dispose()
        }
      },
    })
  } finally {
    // Preserve the input failure if the page closed before the diagnostic could be disarmed.
    await page
      .evaluate(() => {
        window.__fenceAttempts = undefined
      })
      .catch(() => {})
  }
  const after = await control()
  assert(at(after, target) && ready(after), `${phase}: lost control or crossed the carpenter`)
  assert.equal(after.facing, 'left')
  const to = await page.evaluate(sampleFence, game)
  assert.equal(from.world.sceneVisit, to.world.sceneVisit)
  assert(
    hasFenceRejections(engine, attemptRows),
    `${phase}: native input did not hit Lin three times`,
  )
  return { input: { ...metadata, key: blockedKey }, from, to, attemptRows, stillInControl: true }
}
