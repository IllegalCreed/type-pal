import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readChapterTwoCheckpoint } from './chapter-two-checkpoint.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'
import { GATE_END } from './suzhou-gate-route.mjs'

export async function readBaiheStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const r = JSON.parse(bytes)
  if (r.name === `${engine}-suzhou-readback`) {
    const input = await readChapterTwoCheckpoint(engine, report, '036')
    // The chapter report wraps a native payload in a newline-terminated artifact.
    // Bind both serializations. The Game slot must consume the original native bytes.
    const original = Buffer.from(JSON.stringify(JSON.parse(input.original)))
    assert.equal(sha256(original), r.source.terminal)
    assert.deepEqual(Buffer.concat([original, Buffer.from('\n')]), input.original)
    return { original, predecessor: { ...input.predecessor, terminal: r.source.terminal } }
  }
  assert.equal(engine, 'reforge')
  assert.deepEqual(
    [
      r.engine,
      r.fragment,
      r.status,
      r.profile,
      r.dependencies.definition.entry,
      r.checks.terminalRestore,
      r.persistence.freshContext,
      r.checkpointWorld,
    ],
    [
      'reforge',
      '036',
      'passed',
      'verify',
      'scripts/e2e/suzhou-gate.mjs',
      'passed',
      true,
      { ...GATE_END, controlReturned: true },
    ],
  )
  const prior = await readChapterTwoCheckpoint(engine, r.predecessor.report, '035')
  assert.deepEqual(r.predecessor, prior.predecessor)
  const predecessor = {
    report,
    reportSha256: sha256(bytes),
    sha256: r.checkpoint.sha256,
    rebuilt: true,
  }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '036') }
}

export const BAIHE_END = { scene: 's049', position: [120, 84], facing: 'up' }
const arrows = { L: 'ArrowLeft', R: 'ArrowRight', U: 'ArrowUp', D: 'ArrowDown' }
// Map 45. The last walk reaches [150,38] within e789's touch radius.
// L9777 sets x=18*32 and y=102*16 before the village is revealed.
export const BAIHE_ROUTE = [
  {
    id: 'take-forest-road',
    scene: GATE_END.scene,
    start: GATE_END.position,
    holds: 'D1 R1 D3 L1 D2 R1 D8 R8 U14 R4 U21 L26 U5 L11 U10 L5 U13 R23 U7 R21 D13 R7 D4 R9 U13'
      .split(' ')
      .map((s) => [arrows[s[0]], Number(s.slice(1))]),
    completion: { scene: BAIHE_END.scene, position: BAIHE_END.position, mode: 'ready' },
  },
]
export const BAIHE_STEP = {
  id: 'baihe-readback',
  scene: BAIHE_END.scene,
  start: BAIHE_END.position,
  holds: [['ArrowUp', 1]],
  completion: { scene: 's049', position: [120, 83], mode: 'ready' },
}
