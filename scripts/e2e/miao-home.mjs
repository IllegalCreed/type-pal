import assert from 'node:assert/strict'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { playCapital } from './capital-quay.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { pillarExit } from './shushan-pillars.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const bedsideReports = {
  game: '3f2a27bca537c578dfaacd53e074034fa59c059812ef26da094a86f6af439ad7',
  reforge: '8ba065358b496b2c5d34c0e897ffac8d8e9bb04d895dd9becbb368956ba77882',
}

// Read the unstepped endpoint of the single-page chapter run. Its independent
// restore took one rightward step. That diagnostic position must not be inherited.
export async function readBedside(engine, from) {
  const report = resolve(from)
  const directory = dirname(report)
  const reportSha256 = bedsideReports[engine]
  assert(reportSha256)
  const { value: r } = await readEvidenceArtifact(directory, {
    path: basename(report),
    sha256: reportSha256,
  })
  assert.deepEqual(
    [r.name, r.engine, r.status, r.profile, r.save.path, r.source.controller],
    [
      `${engine}-bedside-readback`,
      engine,
      'passed',
      'verify',
      '157.end.save.json',
      'e1cb4dadd9594be351e9f24f4cf81f68a26da836e780794e2561fd89b13b6e5e',
    ],
  )
  assert.deepEqual(r.bedside, { ...pillarExit.end, controlReturned: true })
  assert.deepEqual(r.step, pillarExit.freshStep.completion)
  const checkpoint = await readEvidenceArtifact(directory, r.save)
  assert.equal(checkpoint.binding.status, 'verified')
  const original = Buffer.from(JSON.stringify(checkpoint.value))
  assert.equal(sha256(original), r.source.terminal)
  return {
    predecessor: { report, reportSha256, sha256: r.source.terminal, rebuilt: false },
    original,
  }
}

export const porch = [176, 2915, 2943, 201]
export const home = {
  ...branch(pillarExit, {
    fragment: '158',
    name: 'miao-home',
    endEvent: 'outside-healers-home',
    track: 0,
    ranges: [[174, 2868, 2886, 202], porch],
    // Round the cabinet at [54,14] and enter the door's touch zone.
    legs: [['leave-the-sickroom', 'U1 R13 D6', [89, 0], 2868, 's176']],
    visits: [],
    end: point('s176', 89, 0, 'down'),
    step: ['D1', [89, 1], 'down'],
  }),
  readStart: readBedside,
  traceConfig: 'scripts/e2e/miao.config.mts',
}
export const runHome = (args = process.argv.slice(2), live) => playCapital(home, args, live)
if (directStoryCommand(import.meta.url)) await runHome()
