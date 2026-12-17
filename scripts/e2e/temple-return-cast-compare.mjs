import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { verifyChaseCycle } from './temple-return-chase-compare.mjs'

// The three villagers can pause at chance branches. Their paths, steps and sprites are authored.
const villageWalks = { e91: [36252, 36274], e92: [36275, 36310], e93: [36311, 36364] }
const deltas = [
  [-4, 2],
  [-4, -2],
  [4, -2],
  [4, 2],
]
export const actorFoot = (engine, pos) =>
  engine === 'game' ? pos : [16 * (pos[0] - pos[1]), 8 * (pos[0] + pos[1]) - 16 * (pos[2] ?? 0)]

/** Reconstruct every camera-clipped draw list from native render spans, including its z-order. */
export function verifyTimedCast(presentation, story) {
  const { engine, worlds, frames } = presentation
  const passes = story.worldRenders.map((r) => ({ ...r, drawList: [] }))
  // Index the finite list of recorded paints. A corrupted end id must
  // never control the size or duration of a replay.
  const indices = new Map(passes.map((pass, index) => [pass.renderId, index]))
  assert.equal(indices.size, passes.length, 'duplicate native render')
  for (const row of story.events) {
    if (row.kind !== 'actor-render' || row.state.drawStatus !== 'drawn') continue
    const s = row.state
    const [x, y, w, h] = s.geometry.worldRect
    const pose = [
      row.id,
      actorFoot(engine, s.position),
      s.facing,
      s.frame,
      s.frameResourceId,
      s.geometry.worldRect,
    ]
    const start = indices.get(row.renderId)
    const lastId = row.throughRenderId ?? row.renderId
    const end = indices.get(lastId)
    assert(
      start !== undefined &&
        end !== undefined &&
        start <= end &&
        end - start === lastId - row.renderId,
      'invalid native render span',
    )
    for (let i = start; i <= end; i++) {
      const pass = passes[i]
      assert(
        pass.scene === row.scene && pass.sceneVisit === row.sceneVisit,
        'draw crosses a scene visit',
      )
      const camera = pass.view.camera
      if (x + w > camera.x && y + h > camera.y && x < camera.x + 320 && y < camera.y + 200)
        pass.drawList.push({ order: s.drawOrder, pose })
    }
  }
  for (const p of passes) p.drawList.sort((a, b) => a.order - b.order)
  const findings = new Map()
  let checked = 0,
    paints = 0,
    maxSkewMs = 0,
    previousRenderId = -1,
    cursor = -1
  for (const frame of frames) {
    if (!frame.painted || frame.effects.battle) continue
    const world = worlds[frame.world]
    if (!world) continue
    // Only the last native world pass submitted before this presentation may explain its cast.
    while (cursor + 1 < passes.length && passes[cursor + 1].atMs <= frame.atMs) cursor++
    const pass = passes[cursor]
    const actual = world.cast.map((p) => [
      p.id,
      p.position,
      p.facing,
      p.frame,
      p.frameResourceId,
      p.rect,
    ])
    const expected = pass?.drawList.map((d) => d.pose)
    const skew = frame.atMs - (pass?.atMs ?? -Infinity)
    if (
      pass?.scene !== world.scene ||
      !equal(world.camera, [pass.view.camera.x, pass.view.camera.y]) ||
      !equal(actual, expected) ||
      pass.renderId <= previousRenderId
    ) {
      if (!findings.has(world.scene))
        findings.set(world.scene, {
          issue: 'presented-cast-differs-from-last-native-draw',
          scene: world.scene,
          frame: frame.id,
          atMs: frame.atMs,
          nativeRenderId: pass?.renderId,
          expected,
          actual,
        })
    } else maxSkewMs = Math.max(maxSkewMs, skew)
    if (pass) previousRenderId = pass.renderId
    checked += actual.length
    paints++
  }
  assert(checked > 0 && paints > 0, 'no presented actor was bound to a native draw')
  return { checked, paints, maxSkewMs, findings: [...findings.values()] }
}

function villagePath(source, commands, window) {
  const path = [[source.x, source.y]]
  const poses = new Set()
  let facing = source.direction
  const allow = (frame) => poses.add(JSON.stringify([path.at(-1), facing, frame]))
  const walking = () => {
    for (let i = 0; i < source.nSpriteFrames; i++) allow(facing * source.nSpriteFrames + i)
  }
  walking()
  for (const command of commands.slice(window[0], window[1] + 1)) {
    const step = deltas[command.opcode - 11]
    if (step) {
      const prev = path.at(-1)
      path.push([prev[0] + step[0], prev[1] + step[1]])
      facing = command.opcode - 11
      walking()
    } else if (command.opcode === 0x14) {
      // PAL's absolute gesture faces south. It is legal only where this instruction runs.
      facing = 0
      allow(command.operands[0])
      walking()
    }
  }
  assert(path.length > 1 && equal(path.at(-1), path[0]), 'original village walk is a closed path')
  return { path, poses }
}

/** A visible pose must come from its own native field action and an original legal trajectory. */
export function verifyAmbientActors(
  views,
  story,
  engine,
  original,
  commands,
  predecessor,
  spriteProof,
  sceneRuntime = predecessor.sceneRuntime,
) {
  const game = engine === 'game'
  const fromAuto = new Map(
    story.causes
      .filter((r) => r.phase === 'run-started' && r.author?.channel === 'auto')
      .map((r) => [r.runId, r.author]),
  )
  const proof = {}
  const playerTicks = story.events
    .filter(
      (e) =>
        e.scene === 's006' &&
        e.id === 'party' &&
        e.source === (game ? 'commit:tickSceneInput' : 'commit:player.input') &&
        e.before &&
        !equal(e.before.position, e.state.position),
    )
    .slice(0, -1)
    .map((e) => e.tick)
  assert(playerTicks.length > 0)
  for (const [key, draw] of Object.entries(views.actors)) {
    const [scene, id] = key.split('/')
    const source = original[scene][id]
    if (scene === 's004' && (source.autoLabel || id === 'e88')) {
      const window = villageWalks[id]
      const cycle = window && villagePath(source, commands, window)
      const allowed = cycle?.path ?? [[source.x, source.y]]
      const wrong = draw.poses.find((p) => !allowed.some((x) => equal(p.position, x)))
      if (wrong)
        views.findings.push({
          issue: 'ambient-actor-left-original-village-path',
          scene,
          id,
          wrong,
          allowed,
        })
      if (cycle) {
        const wrongPose = draw.poses.find(
          (p) =>
            !cycle.poses.has(
              JSON.stringify([
                p.position,
                ['down', 'left', 'up', 'right'].indexOf(p.facing),
                p.frame,
              ]),
            ),
        )
        if (wrongPose)
          views.findings.push({
            issue: 'impossible-pose-on-original-village-walk',
            scene,
            id,
            wrongPose,
          })
      }
      if (
        !window &&
        source.nSpriteFrames === 0 &&
        draw.poses.some((p) => p.facing !== ['down', 'left', 'up', 'right'][source.direction])
      )
        views.findings.push({
          issue: 'wrong-facing-on-stationary-village-sprite',
          scene,
          id,
          expected: source.direction,
        })
      const calls = story.causes.filter(
        (r) =>
          r.scene === scene &&
          (game
            ? r.phase === 'command' && r.channel === 'auto' && r.actor === Number(id.slice(1))
            : r.phase === 'leaf-completed' && fromAuto.get(r.runId)?.entity === id),
      )
      if (game) for (const call of calls) assert.deepEqual(call.command, commands[call.ip])
      const activated = id === 'e88'
      const resumed =
        activated &&
        (game
          ? predecessor.gs.allEventObjects.find((e) => e.id === 88)?.autoLabel === 'L_840'
          : sceneRuntime?.s004?.automatic?.e88?.cursor?.behavior === 'legacy-001')
      const selection =
        activated &&
        story.causes.some((r) => {
          if (r.scene !== scene) return false
          if (game)
            return (
              r.phase === 'command' &&
              r.actor === 87 &&
              r.ip === 836 &&
              equal(r.command, commands[836])
            )
          const command = r.occurrence?.command?.command
          return (
            r.phase === 'leaf-completed' &&
            fromAuto.get(r.runId)?.entity === 'e87' &&
            command?.kind === 'selectEntityBehavior' &&
            command.target.entity === 'e88' &&
            command.channel === 'auto' &&
            command.selection.kind === 'use'
          )
        })
      if (
        !calls.length &&
        (!activated || draw.poses.some((p) => p.frame !== source.currentFrameNum))
      )
        views.findings.push({ issue: 'missing-village-animation-caller', scene, id })
      if (
        activated &&
        !selection &&
        !resumed &&
        draw.poses.some((p) => p.frame !== source.currentFrameNum)
      )
        views.findings.push({ issue: 'village-response-was-not-activated', scene, id })
      if (
        activated &&
        draw.poses.some((p) => p.facing !== 'down' || p.frame > source.currentFrameNum)
      )
        views.findings.push({ issue: 'wrong-village-response-sprite', scene, id })
      const chanceCalls = game
        ? calls.filter((r) => r.command.opcode === 6).length
        : story.causes.filter(
            (r) =>
              r.scene === scene &&
              r.phase === 'command' &&
              fromAuto.get(r.runId)?.entity === id &&
              r.occurrence?.command?.kind === 'branch' &&
              r.occurrence.command.cond?.kind === 'chance',
          ).length
      proof[key] = {
        source: source.autoLabel ?? 'L_836 selects L_840',
        steps: allowed,
        autoCommands: calls.length,
        chanceCalls,
        selection,
        resumed,
      }
      continue
    }
    if (scene !== 's006' || !source.autoLabel) continue
    const chase = commands[Number(source.autoLabel.slice(2))]
    if (chase?.opcode !== 0x4c) continue
    const relevant = story.events.filter(
      (r) => r.scene === scene && r.id === id && r.kind === 'actor',
    )
    const saved = game
      ? predecessor.gs.allEventObjects.find((e) => e.id === Number(id.slice(1)))
      : predecessor.world.script.entityPos?.[scene]?.[id]
    const entrance = game
      ? [saved.x, saved.y]
      : saved
        ? actorFoot(engine, [saved.col, saved.row])
        : [source.x, source.y]
    const initialFacing = game ? saved.facing : sceneRuntime?.[scene]?.entities?.[id]?.facing
    const initial = relevant.find(
      (r) => r.state?.position?.length && equal(actorFoot(engine, r.state.position), entrance),
    )
    if (!initial)
      views.findings.push({
        issue: 'chase-position-not-restored-from-predecessor',
        scene,
        id,
        entrance,
      })
    const moves = relevant.filter(
      (r) =>
        r.source === (game ? 'commit:monsterChasePlayer' : 'commit:meta.entity.pos') &&
        r.before &&
        !equal(r.state.position, r.before.position),
    )
    const positions = [entrance]
    for (const move of moves) {
      const a = actorFoot(engine, move.before.position),
        b = actorFoot(engine, move.state.position)
      if (chase.operands[2]) {
        const speed = chase.operands[1] || 4
        if (Math.abs(b[0] - a[0]) !== 2 * speed || Math.abs(b[1] - a[1]) !== speed)
          views.findings.push({
            issue: 'wrong-original-chase-stride',
            scene,
            id,
            order: move.order,
            before: a,
            after: b,
            speed,
          })
      }
      positions.push(b)
    }
    const detached = draw.poses.find((p) => !positions.some((pos) => equal(pos, p.position)))
    if (detached)
      views.findings.push({
        issue: 'drawn-enemy-detached-from-native-chase',
        scene,
        id,
        detached,
        first: positions[0],
      })
    const firstVisible = views.handoffs
      .find((h) => h.firstVisible?.scene === scene)
      ?.firstVisible.cast.find((p) => p.id === id)
    if (
      firstVisible &&
      (!equal(firstVisible.position, entrance) ||
        (initialFacing && firstVisible.facing !== initialFacing))
    )
      views.findings.push({
        issue: 'first-visible-chase-pose-does-not-match-save',
        scene,
        id,
        entrance,
        initialFacing,
        firstVisible,
      })
    if (game && firstVisible && saved.nSpriteFrames !== 3) {
      const frame =
        ['down', 'left', 'up', 'right'].indexOf(saved.facing) * saved.nSpriteFrames +
        saved.scriptedFrame
      if (frame !== firstVisible.frame)
        views.findings.push({
          issue: 'first-visible-chase-frame-does-not-match-save',
          scene,
          id,
          frame,
          firstVisible,
        })
    }
    proof[key] = {
      source: source.autoLabel,
      entrance,
      initialFacing,
      moves: moves.length,
      range: chase.operands[0],
      speed: chase.operands[1],
      animation: verifyChaseCycle(
        views,
        story,
        engine,
        source,
        predecessor,
        spriteProof.frameCounts[`sprite.pal.${String(source.spriteNum).padStart(3, '0')}`],
        playerTicks,
        sceneRuntime,
      ),
    }
  }
  return proof
}
