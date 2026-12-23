import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { tsImport } from 'tsx/esm/api'
import { auditAutomaticSteps } from './automatic-step-projection.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { decodeLongEvidence } from './long-evidence.mjs'
import { partyPoseScreens, partyPoseTimers, verifyPartyPoseTimer } from './party-pose-timing.mjs'

// Replay the host's decision at every recorded command and wake. Keep the
// old frame times, including late wakes. This checks the new scheduler at
// known inputs without rewriting any historical timer or its verdict.
export function replayPoseHolds(events, cadence, { historical = false } = {}) {
  const screens = partyPoseScreens(events, { historical })
  const plans = partyPoseTimers(events, screens)
  const actions = new Map()
  const wake = new Map()
  let run
  for (const row of events) {
    if (row.occurrence?.timing !== 'interactive') continue
    const command = row.occurrence.command?.command
    if (row.phase === 'command' && command) {
      if (run !== row.runId || !row.clock) cadence.clear()
      run = row.runId
      if (!row.clock) continue
      const screen = screens.get(row)
      if (!screen.foreground) continue
      const hold = cadence.observeForeground(command, row.clock.now, row.scene, screen)
      if (hold) actions.set(row.occurrence.id, hold)
    } else if (row.phase === 'wait-start') {
      const hold = actions.get(row.occurrence.id)
      const expected = plans.get(row)
      if (expected) {
        assert.equal(
          Boolean(hold),
          expected.scheduled,
          `pose at ${expected.pose} wrong screen ownership`,
        )
        assert.equal(
          hold?.ms ?? command.ms,
          expected.ms,
          `pose at ${expected.pose} misses scheduled deadline`,
        )
        verifyPartyPoseTimer(row, plans)
      }
      if (hold) wake.set(row.waitId, hold)
    } else if (row.phase === 'wait-end') {
      if (row.reason === 'deadline') wake.get(row.waitId)?.settled(row.now)
      wake.delete(row.waitId)
    }
  }
  return plans.size
}

// Feed the most recent local sample of each driver through the same proof
// used at the live gate. A diagnostic sample tests the checker, never releases
// a fragment. A clean checkout can still record its first run.
export async function replayStepSamples(build, plan) {
  const { ForegroundPoseCadence } = await tsImport(
    '../../packages/reforge/src/world-motion-runtime.ts',
    import.meta.url,
  )
  const missing = new Set(plan)
  const checked = []
  const folders = await readdir(build, { withFileTypes: true }).catch((error) => {
    if (error.code !== 'ENOENT') throw error
    return []
  })
  const newest = folders
    .filter(
      (entry) =>
        entry.isDirectory() && /(?:^|-)reforge-.*\d{4}-\d{2}-\d{2}T[\d-]+Z$/u.test(entry.name),
    )
    .sort((a, b) => b.name.slice(-24).localeCompare(a.name.slice(-24)))
  for (const { name } of newest) {
    if (!missing.size) break
    const dir = resolve(build, name)
    for (const path of await readdir(dir)) {
      const fragment = /^continuous-(\d{3})-live\.json$/u.exec(path)?.[1]
      if (!missing.has(fragment)) continue
      const report = await readEvidenceArtifact(dir, { path })
      const stage = report.value
      if (stage.engine !== 'reforge' || stage.status !== 'passed') continue
      assert.equal(stage.fragment, fragment)
      if (fragment >= '025') {
        assert.deepEqual([stage.mode, stage.kind], ['continuous', stage.profile])
        assert(['verify', 'capture'].includes(stage.profile))
      } else assert(['continuous', 'continuous-diagnostic'].includes(stage.profile))
      const [pin] = stage.contextTraces
      assert.equal(pin.path, `${fragment}-live-trace.json`)
      const trace = await readEvidenceArtifact(dir, pin)
      assert.equal(trace.binding.status, 'verified')
      try {
        const raw = trace.value.evidenceFormat ? decodeLongEvidence(trace.value) : trace.value
        const { summary } = auditAutomaticSteps(raw)
        const historical = !raw.causes.some((event) => Object.hasOwn(event, 'poseContext'))
        const poseHolds = replayPoseHolds(raw.causes, new ForegroundPoseCadence(), { historical })
        checked.push({
          fragment,
          profile: stage.profile,
          directory: name,
          report: report.sha256,
          trace: trace.sha256,
          poseContext: historical ? 'historical' : 'host',
          poseHolds,
          ...summary,
        })
      } catch (error) {
        throw new Error(`preflight ${fragment} ${name}: ${error.message}`, { cause: error })
      }
      missing.delete(fragment)
    }
  }
  return {
    checked: checked.sort((a, b) => a.fragment.localeCompare(b.fragment)),
    missing: [...missing],
  }
}
