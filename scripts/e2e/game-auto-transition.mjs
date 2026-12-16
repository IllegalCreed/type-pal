import assert from 'node:assert/strict'

const directions = ['down', 'left', 'up', 'right'],
  signed = (n) => (n > 32767 ? n - 65536 : n)
function advanceFrame(expected) {
  const n = expected.layout === 3 ? 4 : expected.layout || expected.autoFrames
  expected.frame = n ? (expected.frame + 1) % n : expected.frame
}
function walkTo(expected, start, op, a, b, c) {
  if (op === 0x11 && (((start.actor + 1) & 1) ^ (start.tick & 1)) === 0) return
  const to = [a * 32 + c * 16, b * 16 + c * 8],
    dx = to[0] - expected.position[0],
    dy = to[1] - expected.position[1],
    speed = op === 0x10 ? 3 : 2
  expected.facing = dy < 0 ? (dx < 0 ? 'left' : 'up') : dx < 0 ? 'down' : 'right'
  if (Math.abs(dx) < speed * 2 || Math.abs(dy) < speed * 2) expected.position = to
  else {
    expected.position = [
      expected.position[0] + Math.sign(dx) * speed * 2,
      expected.position[1] + Math.sign(dy) * speed,
    ]
    advanceFrame(expected)
  }
  if (expected.position[0] === to[0] && expected.position[1] === to[1]) {
    expected.frame = 0
    expected.ip++
  }
}
function verifySelection(trace, { start, end }, commands, a, b) {
  const receipts = trace.causes.filter(
    (event) =>
      event.phase === 'auto-selection-committed' &&
      event.autoCallId === start.autoCallId &&
      event.batchId === start.batchId &&
      event.order > start.order &&
      event.order < end.order,
  )
  assert.equal(receipts.length, 1, 'automatic selection lacks unique actual setter')
  const receipt = receipts[0],
    target = a === 65535 ? start.actor : a - 1,
    resolved = commands.findIndex((value) => value.label === `L_${b}`)
  assert.equal(receipt.sceneVisit, start.sceneVisit, 'automatic selection changed visit')
  assert.equal(receipt.entity, target, 'automatic selection targets another actor')
  assert.equal(receipt.operand, a, 'automatic selection operand differs')
  assert.equal(receipt.entry, b, 'automatic selection entry differs')
  assert.equal(receipt.label, b ? `L_${b}` : null, 'automatic selection label differs')
  assert.deepEqual(
    receipt.cursor,
    b && resolved >= 0 ? { ip: resolved } : null,
    'automatic selection did not reset its actual target cursor',
  )
}
function verifyEffect(expected, call, command, commands, trace) {
  const { start, end } = call
  const {
    opcode: op,
    operands: [a, b, c],
  } = command
  if (op >= 0xb && op <= 0xe) {
    const delta = [
      [-4, 2],
      [-4, -2],
      [4, -2],
      [4, 2],
    ][op - 0xb]
    expected.position = expected.position.map((v, i) => v + delta[i])
    expected.facing = directions[op - 0xb]
    advanceFrame(expected)
  } else if (op === 0x87) {
    assert(
      [0, 65535, start.actor + 1].includes(a),
      'cross-target source animation requires target proof',
    )
    advanceFrame(expected)
  } else if (op === 0xf) {
    if (a !== 65535) expected.facing = directions[a]
    if (b !== 65535) expected.frame = b
  } else if (op === 0x14) {
    expected.frame = a
    expected.facing = 'down'
  } else if (op === 0x6c || op === 0x7d) {
    assert(
      [0, 65535, start.actor + 1].includes(a),
      'cross-target source nudge requires target proof',
    )
    expected.position = [expected.position[0] + signed(b), expected.position[1] + signed(c)]
    if (op === 0x6c) advanceFrame(expected)
  } else if (op === 0x6f) {
    const id = `e${start.actor}`
    const target = `e${a === 0 || a === 65535 ? start.actor : a - 1}`,
      input = start.poses?.[target]?.state?.state,
      own = start.poses?.[id]?.state?.state
    assert(
      Number.isInteger(input) && Number.isInteger(own),
      'automatic state sync lacks source state',
    )
    assert.equal(
      end.poses?.[id]?.state?.state,
      input === signed(b) ? signed(b) : own,
      'automatic conditional state synchronization differs',
    )
  } else if (op === 0x24) {
    if (a !== 0) verifySelection(trace, call, commands, a, b)
  } else assert.equal(op, 0x49, `unclassified automatic source opcode ${op}`)
}

// Each candidate owns its command sequence and post-state. The caller uses
// the actual dispatch log to choose a candidate only after this fold.
export function automaticTransitions(trace, call, commands) {
  const { start } = call
  const expected = structuredClone(start.before),
    executed = []
  const alternatives = []
  let completed = true
  for (let budget = 0; budget < 256; budget++) {
    if (executed.length >= call.commands.length) {
      completed = false
      break
    }
    const ip = expected.ip,
      command = commands[ip]
    assert(command, 'automatic source instruction missing')
    executed.push(ip)
    if (command.op === 'end') {
      if (command.advance) expected.ip++
      else if (command.reset) {
        const n = command.idleFrames ?? 0
        if (n) expected.idle++
        if (!n || expected.idle < n)
          expected.ip = commands.findIndex((c) => c.label === `L_${command.resetTo}`)
        else {
          expected.idle = 0
          expected.ip++
        }
      }
      break
    }
    if (command.op === 'goto') {
      const n = command.frameDelay ?? 0
      if (n) expected.idle++
      if (n && expected.idle >= n) {
        expected.idle = 0
        expected.ip++
        break
      }
      expected.ip = commands.findIndex((c) => c.label === command.to)
      assert(expected.ip >= 0, 'auto goto target missing')
      assert(budget < 255, 'automatic source jump proof budget exceeded')
      continue
    }
    assert.equal(command.op, 'raw', 'unclassified automatic source operation')
    const op = command.opcode,
      [a, b, c] = command.operands
    if (op === 6) {
      // No RNG sample is recorded: prove membership in the independently defined
      // legal transition relation, not the actual sample or its distribution.
      // RandomLong(1,100) < a advances and ends this invocation.
      if (a > 1) alternatives.push({ after: { ...expected, ip: ip + 1 }, commands: [...executed] })
      if (a > 100) {
        completed = false
        break
      }
      // The >= a branch either parks or dispatches the target in this SAME call.
      if (!b) break
      const target = commands.findIndex((entry) => entry.label === `L_${b}`)
      expected.ip = target < 0 ? b : target
      assert(budget < 255, 'automatic source jump proof budget exceeded')
      continue
    }
    if (op === 9) {
      expected.idle++
      if (expected.idle >= (a || 1)) {
        expected.idle = 0
        expected.ip++
      }
      break
    }
    if (op === 0x10 || op === 0x11) {
      walkTo(expected, start, op, a, b, c)
      break
    }
    verifyEffect(expected, call, command, commands, trace)
    expected.ip++
    break
  }
  if (completed) alternatives.push({ after: expected, commands: executed })

  return alternatives
}
