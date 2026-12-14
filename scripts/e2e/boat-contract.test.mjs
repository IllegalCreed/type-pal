import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import {
  assertBoatReport,
  BOAT_DIALOGUE_ROWS,
  boatArguments,
  boatPatrolStart,
  readBoatContract,
} from './boat-contract.mjs'

function completedReport() {
  return {
    fragment: '006',
    engine: 'reforge',
    kind: 'verify',
    status: 'passed',
    core: { status: 'passed', rows: BOAT_DIALOGUE_ROWS.map((id) => `dlg.${id}`) },
    route: { status: 'passed' },
    checks: {
      room: 'passed',
      doctor: 'passed',
      boat: 'passed',
      island: 'passed',
      'island-arrival': 'passed',
    },
    endWorld: {
      position: { sceneId: 's014', pos: { col: 74, row: 27, height: 0 } },
      arrivalDialogue: [],
      controlReturned: true,
    },
    boatMotion: {
      samples: 3,
      partyBoatRelative: 'constant-through-ride',
      relativeOffset: [-2, -4],
      companionOffset: [-2, 2.25],
      rideFacings: ['up'],
    },
  }
}

test('006 input options cannot silently discard an unsupported action, conflicting mode or duplicate predecessor', () => {
  const path = resolve('005.json')
  assert.deepEqual(boatArguments(['--from', path]), {
    headless: true,
    from: path,
  })
  assert.equal(boatArguments(['--headed', '--from', path]).headless, false)
  for (const [args, reason] of [
    [[], /requires --from/],
    [['--from'], /requires a saves report/],
    [['--from', '--headed'], /requires a saves report/],
    [['--from', 'x', '--from', 'y'], /duplicate.*--from/],
    [['--from', 'x', '--headed', '--headless'], /conflicting.*--headless/],
    [['--from', 'x', '--headed', '--headed'], /duplicate.*--headed/],
    [['--from', 'x', '--capture'], /unknown.*--capture/],
    [['--from', 'x', '--case', 'story'], /unknown.*--case/],
  ])
    assert.throws(() => boatArguments(args), reason)
})

test('006 cannot pass at island arrival while its dialogue or script still owns control', () => {
  assertBoatReport(completedReport())
  const unfinished = completedReport()
  unfinished.endWorld.arrivalDialogue = ['dlg.1886']
  assert.throws(() => assertBoatReport(unfinished), /arrival dialogue/)
  const running = completedReport()
  running.endWorld.controlReturned = false
  assert.throws(() => assertBoatReport(running), /control/)
  const missing = completedReport()
  delete missing.endWorld.controlReturned
  assert.throws(() => assertBoatReport(missing), /control/)
})

test('006 requires the full island closing dialogue and its completed phase', () => {
  const missing = completedReport()
  delete missing.checks['island-arrival']
  assert.throws(() => assertBoatReport(missing), /island-arrival/)
  const truncated = completedReport()
  truncated.core.rows = truncated.core.rows.filter((id) => id !== 'dlg.1890')
  assert.throws(() => assertBoatReport(truncated), /006 dialogue sequence differs from source/)
})

test('only named patrol legs have a first-input barrier', () => {
  assert.equal(boatPatrolStart(null, 'game', 'constructor'), undefined)
  assert.equal(typeof boatPatrolStart(null, 'game', 'miao-leader-contact'), 'function')
})

test('map inputs bind exactly the referenced bytes, including names on Object.prototype', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'boat-contract-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const write = async (file, value) => {
    const path = join(root, file)
    await mkdir(dirname(path), { recursive: true })
    const bytes = JSON.stringify(value, null, 2)
    await writeFile(path, bytes)
    return createHash('sha256').update(bytes).digest('hex')
  }
  const names = ['constructor', '__proto__']
  const expected = []
  for (const name of names)
    expected.push(await write(`projects/pal/content/maps/${name}.json`, { id: name }))
  for (const id of ['s002', 's003', 's004', 's005', 's014'])
    await write(`projects/pal/content/scenes/${id}.json`, {
      mapId: id === 's002' ? names[0] : names[1],
    })
  const commands = BOAT_DIALOGUE_ROWS.map((messageIndex) => ({
    op: 'showDialog',
    messageIndex,
    text: `句${messageIndex}`,
  }))
  await write('data/extracted/events/all.json', { segments: [{ commands }] })
  await write(
    'projects/pal/content/locale.json',
    Object.fromEntries(commands.map((row) => [`dlg.${row.messageIndex}`, row.text])),
  )
  const { hashes, maps } = await readBoatContract(root)
  assert.deepEqual(
    names.map((name) => hashes[`projects/pal/content/maps/${name}.json`]),
    expected,
  )
  assert.deepEqual(Object.keys(maps), names)
  for (const name of names) assert.equal(maps[name].id, name)
})
