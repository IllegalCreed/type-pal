import { isDeepStrictEqual as equal } from 'node:util'
import { actorPx, assetId, visibleWorld } from './world-paint.mjs'

const standingFrame = { down: 0, left: 3, up: 6, right: 9 }

const stride = [0, 1, 0, 2]

export function inspectFieldGait(rows, draws, trace, report, keys) {
  const commits = new Map(
    trace.events
      .filter(({ kind, id }) => kind === 'actor' && id === 'party')
      .map((event) => [event.order, event]),
  )
  const actors = [...commits.values()]
  const frames = rows.filter((row) => visibleWorld(row) && draws.has(row.id))
  return report.route.legs
    .filter(({ context }) => context === 'story')
    .flatMap((leg) => {
      const keysForLeg = keys.filter(({ phase }) => phase === leg.phase)
      const steps = leg.replay.steps.map((step, i) => {
        const nextOrder = leg.replay.steps[i + 1]?.order ?? Infinity
        const row = frames.find((row) => {
          const order = draws.get(row.id).order
          return row.world.scene === leg.scene && order > step.order && order < nextOrder
        })
        const move = commits.get(step.order)
        const state =
          row &&
          actors.findLast(
            ({ order, scene }) =>
              scene === leg.scene && order > step.order && order < draws.get(row.id).order,
          )
        const leader = row?.world.cast.find(({ id }) => id === 'party')
        const ordinary =
          leader?.facing === step.key.slice(5).toLowerCase() &&
          equal(leader.position, actorPx(step.to, report.engine)) &&
          (state ?? move)?.state.walking === true &&
          !row.ink.length &&
          !row.slots.length
        return {
          order: step.order,
          key: step.key,
          frame: row?.id,
          atMs: row?.atMs,
          ordinary,
          resumed: move?.before?.walking === false,
          party: row?.world.cast
            .filter(({ id }) => id === 'party' || id === 'party-member-1')
            .map(({ id, frame, facing, position, asset, rect }) => ({
              id,
              frame,
              facing,
              position,
              asset: assetId(asset),
              size: rect.slice(2),
            })),
        }
      })
      const runs = []
      for (const step of steps) {
        if (!step.ordinary || step.resumed || !runs.at(-1)?.at(-1)?.ordinary) runs.push([])
        runs.at(-1).push(step)
      }
      const valid = new Map()
      for (const run of runs) {
        if (!run[0].ordinary) continue
        for (const id of ['party', 'party-member-1']) {
          const offsets = run.map((step) => {
            const actor = step.party?.find((actor) => actor.id === id)
            return actor?.frame - standingFrame[actor?.facing]
          })
          const admissibleStarts = run[0].resumed ? [1, 3] : [0, 1, 2, 3]
          if (
            (offsets.length < stride.length && !run[0].resumed) ||
            !admissibleStarts.some((phase) =>
              offsets.every((foot, i) => foot === stride[(phase + i) % stride.length]),
            )
          )
            continue
          for (const step of run) {
            if (!valid.has(step.order)) valid.set(step.order, [])
            valid.get(step.order).push(id)
          }
        }
      }
      return keysForLeg
        .filter(({ type }) => type === 'keydown')
        .map((down, index) => {
          const up = keysForLeg.find(
            ({ type, key, order }) => type === 'keyup' && key === down.key && order > down.order,
          )
          return {
            phase: leg.phase,
            key: down.key,
            index,
            down: down.order,
            up: up?.order,
            steps: steps
              .filter(({ order }) => order > down.order && order < up?.order)
              .map((step) => ({ ...step, gaitActors: valid.get(step.order) ?? [] })),
          }
        })
    })
}

export function compareFieldGait(game, reforge) {
  const aligned = new Map()
  const receipts = []
  for (const [index, left] of game.entries()) {
    const right = reforge[index]
    if (
      !right ||
      !equal(
        [left.phase, left.key, left.index, left.steps.length],
        [right.phase, right.key, right.index, right.steps.length],
      )
    )
      continue
    for (const id of ['party', 'party-member-1']) {
      const pairings = left.steps.flatMap((step, stepIndex) => {
        const other = right.steps[stepIndex]
        const a = step.party?.find((pose) => pose.id === id)
        const b = other.party?.find((pose) => pose.id === id)
        return step.gaitActors.includes(id) && other.gaitActors.includes(id) && a && b
          ? [{ step, other, a, b }]
          : []
      })
      if (
        !pairings.length ||
        pairings.some(
          ({ a, b }) =>
            !equal(
              [a.asset, a.position, a.facing, a.size],
              [b.asset, b.position, b.facing, b.size],
            ),
        )
      )
        continue
      const changes = pairings.filter(({ a, b }) => a.frame !== b.frame)
      if (!changes.length) continue
      for (const { step, b } of changes) aligned.set(`${id}/${step.frame}`, b.frame)
      receipts.push({
        id,
        phase: left.phase,
        key: left.key,
        index: left.index,
        game: {
          down: left.down,
          up: left.up,
          frames: pairings.map(({ step, a }) => [step.frame, a.frame]),
        },
        reforge: {
          down: right.down,
          up: right.up,
          frames: pairings.map(({ other, b }) => [other.frame, b.frame]),
        },
      })
    }
  }
  return { aligned, receipts }
}

export function inspectFieldIdleWindows(rows, draws, trace, keys, holds, engine) {
  const input = new Map(keys.map((key, index) => [key.order, { key, index }]))
  const leaderTimeline = trace.events.filter(({ kind, id }) => kind === 'actor' && id === 'party')
  return holds.flatMap((hold, i) => {
    const next = holds[i + 1]
    const before = hold.steps.at(-1)
    const after = next?.steps[0]
    const up = input.get(hold.up)
    const down = input.get(next?.down)
    if (
      next?.phase !== hold.phase ||
      next.key === hold.key ||
      !up ||
      !down ||
      down.index !== up.index + 1 ||
      !(down.key.atMs > up.key.atMs && down.key.atMs - up.key.atMs <= 100) ||
      !before?.ordinary ||
      !after?.ordinary ||
      !(before.atMs < up.key.atMs && after.atMs > down.key.atMs)
    )
      return []
    const start = rows.find(({ id }) => id === before.frame)
    const end = rows.find(({ id }) => id === after.frame)
    const leader = before.party?.find(({ id }) => id === 'party')
    if (!start || !end || !leader || start.world.scene !== end.world.scene) return []
    const phase = rows.filter((row) => {
      const order = draws.get(row.id)?.order
      return order > hold.up && order < next.down && row.atMs < down.key.atMs
    })
    const neutralActors = new Map()
    const actors = ({ party }) =>
      party?.map(({ id, asset, position, facing }) => [id, asset, position, facing])
    const poseUnchanged = (previous, current) =>
      previous?.id === current?.id &&
      previous.asset === assetId(current.asset) &&
      equal(previous.position, current.position) &&
      previous.facing === current.facing
    for (const row of phase) {
      if (
        !visibleWorld(row) ||
        row.world.scene !== start.world.scene ||
        !equal(row.world.camera, start.world.camera) ||
        row.ink.length ||
        row.slots.length ||
        (engine === 'game' ? row.effects.paletteFade !== null : row.effects.paletteFade !== 0)
      )
        return []
      for (const previous of before.party) {
        const actor = row.world.cast.find(({ id }) => id === previous.id)
        if (!poseUnchanged(previous, actor)) return []
        if (previous.frame === actor.frame) continue
        const draw = draws.get(row.id)
        const state = leaderTimeline.findLast(
          ({ order, scene }) => order < draw.order && scene === start.world.scene,
        )
        if (
          actor.frame !== standingFrame[actor.facing] ||
          state?.state.walking !== false ||
          state.order <= hold.up ||
          !equal(actorPx(state.state.position, engine), leader.position) ||
          !before.gaitActors.includes(actor.id) ||
          !after.gaitActors.includes(actor.id)
        )
          return []
        if (!neutralActors.has(actor.id)) neutralActors.set(actor.id, [])
        neutralActors.get(actor.id).push({ frame: row.id, draw: draw.order, state: state.order })
      }
    }
    return [
      {
        phase: hold.phase,
        index: hold.index,
        keys: [hold.key, next.key],
        actors: [actors(before), actors(after)],
        up: { order: hold.up, atMs: up.key.atMs },
        down: { order: next.down, atMs: down.key.atMs },
        before: before.frame,
        after: after.frame,
        neutralActors: Object.fromEntries(neutralActors),
      },
    ]
  })
}

export function compareFieldIdleWindows(game, reforge) {
  const receipts = []
  const allowed = { game: new Set(), reforge: new Set() }
  for (const left of game) {
    const right = reforge.find(({ phase, index }) => phase === left.phase && index === left.index)
    if (
      !right ||
      !equal(left.keys, right.keys) ||
      !equal(left.actors, right.actors) ||
      (!Object.keys(left.neutralActors).length && !Object.keys(right.neutralActors).length)
    )
      continue
    for (const [engine, window] of [
      ['game', left],
      ['reforge', right],
    ])
      for (const [actor, frames] of Object.entries(window.neutralActors))
        for (const { frame } of frames) allowed[engine].add(`${actor}/${frame}`)
    receipts.push({ game: left, reforge: right })
  }
  return { allowed, receipts }
}

export function inspectLeaderPreTurns(rows, draws, report, keys) {
  if (report.engine !== 'reforge') return []
  const storyDraws = rows.flatMap((row) => {
    const native = draws.get(row.id)
    const leader = row.world?.cast.find(({ id }) => id === 'party')
    return native && leader && visibleWorld(row) ? [{ row, native, leader }] : []
  })
  return report.route.legs
    .filter(({ context }) => context === 'story')
    .flatMap((leg) => {
      const subjects = storyDraws.filter(({ row }) => row.world.scene === leg.scene)
      const inputs = keys.filter(({ phase }) => phase === leg.phase)
      return inputs
        .filter(({ type }) => type === 'keydown')
        .flatMap((down) => {
          const up = inputs.find(
            ({ order, type, key }) => order > down.order && type === 'keyup' && key === down.key,
          )
          const stepIndex = leg.replay.steps.findIndex(
            ({ key, order }) => key === down.key && order > down.order && order < up?.order,
          )
          if (stepIndex < 0) return []
          const committed = leg.replay.steps[stepIndex]
          const nextOrder = leg.replay.steps[stepIndex + 1]?.order ?? Infinity
          const expectedFacing = down.key.slice(5).toLowerCase()
          const prior = subjects.findLast(({ native }) => native.order < down.order)
          const moved = subjects.find(
            ({ native }) => native.order > committed.order && native.order < nextOrder,
          )
          if (
            !prior ||
            prior.leader.facing === expectedFacing ||
            !moved ||
            moved.leader.facing !== expectedFacing ||
            !equal(prior.leader.position, actorPx(committed.from, 'reforge')) ||
            !equal(moved.leader.position, actorPx(committed.to, 'reforge')) ||
            assetId(prior.leader.asset) !== 2 ||
            assetId(moved.leader.asset) !== 2
          )
            return []
          const beforeMove = subjects.filter(
            ({ native, row }) =>
              native.order > down.order && native.order < committed.order && row.atMs >= down.atMs,
          )
          const first = beforeMove.findIndex(({ leader }) => leader.facing !== prior.leader.facing)
          if (first < 0) return []
          const turned = beforeMove.slice(first)
          const foot = turned[0].leader.frame - standingFrame[expectedFacing]
          const preceding = beforeMove[first - 1] ?? prior
          if (
            turned.some(
              ({ row, leader }) =>
                leader.facing !== expectedFacing ||
                assetId(leader.asset) !== 2 ||
                leader.frame - standingFrame[expectedFacing] !== foot ||
                foot < 0 ||
                foot > 2 ||
                !equal(leader.position, preceding.leader.position) ||
                !equal(row.world.camera, preceding.row.world.camera) ||
                row.ink.length ||
                row.slots.length,
            ) ||
            foot !== preceding.leader.frame - standingFrame[preceding.leader.facing] ||
            turned[0].row.atMs - down.atMs > 45 ||
            moved.native.atMs - down.atMs > 140 ||
            moved.leader.frame - standingFrame[expectedFacing] < 0 ||
            moved.leader.frame - standingFrame[expectedFacing] > 2
          )
            return []
          return [
            {
              scene: leg.scene,
              phase: leg.phase,
              key: down.key,
              keyOrder: down.order,
              keyAtMs: down.atMs,
              prior: {
                frame: preceding.row.id,
                drawOrder: preceding.native.order,
                pose: preceding.leader,
              },
              moved: {
                frame: moved.row.id,
                drawOrder: moved.native.order,
                pose: moved.leader,
                commitOrder: committed.order,
              },
              frames: turned.map(({ row, native }) => ({
                frame: row.id,
                drawOrder: native.order,
                atMs: row.atMs,
              })),
            },
          ]
        })
    })
}
