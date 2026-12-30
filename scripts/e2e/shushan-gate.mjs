import assert from 'node:assert/strict'
import { basename, dirname, resolve } from 'node:path'
import { readBaiheParent } from './baihe-parent.mjs'
import { sha256 } from './browser-journey.mjs'
import { playCapital } from './capital-quay.mjs'
import { sacrifice } from './capital-sacrifice.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { rebuiltSummit } from './shushan-rebuild.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

// The accepted chapter run includes the late s126 cinematic correction.
// Game uses that fresh readback. Reforge replays only 120 for the new
// s155 script, using the preceding live segment from the very same take.
const receipts = {
  game: '5efbd0567544b165b86a6b882d6926b6fe80e33fc94e940885ba307f85c12adf',
  reforge: 'fdd56f4ac26e8df07754dffb5a71323d3313d821ac85fc05ebd8f6d55616b3e3',
}

export async function readMountainGate(engine, from) {
  if (engine === 'reforge') {
    return readBaiheParent(engine, from, {
      id: rebuiltSummit.fragment,
      entry: rebuiltSummit.entry,
      read: rebuiltSummit.readStart,
      end: rebuiltSummit.end,
      accepted: receipts,
    })
  }
  assert.equal(engine, 'game')
  const report = resolve(from)
  const directory = dirname(report)
  const reportSha256 = receipts[engine]
  assert(reportSha256)
  const { value: r } = await readEvidenceArtifact(directory, {
    path: basename(report),
    sha256: reportSha256,
  })
  assert.deepEqual(
    [r.name, r.engine, r.status, r.profile, r.save.path, r.source.controller],
    [
      `${engine}-shushan-readback`,
      engine,
      'passed',
      'verify',
      '120.end.save.json',
      '7441a5ac70d81410f1d2cba6cc7defe341d5e121fb6f051ff0c16531ee79e16e',
    ],
  )
  assert.deepEqual(r.shushan, { ...sacrifice.end, controlReturned: true })
  assert.deepEqual(r.step, sacrifice.freshStep.completion)
  const checkpoint = await readEvidenceArtifact(directory, r.save)
  assert.equal(checkpoint.binding.status, 'verified')
  // The evidence file includes a final newline. Feed the exact native bytes
  // that the readback browser consumed, bound separately by source.terminal.
  const original = Buffer.from(JSON.stringify(checkpoint.value))
  assert.equal(sha256(original), r.source.terminal)
  return {
    predecessor: { report, reportSha256, sha256: r.source.terminal, rebuilt: false },
    original,
  }
}

export const courtyard = [157, 2640, 2643, 133]
export const gate = {
  ...branch(sacrifice, {
    fragment: '121',
    name: 'shushan-gate',
    endEvent: 'inside-shushan-courtyard',
    track: 69,
    ranges: [[155, 2517, 2520, 132], courtyard],
    // The master's warning and the courtyard threshold share a cell.
    // The first interrupts the approach three committed steps before the second.
    legs: [
      ['masters-warning', 'U29', [132, 39], 2518, 's155', 'dialogue'],
      ['enter-courtyard', 'U3', [122, 86], 2520, 's157'],
    ],
    visits: [
      {
        leg: 0,
        scene: 's155',
        owner: 2518,
        touch: true,
        face: 'up',
        id: 'warning',
        pages: 3,
        first: 22548,
        last: 22558,
      },
    ],
    end: point('s157', 122, 86, 'up'),
    step: ['U1', [122, 85], 'up'],
  }),
  readStart: readMountainGate,
  traceConfig: 'scripts/e2e/shushan.config.mts',
}
export const runGate = (args = process.argv.slice(2), live) => playCapital(gate, args, live)
if (directStoryCommand(import.meta.url)) await runGate()
