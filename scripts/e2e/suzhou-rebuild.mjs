import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDirectCommand } from '../direct-command.mjs'
import { sha256 } from './browser-journey.mjs'
import { readCheckpointInput } from './evidence-artifact.mjs'
import { checkpointSource, openCheckpointProject } from './reforge-checkpoint.mjs'
import { alarmSource, inspectAlarmRecording } from './suzhou-alarm-compare.mjs'
import { arenaSource, inspectArenaRecording } from './suzhou-arena-compare.mjs'
import { caveSource, inspectCaveRecording } from './suzhou-cave-compare.mjs'
import { readCaveStart } from './suzhou-cave-route.mjs'
import { verifyRebuiltEncounter } from './suzhou-encounter-compare.mjs'
import { readSuzhouStart } from './suzhou-encounter-route.mjs'
import { foxSource, inspectFoxRecording } from './suzhou-fox-compare.mjs'
import { readFoxStart } from './suzhou-fox-route.mjs'
import { gateSource, inspectGateRecording } from './suzhou-gate-compare.mjs'
import { readGateStart } from './suzhou-gate-route.mjs'
import { guardianSource, inspectGuardianRecording } from './suzhou-guardian-compare.mjs'
import { readGuardianStart } from './suzhou-guardian-route.mjs'
import { verifyRebuiltJinyuan } from './suzhou-jinyuan-compare.mjs'
import { certifiedPrefix, releasedInputs, withCheckpointAncestors } from './suzhou-releases.mjs'
import { verifyRebuiltRescue } from './suzhou-rescue-compare.mjs'
import { inspectSerpentRecording, serpentSource } from './suzhou-serpent-compare.mjs'

import { inspectTournamentRecording, tournamentSource } from './suzhou-tournament-compare.mjs'
import { inspectXiaohuiRecording, xiaohuiSource } from './suzhou-xiaohui-compare.mjs'
import { readXiaohuiStart } from './suzhou-xiaohui-route.mjs'

async function verifyRebuilt(path, inspect, sources, readReleased) {
  const findings = []
  const { side } = await inspect(path, 'reforge', await sources(), findings)
  assert.deepEqual(findings, [])
  assert.equal(side.profile, 'verify')
  if (readReleased && side.predecessor.rebuilt === false) {
    // A rebuild may start directly from a pinned, approved predecessor.
    const { predecessor } = await readReleased('reforge', side.predecessor.report)
    assert.deepEqual(side.predecessor, predecessor)
  } else assert.equal(side.predecessor.rebuilt, true)
  return side
}

const parts = new Map([
  ['025', ['encounter', verifyRebuiltEncounter]],
  ['026', ['rescue', verifyRebuiltRescue]],
  ['027', ['jinyuan', verifyRebuiltJinyuan]],
  ['028', ['arena', (path) => verifyRebuilt(path, inspectArenaRecording, arenaSource)]],
  [
    '029',
    ['tournament', (path) => verifyRebuilt(path, inspectTournamentRecording, tournamentSource)],
  ],
  ['030', ['alarm', (path) => verifyRebuilt(path, inspectAlarmRecording, alarmSource)]],
  ['031', ['serpent', (path) => verifyRebuilt(path, inspectSerpentRecording, serpentSource)]],
  [
    '032',
    [
      'xiaohui',
      (path) => verifyRebuilt(path, inspectXiaohuiRecording, xiaohuiSource, readXiaohuiStart),
    ],
  ],
  ['033', ['cave', (path) => verifyRebuilt(path, inspectCaveRecording, caveSource, readCaveStart)]],
  [
    '034',
    [
      'guardian',
      (path) => verifyRebuilt(path, inspectGuardianRecording, guardianSource, readGuardianStart),
    ],
  ],
  ['035', ['fox', (path) => verifyRebuilt(path, inspectFoxRecording, foxSource, readFoxStart)]],
  ['036', ['gate', (path) => verifyRebuilt(path, inspectGateRecording, gateSource, readGateStart)]],
])

async function drive(entry, from) {
  const child = fork(new URL(`./suzhou-${entry}.mjs`, import.meta.url), [
    '--engine',
    'reforge',
    '--from',
    from,
  ])
  const results = []
  child.on('message', (m) => results.push(m.report))
  const [code, signal] = await once(child, 'close')
  assert.deepEqual([code, signal, results.length], [0, null, 1], `${entry} did not complete`)
  return resolve(results[0])
}

// Follow actual report bindings, never filesystem dates. A corrupt link is
// fatal. A local content conflict may move the boundary back by one segment.
export async function planSuzhou(from, through) {
  assert(parts.has(through), 'expected a Suzhou rebuild through 025–036')
  const current = await openCheckpointProject(),
    pins = await releasedInputs()
  let path = resolve(from),
    expected,
    child
  const skipped = []
  for (;;) {
    const bytes = await readFile(path),
      value = JSON.parse(bytes),
      hash = sha256(bytes)
    if (expected) assert.equal(hash, expected.reportSha256, 'broken predecessor report link')
    const id = value.fragment ?? value.fragments?.at(-1)?.fragment
    assert.equal(value.engine, 'reforge')
    assert(parts.has(id) || id === '024', 'unknown Suzhou checkpoint')
    if (child) assert.equal(Number(id) + 1, Number(child), 'missing predecessor')
    let archive, payload, saveSha256
    if (id === '024') {
      assert.equal(value.mode, 'continuous')
      const dock = await readSuzhouStart('reforge', path)
      if (expected) assert.deepEqual(dock.predecessor, expected)
      payload = JSON.parse(dock.original)
      saveSha256 = dock.predecessor.sha256
    } else {
      const link = { report: path, reportSha256: hash, sha256: value.checkpoint.sha256 }
      if (expected) assert.equal(link.sha256, expected.sha256, 'broken predecessor save link')
      const {
        artifacts: [, save],
      } = await readCheckpointInput(link, 'reforge', id)
      assert.equal(save.binding.status, 'verified')
      payload = save.value
      saveSha256 = save.sha256
    }
    if (id <= through) {
      try {
        const source = await checkpointSource(payload, current)
        archive = await certifiedPrefix({ path, value, sha256: hash }, pins)
        if (!archive && id !== '024')
          await withCheckpointAncestors(() => parts.get(id)[1](path), hash)
        return {
          start: id,
          source: path,
          reportSha256: hash,
          saveSha256,
          release: archive?.pin.release,
          reviewedProducer: archive?.changes,
          program: current.digest,
          proof: source?.receipt,
          skipped,
          run: [...parts.keys()].filter((k) => k > id && k <= through),
        }
      } catch (error) {
        skipped.push({ fragment: id, reason: error.message.slice(0, 240) })
        if (!archive && !pins.has(hash)) throw error
      }
    }
    expected = value.predecessor
    assert(expected?.report, 'no authenticated checkpoint remains')
    path = resolve(expected.report)
    child = id
  }
}

// Browser completion alone cannot authorize the next input. Verify each
// report with the same reader used by the dual-engine comparison.
export async function rebuildSuzhou(from, through) {
  const plan = await planSuzhou(from, through)
  const { start } = plan
  let { source } = plan
  console.log('[reforge] checkpoint plan', JSON.stringify(plan))
  for (const [id, [entry, verify]] of parts) {
    if (id <= start || id > through) continue
    const report = await drive(entry, source)
    const side = await withCheckpointAncestors(() => verify(report))
    assert.equal(side.predecessor.report, source)
    console.log(`[${id}/reforge] verified ${report}`)
    source = report
  }
  return source
}
if (isDirectCommand(import.meta.url)) {
  const [from, through, dry, ...extra] = process.argv.slice(2)
  assert(
    from && through && (!dry || dry === '--plan') && !extra.length,
    'usage: suzhou-rebuild.mjs REFORGE_REPORT THROUGH [--plan]',
  )
  console.log(
    dry
      ? JSON.stringify(await planSuzhou(from, through), null, 2)
      : await rebuildSuzhou(from, through),
  )
}
