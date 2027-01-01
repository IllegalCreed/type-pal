import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  authoredAutomaticLanguage,
  compareAutomaticLanguages,
  sourceAutomaticLanguage,
} from './automatic-language-contract.mjs'

const read = (path) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url)))
const facing = ['down', 'left', 'up', 'right']
const signed = (n) => (n > 32767 ? n - 65536 : n)

// Walk one full circuit. In these four programs random jumps only visit a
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

function projected(body, target, immediateRetry = false) {
  return body.flatMap((c) => {
    if (c.target) assert.deepEqual(c.target, target)
    switch (c.kind) {
      case 'wait':
        return [['wait', c.ms]]
      case 'repeat':
        return Array.from({ length: c.count }, () =>
          projected(c.body, target, immediateRetry),
        ).flat()
      case 'loop': {
        if (immediateRetry) {
          const retry = c.mode === 'forever'
          const gesture = retry ? c.body.slice(0, -1) : c.body
          const cond = retry ? c.body.at(-1).cond : c.cond
          assert.equal(cond.kind, 'chance')
          if (retry) {
            assert.deepEqual(
              gesture.map((op) => op.kind),
              target.entity === 'e816'
                ? ['setEntityFacing', 'setEntityFrame', 'wait']
                : ['animEntity', 'wait'],
            )
            assert.deepEqual(c.body.at(-1), {
              kind: 'branch',
              cond,
              then: [{ kind: 'continueLoop' }],
              else: [{ kind: 'breakLoop' }],
            })
          } else {
            assert.equal(c.mode, 'while')
            assert.deepEqual(gesture, [
              { kind: 'animEntity', target },
              { kind: 'wait', ms: 100 },
            ])
          }
          return [...(retry ? projected(gesture, target) : []), ['retry', cond.percent]]
        }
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

// A scheduled self-step lands on the next beat. A synchronous 0x6c
// nudge and its wing change must both reach the same draw. PAL's random
// retry redraws the previous gesture immediately, and reset costs one beat.
const displacement = [
  [-4, 2],
  [-4, -2],
  [4, -2],
  [4, 2],
]
function flight(commands, start) {
  const result = []
  for (let ip = start; ip < commands.length; ip++) {
    const { opcode, operands, resetTo } = commands[ip]
    const tick = ip - start
    if (resetTo === start) return [...result, [tick + 1, 'end']]
    const [a, b, c] = operands
    if (opcode === 6) {
      assert.deepEqual([b, commands[b].opcode], [ip - 1, 135])
      result.push([tick, 'retry', 101 - a])
      continue
    }
    if (opcode === 108) {
      assert.equal(a, 65535)
      result.push([tick, 'nudge', signed(b), signed(c)])
    } else if (opcode !== 135) {
      assert(opcode >= 11 && opcode <= 14)
      result.push(
        [tick, 'face', facing[opcode - 11]],
        [tick, 'nudge', ...displacement[opcode - 11]],
      )
    }
    result.push([tick, 'animate'])
  }
  assert.fail('missing flight reset')
}

function flightClock(actions) {
  let tick = 0
  const result = []
  for (const [kind, ...args] of actions) {
    if (kind === 'wait') {
      assert(args[0] === 100 || args[0] === 200)
      tick += args[0] / 100
    } else if (kind === 'step') {
      tick++
      result.push(
        [tick, 'face', args[0]],
        [tick, 'nudge', ...displacement[facing.indexOf(args[0])]],
        [tick, 'animate'],
      )
    } else result.push([tick, kind, ...args])
  }
  return [...result, [tick, 'end']]
}

// A normal move owns its arrival beat. 0x0f sets both pose fields on
// the following beat, but another move can be queued at arrival itself.
function riders(commands, start) {
  const result = []
  for (let ip = start; ip < commands.length; ip++) {
    const { opcode, operands, to } = commands[ip]
    if (to === `L_${start}`) return result
    const [x, y, h] = operands
    if (opcode === 9) result.push(['wait', x * 100])
    else if (opcode === 6) {
      assert.equal(y, start)
      result.push(['retry', 101 - x])
    } else {
      if (opcode === 15) result.push(['face', facing[x]], ['frame', y])
      else {
        assert.equal(opcode, 16)
        result.push(['normal', x + y + h, y - x])
      }
      const next = commands[ip + 1]
      if ([6, 15].includes(next.opcode ?? commands[start].opcode)) result.push(['wait', 100])
    }
  }
  assert.fail('missing rider loop')
}

function verifyScenes(scenes, entries, project) {
  const { commands } = read('data/extracted/events/all.json').segments.find((s) => s.name === 'all')
  const programs = new Map(entries.map((ip) => [`L_${ip}`, project(commands, ip)]))
  let checked = 0
  for (const scene of scenes) {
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
      // Dali now uses native eligible ticks. Prove both outcomes at every
      // retry, including the fall-through and reset, against the raw label.
      // The older migration's folded holds still use its circuit oracle.
      if (scene === 's206' && project === circuit) {
        const start = Number(autoLabel.slice(2))
        const proof = compareAutomaticLanguages(
          sourceAutomaticLanguage(commands, start),
          authoredAutomaticLanguage(body, { scene, entity }),
        )
        assert.equal(proof.status, 'proved-nominal-language', `${scene}/${entity} ${autoLabel}`)
        continue
      }
      const actions = projected(outer.body, { scene, entity }, project !== circuit)
      assert.deepEqual(
        project === flight ? flightClock(actions) : actions,
        expected,
        `${scene}/${entity} ${autoLabel}`,
      )
    }
  }
  return checked
}
test('Baihe ambient actors retry the stationary gesture and take the source exit exactly once', () => {
  assert.equal(
    verifyScenes(['s049', 's052', 's053', 's108', 's206'], [36275, 36235, 36252, 10032], circuit),
    9,
  )
})
test('both patrol loops preserve every movement, wing beat, retry and reset across all five scenes', () => {
  assert.equal(verifyScenes(['s019', 's049', 's052', 's108', 's244'], [35858, 35931], flight), 40)
})
test('the two hobby-horse riders turn in one beat and start the next leg without an extra stop', () => {
  assert.equal(verifyScenes(['s049'], [9882, 9890], riders), 2)
})
