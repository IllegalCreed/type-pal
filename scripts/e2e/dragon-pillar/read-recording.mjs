import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstat, readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { readEvidenceArtifact } from '../evidence-artifact.mjs'
import { fragment, party } from './contract.mjs'

// Compare the expected document set, but bind its bytes at recording time.
// The common verifier separately classifies changes since the recording.
function checkAdmission(report, expected) {
  const { workflow, ...plan } = report.admission
  const { workflow: current, ...required } = expected
  assert.deepEqual(plan, required, 'unexpected pillar recording plan')
  const route = ({ kind, operations, card, documents }) => ({
    kind,
    operations,
    card,
    documents: documents.map(({ path, anchors }) => ({ path, anchors })),
  })
  assert.deepEqual(route(workflow), route(current), 'incomplete pillar workflow')
  for (const { path, sha256 } of workflow.documents) {
    assert.match(sha256, /^[a-f0-9]{64}$/u)
    assert.equal(report.hashes[path], sha256, 'execution did not bind the opened document')
  }
}

async function readImage(directory, image, name) {
  assert.equal(image.path, name, 'unexpected pillar image path')
  const path = resolve(directory, name)
  const stat = await lstat(path)
  assert(stat.isFile(), 'pillar image must be a regular file')
  assert.equal(stat.size, image.bytes, 'pillar image byte count differs')
  const png = await readFile(path)
  assert.equal(png.length, image.bytes)
  assert.equal(createHash('sha256').update(png).digest('hex'), image.sha256)
  assert(
    png.toString('hex', 0, 8) === '89504e470d0a1a0a' &&
      png.toString('hex', png.length - 12) === '0000000049454e44ae426082',
    'missing PNG signature or end chunk',
  )
  return { path, sha256: image.sha256, byteLength: png.length }
}

function checkPalette(sample, stage) {
  assert.equal(sample.stage, stage, 'wrong party palette stage')
  assert.equal(sample.details.scene, 's144')
  assert.equal(sample.rows.length, party.length)
  for (const [slot, row] of sample.rows.entries()) {
    assert.equal(row.id, party[slot])
    assert.equal(row.slot, slot)
    const { opaque, exact, reds, visibleReds } = row
    assert(
      [opaque, exact, reds, visibleReds].every((n) => Number.isSafeInteger(n) && n >= 0) &&
        opaque >= exact &&
        opaque >= reds &&
        exact > 20 &&
        visibleReds <= exact &&
        visibleReds <= reds,
      'invalid party pixel counts',
    )
  }
}

function checkRestoration(native, input, restored) {
  assert.equal(native.position.sceneId, 's144')
  assert.deepEqual(input.sceneRuntime, native.sceneRuntime)
  assert.deepEqual(restored.position, input.position)
  const appearance = ({ world }) =>
    world.party.map(({ template, appearance }) => [template, appearance?.spriteId])
  for (const save of [input, restored]) {
    assert.deepEqual(appearance(save), appearance(native), 'restored party appearance differs')
    assert.deepEqual(
      save.world.script.vars,
      native.world.script.vars,
      'restored script variables differ',
    )
  }
}

export async function readPillarRecording(path, engine, expected) {
  const directory = dirname(path)
  const reportFile = await readEvidenceArtifact(directory, { path: basename(path) })
  const { value: report } = reportFile
  assert.equal(report.engine, engine)
  assert.match(report.revision, /^[a-f0-9]{40}$/u, 'invalid recording revision')
  assert(['verify', 'capture'].includes(report.profile))
  assert.equal(report.cases.length, 1, 'expected one pillar case')
  const [sample] = report.cases
  assert.deepEqual(
    report.predecessor,
    { ...report.save, kind: 'canonical-world-save-fixture' },
    'pillar predecessor differs from recorded input',
  )
  const current = report.fragment === fragment
  if (current) checkAdmission(report, expected)
  else
    assert(report.fragment === 'cliff-sage-foreground' && !report.admission, 'unrelated recording')

  const files = []
  const remember = ({ path, sha256, byteLength }) => files.push({ path, sha256, byteLength })
  remember(reportFile)
  async function artifact(ref) {
    assert(ref?.path, 'missing pillar evidence reference')
    const record = await readEvidenceArtifact(directory, ref)
    assert.equal(record.binding.status, 'verified', 'unbound pillar evidence')
    remember(record)
    return record.value
  }
  async function paletteAt(ref, stage) {
    const palette = await artifact(ref)
    checkPalette(palette, stage)
    remember(await readImage(directory, palette.image, `party-palette-${stage}.png`))
    return palette
  }

  // recompareBoundStory publishes the report first, then its raw story trace.
  const trace = await artifact(sample.raw)
  const input = await artifact(report.save)
  if (current) {
    if (engine === 'reforge') {
      const native = await artifact(sample.nativeEntry?.save)
      const restored = await artifact(sample.readback)
      checkRestoration(native, input, restored)
      await paletteAt(sample.nativeEntry.presentation, 'native-entry')
    }
    await paletteAt(sample.partyPalette.initial, 'restored-world')
  }
  const palette = await paletteAt(sample.partyPalette.collapse, 'collapse-cue')
  const interlude = await artifact(sample.interlude)
  assert(
    Object.hasOwn(interlude.images, 'between-first-full'),
    'missing first fully lit gallery image',
  )
  for (const [label, { image }] of Object.entries(interlude.images)) {
    assert.match(label, /^[a-z0-9-]+$/u)
    remember(await readImage(directory, image, `interlude-${label}.png`))
  }
  const presentation = await artifact(sample.collapse)
  if (sample.foregroundSage || (current && engine === 'reforge'))
    await artifact(sample.foregroundSage)
  const continuous = sample.partyRenders ? await artifact(sample.partyRenders) : null
  return { report, files, trace, interlude, continuous, palette, presentation, input }
}
