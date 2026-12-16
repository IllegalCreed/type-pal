import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  verifySelectedRouteHandoff,
  verifySelectedRouteTerminal,
} from './interrupted-route-contract.mjs'

// Final two slow steps only. Cadence and actor provenance are checked on recordings.
function completedApproach() {
  return {
    terminal: 'motion-slot-settled',
    commits: [
      { from: [137, 72.5], to: [137, 72.25, 0], arrived: false },
      { from: [137, 72.25], to: [137, 72, 0], arrived: true },
    ],
  }
}

function cancelledPrefix() {
  const route = completedApproach()
  route.terminal = 'motion-slot-cancelled'
  route.commits[1].arrived = false
  return route
}

test('an exact completed first leg is distinct from a cancelled departing prefix', () => {
  assert.equal(verifySelectedRouteTerminal(completedApproach(), 0, [137, 72]), true)
  assert.equal(verifySelectedRouteTerminal(cancelledPrefix(), 1, [137, 52]), false)
})

test('completion cannot excuse a wrong leg, endpoint, stride, continuity or arrival', () => {
  assert.throws(() => verifySelectedRouteTerminal(completedApproach(), 1, [137, 72]), /first leg/)
  assert.throws(
    () => verifySelectedRouteTerminal(completedApproach(), 0, [137, 71]),
    /exact primary target/,
  )
  const {
    commits: [first, last],
  } = completedApproach()
  const check = (patch) =>
    verifySelectedRouteTerminal({ ...completedApproach(), ...patch }, 0, [137, 72])
  assert.throws(() => check({ terminal: 'recording-prefix' }), /first leg/)
  assert.throws(() => check({ commits: [] }), /no actual commits/)
  assert.throws(
    () => check({ commits: [{ ...first, to: [137, 72, 0] }, last] }),
    /exact primary stride/,
  )
  assert.throws(() => check({ commits: [first, { ...first, arrived: true }] }), /commit continuity/)
  assert.throws(
    () => check({ commits: [{ ...first, arrived: true }, last] }),
    /false or missing arrival/,
  )
  assert.throws(
    () => check({ commits: [first, { ...last, arrived: false }] }),
    /false or missing arrival/,
  )
})

test('a cancelled leg cannot claim a prefix that already reached the destination', () => {
  assert.throws(
    () => verifySelectedRouteTerminal(cancelledPrefix(), 0, [137, 72]),
    /cancelled.*target/,
  )
})

function handoff(first, release = { order: 50, runId: 5 }, second = { from: 60 }) {
  const take = { order: 20, runId: 5 }
  const select = { order: 30, runId: 5 }
  verifySelectedRouteHandoff(take, select, release, first, second)
}

test('a queued motion acknowledgement cannot replace the actual pre-take completion boundary', () => {
  const first = { settled: true, lastCommitOrder: 19, to: 40 }
  handoff(first)
  handoff({ ...first, to: 25 })
  assert.throws(() => handoff({ ...first, lastCommitOrder: 21 }), /before take/)
  assert.throws(() => handoff({ ...first, lastCommitOrder: undefined }), /before take/)
  assert.throws(() => handoff({ ...first, to: 51 }), /before release/)
  assert.throws(() => handoff(first, { order: 50, runId: 6 }), /foreground take/)
  assert.throws(() => handoff(first, undefined, { from: 49 }), /second route/)
})

test('selection must cancel an unfinished approach before release without another step', () => {
  const first = { settled: false, lastCommitOrder: 19, to: 40 }
  handoff(first)
  assert.throws(() => handoff({ ...first, to: 29 }), /before selection/)
  assert.throws(() => handoff({ ...first, to: 51 }), /before release/)
  assert.throws(() => handoff({ ...first, lastCommitOrder: 21 }), /before take/)
})
