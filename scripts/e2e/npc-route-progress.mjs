import source from '../../data/extracted/events/all.json' with { type: 'json' }
import { canonicalPosition } from './coordinate-evidence.mjs'
import { canonicalScenes } from './entity-action-contract.mjs'
import { movementDirections } from './npc-observation.mjs'

const sourceCommands = source.segments[0].commands
function authoredMoveTargets(scene, entity) {
  const flow = canonicalScenes[scene]?.entities.find((candidate) => candidate.id === entity)
    ?.behaviors?.auto?.default?.flow
  if (!flow) return []
  const targets = []
  const visit = (commands) => {
    for (const command of commands ?? []) {
      if (command.kind === 'moveEntity' && command.target?.entity === entity)
        targets.push(command.to)
      if (command.kind === 'loop') visit(command.body)
      if (command.kind === 'branch') {
        visit(command.then)
        visit(command.else)
      }
    }
  }
  for (const stage of flow.stages ?? []) visit(stage.body)
  return targets
}

function hasSourceCalls(transitions, routes, targets, id) {
  return transitions.every((transition) =>
    routes.source.some((call) => {
      if (
        call.actor !== id ||
        call.scene !== transition.scene ||
        call.sceneVisit !== transition.sceneVisit ||
        call.from >= transition.order ||
        call.to <= transition.order ||
        JSON.stringify(canonicalPosition(call.before.position)) !==
          JSON.stringify(transition.from) ||
        JSON.stringify(canonicalPosition(call.after.position)) !== JSON.stringify(transition.to)
      )
        return false
      return call.commands.some((ip) => {
        const command = sourceCommands[ip]
        if (command?.op !== 'raw' || ![0x10, 0x11].includes(command.opcode)) return false
        const [x, y, height] = command.operands
        return targets.some(
          (target) =>
            JSON.stringify([target.col, target.row]) ===
            JSON.stringify(canonicalPosition([x * 32 + height * 16, y * 16 + height * 8])),
        )
      })
    }),
  )
}
function hasAuthoredCommits(transitions, routes, targets, id) {
  return transitions.every((transition) =>
    routes.authored.some(
      (route) =>
        route.actor === id &&
        route.scene === transition.scene &&
        route.sceneVisit === transition.sceneVisit &&
        route.timing === 'auto' &&
        route.command.kind === 'moveEntity' &&
        targets.some(
          (target) =>
            JSON.stringify([target.col, target.row, target.height]) ===
            JSON.stringify([route.command.to.col, route.command.to.row, route.command.to.height]),
        ) &&
        route.commits.some(
          (commit) =>
            commit.order === transition.order &&
            JSON.stringify(commit.from) === JSON.stringify(transition.from) &&
            JSON.stringify(commit.to.slice(0, 2)) === JSON.stringify(transition.to),
        ),
    ),
  )
}

function followsPrefix(points, routeMovement, otherRouteMovement, finalGame, finalReforge) {
  const sign = (value) => (value === 0 ? 0 : value > 0 ? 1 : -1)
  const legFor = (point) =>
    points.findIndex((from, index) => {
      const to = points[index + 1]
      if (!to) return false
      const horizontal = from[1] === to[1] && point[1] === from[1]
      const vertical = from[0] === to[0] && point[0] === from[0]
      return (
        (horizontal || vertical) &&
        point[0] >= Math.min(from[0], to[0]) &&
        point[0] <= Math.max(from[0], to[0]) &&
        point[1] >= Math.min(from[1], to[1]) &&
        point[1] <= Math.max(from[1], to[1])
      )
    })
  const gameLeg = legFor(finalGame),
    reforgeLeg = legFor(finalReforge),
    authoredDirections = points
      .slice(1)
      .map((to, index) => [sign(to[0] - points[index][0]), sign(to[1] - points[index][1])]),
    matchesPrefix = (directions, leg) =>
      leg >= 0 &&
      directions.length === leg + 1 &&
      JSON.stringify(directions) === JSON.stringify(authoredDirections.slice(0, leg + 1))
  // A corner belongs to both adjacent legs. Direction-wide maximum strides
  // are not interchangeable: two executed legs may use different speeds.
  // Exact strides above come from each verified native call / authored slot.
  const routeSteps = (transitions) =>
    transitions.every((transition) => {
      const delta = transition.to.map((value, index) => value - transition.from[index])
      return (
        delta.filter((value) => value !== 0).length === 1 &&
        points.some((from, index) => {
          const to = points[index + 1]
          if (
            !to ||
            JSON.stringify(delta.map(sign)) !==
              JSON.stringify(to.map((value, axis) => sign(value - from[axis])))
          )
            return false
          return [transition.from, transition.to].every((point) =>
            point.every(
              (value, axis) =>
                value >= Math.min(from[axis], to[axis]) && value <= Math.max(from[axis], to[axis]),
            ),
          )
        })
      )
    })
  return (
    matchesPrefix(routeMovement.directions, gameLeg) &&
    matchesPrefix(otherRouteMovement.directions, reforgeLeg) &&
    routeSteps(routeMovement.transitions) &&
    routeSteps(otherRouteMovement.transitions)
  )
}

export function hasAuthoredRouteProgress({
  id,
  scene,
  storyTiming,
  left,
  right,
  gameDraws,
  reforgeDraws,
}) {
  if (id === 'party' || storyTiming?.status !== 'passed') return false
  const report = storyTiming.reportingRoute?.entity === id && storyTiming.reportingRoute
  const beforeReport = (value, engine) => {
    if (!report) return value
    const transitions = value.transitions.filter((step) => step.order < report.resets[engine])

    return { transitions, directions: movementDirections(transitions) }
  }
  const routeMovement = beforeReport(left.movement, 'game')
  const otherRouteMovement = beforeReport(right.movement, 'reforge')
  if (!routeMovement.directions.length || !otherRouteMovement.directions.length) return false
  const initialGame = canonicalPosition(left.transitions[0]?.state?.position),
    initialReforge = canonicalPosition(right.transitions[0]?.state?.position),
    finalGame = report
      ? routeMovement.transitions.at(-1)?.to
      : canonicalPosition(left.transitions.at(-1)?.state?.position),
    finalReforge = report
      ? otherRouteMovement.transitions.at(-1)?.to
      : canonicalPosition(right.transitions.at(-1)?.state?.position),
    gameCoverage = storyTiming.gamePresentation?.find((actor) => actor.id === id),
    reforgeCoverage = storyTiming.presentation?.actors.find((actor) => actor.id === id),
    targets = authoredMoveTargets(scene, id),
    points = [initialGame, ...targets.map((target) => [target.col, target.row])]
  if (
    !initialGame ||
    !initialReforge ||
    !finalGame ||
    !finalReforge ||
    JSON.stringify(initialGame) !== JSON.stringify(initialReforge) ||
    !gameCoverage ||
    !reforgeCoverage ||
    gameCoverage.draws !== gameDraws ||
    reforgeCoverage.draws !== reforgeDraws
  )
    return false
  const routes = storyTiming.routeEvidence
  if (!routes) return false

  return (
    hasSourceCalls(routeMovement.transitions, routes, targets, id) &&
    hasAuthoredCommits(otherRouteMovement.transitions, routes, targets, id) &&
    followsPrefix(points, routeMovement, otherRouteMovement, finalGame, finalReforge)
  )
}
