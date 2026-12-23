import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'
import { XIAOHUI_END } from './suzhou-xiaohui-route.mjs'

const accepted = {
  game: 'd1fe5ee74e4f3adc9b533f62be7ec2f279c6211e7dcc7ba5bbae0f3c09a362a6',
  reforge: '4965d385b57b6e78127378647b3e356fb6c4c5ce844fad9336af4e4e84fe95a7',
}
export async function readCaveStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  const reportSha256 = sha256(bytes)

  const rebuilt = reportSha256 !== accepted[engine]
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(prior.dependencies.definition.entry, 'scripts/e2e/suzhou-xiaohui.mjs')
  }
  assert.deepEqual(
    [
      prior.engine,
      prior.fragment,
      prior.profile,
      prior.status,
      prior.checks.terminalRestore,
      prior.persistence.freshContext,
      prior.checkpointWorld,
    ],
    [engine, '032', 'verify', 'passed', 'passed', true, { ...XIAOHUI_END, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: prior.checkpoint.sha256, rebuilt }
  const original = await readSuzhouCheckpoint(predecessor, engine, '032')
  return { predecessor, original }
}

export const CAVE_SCENES = ['s044', 's046', 's045', 's040', 's041']
export const CAVE_END = { scene: 's041', position: [78, 23], facing: 'left' }
const keys = { L: 'ArrowLeft', R: 'ArrowRight', U: 'ArrowUp', D: 'ArrowDown' }
function leg(id, scene, start, sequence, next, position, mode = 'ready') {
  return {
    id,
    scene,
    start,
    holds: sequence.split(' ').map((t) => [keys[t[0]], Number(t.slice(1))]),
    completion: { scene: next, position, mode },
  }
}
// The intermediate galleries use the same map but lead to distinct islands.
// Each warp is a new visit. Only the last readback enters e671's touch radius.
export const CAVE_ROUTE = [
  leg(
    'to-e701',
    's044',
    [174, 60],
    'L28 D7 R4 D8 L8 D6 R8 D8 L22 U1 L5 U12 R8 U11 R4 U8 R1 U4 L5 D2 L6 U10 R6 U4 R2 U3 L6 U11 L5 D3 L8 U11 L23 U7 L3 U1 L8 U14',
    's046',
    [133, 39],
  ),
  leg('to-e746', 's046', [133, 39], 'U5 L5 D4 L12 U4 L6 U6 L8 U10 L4 D3 L5 U17', 's045', [99, 82]),
  leg(
    'to-e725',
    's045',
    [99, 82],
    'U4 R21 U4 R1 U7 L18 D2 L23 U17 R14 U22 R3 U6 L12 U36 L21 U6 L8',
    's046',
    [127, 77],
  ),
  leg('to-e751', 's046', [127, 77], 'L2 D7 R3 D3 L7', 's040', [171, 60]),
  leg(
    'to-e636',
    's040',
    [171, 60],
    'L26 D15 L8 D4 L6 D6 L15 D7 L9 U9 L9 U6 L11 U17 R17 U17 R16 U13 R6 U8 L12 D7 L10 U3 L12 D4 L2 D5 L1 D3 L3 D5 L9',
    's046',
    [158, 54],
  ),
  leg('to-e753', 's046', [158, 54], 'L3 U6 L9', 's041', [65, 37]),
  leg(
    'to-e673',
    's041',
    [65, 37],
    'D15 R17 U6 R11 D31 R13 U2 L2 U9 R15 U13 L13 U19 L6 U23 L2',
    's046',
    [84, 44],
  ),
  leg('to-e755', 's046', [84, 44], 'L7 D6 R6 D7 R4 D7 L11', 's041', [95, 23]),
  leg('approach-serpent', 's041', [95, 23], 'L17', 's041', [78, 23]),
]
export const CAVE_STEP = leg(
  'serpent-readback',
  's041',
  CAVE_END.position,
  'L1',
  's041',
  [77, 23],
  'dialogue',
)
