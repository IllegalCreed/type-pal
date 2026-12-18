import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyRecoveryCheckpoint, verifyTreatment } from './inn-recovery-treatment.mjs'

test('the bedroom save needs both aunt poses retired once, with other quantities unchanged', () => {
  const prior = {
    gs: {
      inventory: [
        { itemId: 273, count: 1 },
        { itemId: 99, count: 2 },
      ],
    },
  }
  const aunt = { id: 34, sState: 0 }
  const standing = { id: 39, sState: 0 }
  const terminal = {
    gs: {
      party: { x: 1312, y: 272, facing: 'down' },
      wNumMusic: 36,
      wNumScene: 2,
      nightPalette: true,
      inventory: [
        { itemId: 273, count: 0 },
        { itemId: 99, count: 2 },
      ],
      allEventObjects: [standing, { id: 8, sState: 1 }, aunt],
    },
  }
  const check = () => verifyRecoveryCheckpoint(prior, terminal, 'game')
  assert.deepEqual(check(), {
    scene: 's001',
    position: [58, -24],
    music: 36,
    ambience: 'night',
    consumed: '273',
  })
  terminal.gs.inventory.unshift({ itemId: 99, count: 1 })
  assert.throws(check, /consume only one purple pill/)
  terminal.gs.inventory.shift()
  for (const rows of [
    [standing],
    [aunt],
    [aunt, standing, standing],
    [standing, { ...aunt, sState: 1 }],
  ]) {
    terminal.gs.allEventObjects = rows
    assert.throws(check, /aunt/)
  }
})

// Game reaches IP 1692 twice. Its first visit waits for the preceding line to clear.
function treatment() {
  const report = {
    engine: 'game',
    item: {
      id: '273',
      selected: { items: ['108', '273'], cursor: 1 },
      countBefore: 1,
      countAfter: 0,
      position: [91, 0],
      facing: 'right',
      dispatchedAtMs: 100,
    },
    endWorld: { scene: 's001', position: [1312, 272], facing: 'down', controlReturned: true },
  }
  const source = {
    39644: { op: 'raw', opcode: 129, operands: [35, 1, 38780], label: 'L_39644' },
    39645: { op: 'raw', opcode: 37, operands: [35, 1656, 0] },
    1656: { op: 'raw', opcode: 154, operands: [102, 103, 2], label: 'L_1656' },
    1692: { op: 'raw', opcode: 32, operands: [273, 0, 0] },
    1725: { op: 'raw', opcode: 71, operands: [93, 0, 0] },
    1735: { op: 'raw', opcode: 84, operands: [0, 0, 0] },
    1780: { op: 'loadScene', sceneId: 2 },
    1782: { op: 'raw', opcode: 70, operands: [41, 15, 1] },
    1808: { op: 'end', advance: true },
  }
  const causes = [39644, 39645, 1656, 1692, 1692, 1725, 1735, 1780, 1782, 1808].map((ip, i) => ({
    phase: 'command',
    ip,
    command: structuredClone(source[ip]),
    runId: i < 2 ? 1 : i < 8 ? 2 : 3,
    actor: i >= 2 && i < 8 ? 34 : null,
    order: i + 1,
    atMs: 100 * (i + 2),
    dialogue: i === 3 ? { phase: 'line-done', text: '李大娘服下紫金丹．．' } : null,
  }))
  return { report, causes, check: () => verifyTreatment({ causes }, report, source) }
}

test('only the post-dialogue remove command can witness the dose', () => {
  const { check, causes } = treatment()
  assert.deepEqual(check().consumed, { order: 5, atMs: 600, runId: 2 })
  const pending = causes[3].dialogue
  causes[3].dialogue = null
  assert.throws(check, /1692/)
  causes[3].dialogue = pending
  causes.splice(4, 1)
  assert.throws(check, /1692/)
})

test('the native bedroom transfer must run before the wake-up script finishes', () => {
  const { check, causes } = treatment()
  const change = causes.find(({ ip }) => ip === 1780)
  change.command.sceneId = 3
  assert.throws(check, /1780/)
  change.command.sceneId = 2
  const end = causes.find(({ ip }) => ip === 1808)
  end.dialogue = { phase: 'line-done' }
  assert.throws(check, /1808/)
})

test('use and return of control must agree with the selected pill and bedroom', () => {
  const { check, report } = treatment()
  report.item.id = '274'
  assert.throws(check, /selected pill/)
  report.item.id = '273'
  report.endWorld.controlReturned = false
  assert.throws(check, /bedroom control/)
})
