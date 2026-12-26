import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { ABBOT_END, readAbbotStart } from './jade-abbot-route.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

const accepted = {
  game: 'ef9e5ae04fbab742bd7f48ce0a89272fe91c8dd78159e1a7cadf4976f75f7dc0',
  reforge: '62b69f462ce3a70a1e425659e02ce30f1c3ac5b64281e91ba892c6aee143a1ea',
}

// Bind both native returns before the first walk from the abandoned temple.
export async function readPassageStart(engine, from) {
  const report = resolve(from),
    bytes = await readFile(report),
    r = JSON.parse(bytes)
  assert.equal(r.dependencies.definition.entry, 'scripts/e2e/jade-abbot.mjs')
  assert.deepEqual(
    [
      r.engine,
      r.fragment,
      r.profile,
      r.status,
      r.checks.terminalRestore,
      r.persistence.freshContext,
      r.checkpointWorld,
    ],
    [engine, '043', 'verify', 'passed', 'passed', true, { ...ABBOT_END, controlReturned: true }],
  )
  const reportSha256 = sha256(bytes),
    rebuilt = reportSha256 !== accepted[engine]
  if (rebuilt) {
    const prior = await readAbbotStart(engine, r.predecessor.report)
    assert.deepEqual(r.predecessor, prior.predecessor)
  }
  const predecessor = {
    report,
    reportSha256,
    sha256: r.checkpoint.sha256,
    rebuilt,
  }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '043') }
}
const keys = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }
const leg = (id, scene, start, moves, dest, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds: moves.split(' ').map((s) => [keys[s[0]], Number(s.slice(1))]),
  completion: { scene: dest, position, mode },
})

export const PASSAGE_SCENES = ['s057', 's054', 's061', 's063', 's064']
export const PASSAGE_MAPS = [125, 59, 52, 53, 54]
export const PASSAGE_END = { scene: 's064', position: [128, 102], facing: 'up' }
export const PASSAGE = [
  leg(
    'leave-vanished-temple',
    's057',
    ABBOT_END.position,
    'D6 R32 D45 R8 U5 R7 D1 R9 D26 R8 U3 R3 U7 R12 D6 R11',
    's054',
    [47, 21],
  ),
  leg('north-road', 's054', [47, 21], 'R18 U7 L2 U43', 's061', [127, 45]),
  // The north alley keeps the scripted encounters with enemy 409 off this route.
  leg(
    'blackwater-north-alley',
    's061',
    [127, 45],
    'U19 L30 U21 L14 D1 L10 U1 L9 D7 L23 D10 L7',
    's063',
    [176, 61],
  ),
  leg(
    'cemetery-road',
    's063',
    [176, 61],
    'L11 U4 L4 U7 L9 U6 L29 D2 L25 U16 L11 D14 L17 U4 L3 U2 L2 U17 R3 U18 R4 U4 R12 U24 L16 U7',
    's064',
    PASSAGE_END.position,
  ),
]
export const PASSAGE_STEP = leg(
  'cemetery-readback',
  's064',
  PASSAGE_END.position,
  'U1',
  's064',
  [128, 101],
)

// Only the three proven ordinary contacts can use the native victory bridge.
// Scene, actor, original script, team, ordered HP, cash and experience.
export const PASSAGE_BATTLES = {
  field: { 61: 44, 63: 30 },
  gameParty: [0, 1, 2],
  roles: ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
  encounters: [
    [
      61,
      1182,
      41587,
      61,
      [
        [407, 450],
        [419, 310],
      ],
      17,
      19,
    ],
    [63, 1213, 41599, 67, [[407, 450]], 10, 10],
    [
      63,
      1217,
      41585,
      60,
      [
        [419, 310],
        [419, 310],
        [419, 310],
      ],
      21,
      27,
    ],
  ],
}
