import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (path) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url)))
const facing = ['down', 'left', 'up', 'right']
const signed = (n) => (n > 32767 ? n - 65536 : n)

// Walk one full circuit. In these six programs random jumps only visit a
// preceding gesture, so both outcomes have the same continuation.
function circuit(commands, start) {
  const result = []
  const offsets = new Map()
  const emit = (...cues) => {
    for (const cue of cues) result.push(cue, ['wait', 100])
  }
  for (let ip = start; ip < commands.length; ip++) {
    const { opcode: code, operands, resetTo, to, advance } = commands[ip]
    // The migration folds end, reset and 0x09 into the preceding hold.
    const end = resetTo === start || to === `L_${start}`
    if (advance || end || code === 9) {
      const wait = result.at(-1)
      assert.equal(wait[0], 'wait')
      wait[1] += code === 9 ? 100 + 40 * operands[0] : 40
      if (end) return result
      continue
    }
    offsets.set(ip, result.length)
    const [x, y, z] = operands
    if (code === 6) {
      assert(y < ip && offsets.has(y))
      emit(['retry', 101 - x, result.length - offsets.get(y)])
    } else if (code === 135) emit(['animate'])
    else if (code === 20) emit(['face', 'down'], ['frame', x])
    else if (code === 15) emit(['face', facing[x]], ['frame', y])
    else if (code === 17) emit(['slow', x + y + z, y - x])
    // 0x6c also advances the animation frame.
    else if (code === 108) emit(['nudge', signed(y), signed(z)], ['animate'])
    else {
      assert(code >= 11 && code <= 14)
      emit(['step', facing[code - 11]])
    }
  }
  assert.fail(`unbounded circuit at ${start}`)
}

function projected(body, target) {
  return body.flatMap((c) => {
    if (c.target) assert.deepEqual(c.target, target)
    switch (c.kind) {
      case 'wait':
        return [['wait', c.ms]]
      case 'repeat':
        return Array.from({ length: c.count }, () => projected(c.body, target)).flat()
      case 'loop': {
        const branch = c.body.at(-1)
        assert.deepEqual(
          [c.mode, branch.kind, branch.cond.kind, branch.cond.cond.kind, branch.then],
          ['forever', 'branch', 'not', 'chance', [{ kind: 'breakLoop' }]],
        )
        assert.deepEqual(branch.else, [{ kind: 'wait', ms: 100 }])
        const gesture = projected(c.body.slice(0, -1), target)
        return [...gesture, ['retry', branch.cond.cond.percent, gesture.length]]
      }
      case 'animEntity':
        return [['animate']]
      case 'setEntityFrame':
        return [['frame', c.frame]]
      case 'setEntityFacing':
        return [['face', c.facing]]
      case 'stepEntity':
        return [['step', c.dir]]
      case 'nudgeEntity':
        return [['nudge', c.dx, c.dy]]
      case 'moveEntity':
        return [[c.speed, c.to.col, c.to.row]]
      default:
        return assert.fail(`unexpected action ${c.kind} on ${target.entity}`)
    }
  })
}

test('Baihe ambient actors retry the stationary gesture and take the source exit exactly once', () => {
  const { commands } = read('data/extracted/events/all.json').segments.find((s) => s.name === 'all')
  const programs = new Map(
    [35858, 35931, 36275, 36235, 36252, 10032].map((ip) => [`L_${ip}`, circuit(commands, ip)]),
  )
  let checked = 0
  for (const scene of ['s049', 's052', 's053', 's108', 's206']) {
    const { eventObjects } = read(`data/extracted/data/scene/${Number(scene.slice(1))}.json`)
    const { entities } = read(`projects/pal/content/scenes/${scene}.json`)
    for (const { id, autoLabel } of eventObjects) {
      const expected = programs.get(autoLabel)
      if (!expected) continue
      checked++
      const entity = `e${id}`
      const flow = entities.find((e) => e.id === entity).behaviors.auto.default.flow
      const body = flow.stages.find((s) => s.id === flow.initial).body
      assert.equal(body.length, 1)
      const [outer] = body
      assert.deepEqual([outer.kind, outer.mode], ['loop', 'forever'])
      assert.deepEqual(
        projected(outer.body, { scene, entity }),
        expected,
        `${scene}/${entity} ${autoLabel}`,
      )
    }
  }
  assert.equal(checked, 39)
})
