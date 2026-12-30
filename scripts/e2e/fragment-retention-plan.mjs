import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  closeSync,
  lstatSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  realpathSync,
} from 'node:fs'
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { assertSplitSound } from './capture-transcode.mjs'

export const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const hashPattern = /^[0-9a-f]{64}$/u
const timestamp = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z$/u

// Never accept deletion paths supplied by a plan or by a media receipt.
export function ordinary(root, file) {
  const local = relative(root, file)
  assert(
    local && !isAbsolute(local) && !local.startsWith('..') && realpathSync(file) === file,
    `outside or linked: ${file}`,
  )
  const s = lstatSync(file)
  assert(s.isFile() && s.nlink === 1, `not an independent file: ${file}`)
  return s
}

export function fingerprint(root, file) {
  const before = ordinary(root, file)
  const hash = createHash('sha256')
  const block = Buffer.allocUnsafe(256 * 1024)
  const fd = openSync(file, 'r')
  try {
    let n = readSync(fd, block)
    while (n > 0) {
      hash.update(block.subarray(0, n))
      n = readSync(fd, block)
    }
  } finally {
    closeSync(fd)
  }
  const after = ordinary(root, file)
  assert(
    before.ino === after.ino && before.ctimeMs === after.ctimeMs,
    `changed while reading: ${file}`,
  )
  return { path: relative(root, file), sha256: hash.digest('hex'), bytes: after.size }
}

function reference(root, base, ref) {
  assert.match(ref.sha256, hashPattern)
  const file = resolve(base, ref.path)
  const pin = fingerprint(root, file)
  assert.equal(pin.sha256, ref.sha256, `changed evidence: ${file}`)
  if (ref.byteLength !== undefined) assert.equal(pin.bytes, ref.byteLength, file)
  return pin
}

// A continuous readback stores the final save as a JSON evidence file with
// one trailing LF. The browser consumes the exact native payload without
// that LF. Bind both byte streams to the original controller and last stage.
function readbackInput(root, prior, save, engine) {
  assert.deepEqual([prior.status, prior.profile, prior.errors], ['passed', 'verify', []])
  const { source } = prior
  const file = reference(root, root, { path: source.path, sha256: source.controller })
  const batch = JSON.parse(readFileSync(resolve(root, file.path)))
  assert.deepEqual(
    [batch.kind, batch.status, batch.wholeChapter],
    ['continuous-story-replay', 'passed', true],
  )
  const { terminal } = batch
  assert.equal(prior.save.path, `${terminal}.end.save.json`)
  assert.equal(source.endpoint.path, `continuous-${terminal}-live.json`)
  const stage = reference(root, dirname(batch.engineReports[engine]), source.endpoint)
  const end = JSON.parse(readFileSync(resolve(root, stage.path)))
  assert.deepEqual(
    [end.engine, end.fragment, end.status, end.endWorld.controlReturned],
    [engine, terminal, 'passed', true],
  )
  if (engine === 'reforge') assert.equal(end.diagnosticHandoff.status, 'captured')
  const payload = engine === 'game' ? end.world : end.diagnosticHandoff.payload
  const native = JSON.stringify(payload)
  assert.equal(
    save.sha256,
    createHash('sha256').update(`${native}\n`).digest('hex'),
    'readback payload mismatch',
  )
  assert.equal(digest(payload), source.terminal, 'readback terminal mismatch')
}

// The predecessor is part of the recording report's digest. Check the live
// artifacts too, including native handoffs that have no checkpoint file.
function predecessor(root, engine, link) {
  const file = link.report
  const directory = dirname(file)
  reference(root, root, { path: file, sha256: link.reportSha256 })
  const prior = JSON.parse(readFileSync(file))
  assert.equal(prior.engine, engine)
  assert.match(link.sha256, hashPattern)
  if (link.browserSha256) {
    assert.equal(prior.status, 'passed')
    reference(root, directory, { path: 'report.json', sha256: link.browserSha256 })
    const terminal = prior.fragments.at(-1).receipt
    const checked = reference(root, directory, terminal)
    const stage = JSON.parse(readFileSync(resolve(root, checked.path)))
    assert.equal(stage.diagnosticHandoff.status, 'captured')
    assert.equal(digest(stage.diagnosticHandoff.payload), link.sha256)
    return
  }
  if (prior.checkpoint)
    assert.deepEqual(
      [prior.status, prior.profile, prior.kind],
      ['passed', 'verify', 'verify'],
      'formal predecessor required',
    )
  const save = reference(root, directory, prior.checkpoint ?? prior.save)
  if (!prior.checkpoint && prior.source?.terminal === link.sha256) {
    readbackInput(root, prior, save, engine)
    return
  }
  assert.equal(save.sha256, link.sha256, 'predecessor save mismatch')
}

function acceptance(root, split, side, ref, profile) {
  const { fragment } = split
  const { engine } = side
  const file = ref.path
  assert.equal(basename(file), 'report.json')
  const pin = reference(root, root, ref)
  assert.equal(file, resolve(file))
  const r = JSON.parse(readFileSync(file))
  assert.deepEqual(
    [r.fragment, r.engine, r.status, r.persistence?.freshContext],
    [fragment, engine, 'passed', true],
    file,
  )
  assert(
    r.contextTraces?.length && r.presentation && r.checkpoint,
    `missing trace or checkpoint: ${file}`,
  )
  assert.deepEqual(
    [r.profile, r.checks.terminalSave, r.checks.terminalRestore],
    [profile, 'passed', 'passed'],
    'expected verified terminal save and restore',
  )
  assert(!r.errors?.length && r.contextTraces.length >= 2)
  assert(r.revision && r.revision === side.revision, 'recording revision mismatch')
  assert(
    r.route.status === 'passed' && r.checkpointWorld.controlReturned === true,
    'control not restored',
  )
  assert.deepEqual(r.predecessor, side.predecessor, 'different predecessor')
  if (!fragment.includes('-')) {
    assert(r.freshPresentation && r.kind === profile && r.case === split.case)
    const route = basename(dirname(side.report)).slice(0, -'-capture-'.length - 24)
    assert.equal(r.name, profile === 'verify' ? route : `${route}-capture`)
  }
  const originals = [r.presentation, ...r.contextTraces, r.checkpoint]
  if (r.battleTrace) originals.push(r.battleTrace)
  if (r.freshPresentation) originals.push(r.freshPresentation)
  return {
    report: pin,
    originals: originals.map((item) => reference(root, dirname(file), item)),
    save: r.checkpoint.sha256,
  }
}

function acceptedPair(root, split) {
  const { fragment, recordings, formalAcceptance } = split
  assert.match(fragment, /^\d{3,}(?:-[a-z0-9]+)*$/u)
  assert.deepEqual(
    [split.status, split.kind, split.speed, split.channels],
    ['passed', 'capture', 1, { left: 'game', right: 'reforge' }],
  )
  assert(split.duration > 0)
  assertSplitSound(split)
  assert.deepEqual(split.findings ?? [], [])
  assert.deepEqual(split.comparison.findings, [])
  assert.deepEqual(split.sourceChanges, [])
  assert.equal(recordings.length, 2)
  assert.equal(split.decoded.length, 2)
  if (!fragment.includes('-') || formalAcceptance)
    assert.equal(formalAcceptance?.length, 2, 'missing formal pair')
  return ['game', 'reforge'].map((engine) => {
    const decoded = split.decoded.find((d) => d.engine === engine)
    assert(decoded?.sceneChecks.length, `no decoded scene check: ${engine}`)
    for (const frame of [...decoded.spans, ...decoded.sceneChecks])
      assert.equal(frame.status, 'passed', engine)
    const side = recordings.find((s) => s.engine === engine)
    assert(side && side.report === resolve(side.report), `missing ${engine} report`)
    const report = {
      path: side.report,
      sha256:
        side.reportSha256 ?? side.originals?.find((item) => item.path === side.report)?.sha256,
    }
    predecessor(root, engine, side.predecessor)
    const capture = acceptance(root, split, side, report, 'capture')
    const formal = formalAcceptance?.find((s) => s.engine === engine)
    assert(
      !formalAcceptance || (formal && formal.report.path !== side.report),
      'missing independent verification',
    )
    const verification = formal ? acceptance(root, split, side, formal.report, 'verify') : capture
    const directory = dirname(side.report)
    assert.equal(dirname(directory), root)
    assert.equal(side.recording, resolve(directory, 'story.mp4'))
    assert.match(side.recordingSha256, hashPattern)
    for (const original of side.originals ?? []) {
      assert(
        capture.originals
          .concat(capture.report)
          .some(
            (o) =>
              o.path === relative(root, original.path) &&
              o.sha256 === original.sha256 &&
              o.bytes === original.byteLength,
          ),
        `unbound capture input: ${original.path}`,
      )
    }
    return { engine, capture, verification }
  })
}

function captureFiles(root, directory, report) {
  const { media } = report
  assert.equal(media.kind, 'local-fragment-capture')
  assert.deepEqual(
    [media.engine, media.fragment, media.status],
    [report.engine, report.fragment, 'passed'],
  )
  assert.equal(media.frames.length, 3)
  const sources = [
    ['story.mp4', media.video],
    ['story.webm', media.native],
    ...media.frames.map((row, i) => [`story-frame-${i + 1}.png`, row]),
  ]
  return sources.flatMap(([name, pin]) => {
    const file = resolve(directory, name)
    assert.equal(pin.path, file)
    assert.match(pin.sha256, hashPattern)
    if (!lstatSync(file, { throwIfNoEntry: false })) return []
    const item = reference(root, directory, pin)
    const s = ordinary(root, file)
    return [{ ...item, dev: s.dev, ino: s.ino, ctime: s.ctimeMs }]
  })
}

// Only completed captures of this exact route up to its accepted take. A new run,
// another branch on the same map and all checkpoint/trace files are out of scope.
function inspectTakes(root, split, keep) {
  const retired = [],
    held = [],
    reports = []
  const names = readdirSync(root).sort()
  for (const side of split.recordings) {
    const chosen = basename(dirname(side.report))
    const prefix = chosen.slice(0, -24)
    assert(
      prefix.startsWith(`${side.engine}-${split.fragment}-`) &&
        prefix.endsWith('-capture-') &&
        timestamp.test(chosen.slice(-24)),
      chosen,
    )
    for (const name of names) {
      if (name > chosen || !name.startsWith(prefix) || !timestamp.test(name.slice(prefix.length)))
        continue
      const dir = resolve(root, name)
      const file = resolve(dir, 'report.json')
      const pin = fingerprint(root, file)
      const r = JSON.parse(readFileSync(file))
      assert.deepEqual(
        [r.name, r.engine, r.fragment, r.profile],
        [prefix.slice(0, -1), side.engine, split.fragment, 'capture'],
        name,
      )
      reports.push(pin)
      if (name === chosen) assert.equal(r.media.video.sha256, side.recordingSha256)
      if (r.status !== 'passed' || r.media?.status !== 'passed' || r.errors?.length) {
        assert.notEqual(name, chosen, 'unhealthy accepted take')
        assert(!keep.has(name), `inspect failed evidence separately: ${name}`)
        held.push({ name, reason: 'failed or incomplete' })
        continue
      }
      const files = captureFiles(root, dir, r)
      if (keep.has(name)) {
        assert(
          files.some((f) => ['story.webm', 'story.mp4'].includes(basename(f.path))),
          `protected media missing: ${name}`,
        )
        held.push({ name, reason: keep.get(name), files })
        continue
      }
      retired.push(...files)
    }
  }
  for (const name of keep.keys())
    assert(
      held.some((h) => h.name === name),
      `unknown protected take: ${name}`,
    )
  return { retired, held, reports }
}

export function inspectFragment(root, receipt, keep = new Map()) {
  assert(realpathSync(root) === root && receipt.endsWith('.json') && receipt.startsWith(root + sep))
  const source = fingerprint(root, receipt)
  const split = JSON.parse(readFileSync(receipt))
  assert.equal(dirname(split.target), dirname(receipt))
  assert(
    split.target.endsWith('.mp4') &&
      !['story.mp4', 'continuous-story.mp4'].includes(basename(split.target)),
  )
  const video = reference(root, root, { path: split.target, sha256: split.sha256 })
  assert(video.bytes > 0)
  const pair = acceptedPair(root, split)
  const { retired, held, reports } = inspectTakes(root, split, keep)
  const preserved = { fragment: split.fragment, source, video, pair, held, reports }
  const protectedPaths = new Set([video.path, source.path, ...reports.map((r) => r.path)])
  for (const { capture, verification } of pair)
    for (const p of [capture, verification])
      for (const row of [p.report, ...p.originals]) protectedPaths.add(row.path)
  assert(
    retired.every((row) => !protectedPaths.has(row.path)) &&
      new Set(retired.map((r) => r.path)).size === retired.length,
  )
  return { preserved, retired }
}
