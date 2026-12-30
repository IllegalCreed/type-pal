import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, resolve } from 'node:path'
import test from 'node:test'
import { checkoutFiles, isTaskDocument, repoRoot, taskInfo } from '../docs/check.mjs'
import { readRetentionLine, runRetention } from '../e2e/fragment-retention.mjs'
import { storyComparators } from '../e2e/story-comparison-registry.mjs'
import {
  PART_DIRECTORY,
  PROGRESS_PATH,
  packProgress,
} from '../script-governance/progress-storage.mjs'

const baseline = '1d4ed1ff2a3cfe8022fecb6a3b8403b1042f9c8f'

function checkCard(name, text, routes) {
  const [, number, kind] = /^E2E-(\d{3,})-([^-.]+)/u.exec(name)
  const lines = text.split('\n').filter((line) => line.startsWith('E2E-Retention:'))
  assert(lines.length, `missing E2E-Retention: ${name}`)
  const ids = new Set()
  for (const line of lines) {
    const { fragment } = readRetentionLine(line)
    assert.equal(fragment.split('-')[0], number, name)
    assert(routes.has(fragment) && !ids.has(fragment), `unknown or duplicate route: ${fragment}`)
    ids.add(fragment)
  }
  assert.equal(ids.has(number), kind === '1', `main/side mismatch: ${name}`)
  return ids
}

test('newly completed story cards must carry verified retention summaries', () => {
  const index = execFileSync(
    'git',
    ['--no-replace-objects', 'show', `${baseline}:docs/tasks/cards/index.md`],
    { cwd: repoRoot, encoding: 'utf8' },
  )
  const prior = new Set(
    index
      .split('\n')
      .filter((line) => line.includes('| done |'))
      .map((line) => /\]\((?:\.\.\/archive\/done\/)?(E2E-\d{3,}-[^)]+\.md)\)/u.exec(line)?.[1])
      .filter(Boolean),
  )
  assert(prior.has('E2E-036-1-suzhou-gate.md'))
  const seen = new Set()
  for (const file of checkoutFiles(repoRoot).filter(isTaskDocument)) {
    const name = basename(file)
    if (!/^E2E-\d{3,}-/u.test(name) || prior.has(name)) continue
    const text = readFileSync(resolve(repoRoot, file), 'utf8')
    if (taskInfo(file, text).status !== 'done') continue
    for (const id of checkCard(name, text, storyComparators)) {
      assert(!seen.has(id), `duplicate retention across cards: ${id}`)
      seen.add(id)
    }
  }
})

function fixture(t) {
  const repo = realpathSync(mkdtempSync(resolve(tmpdir(), 'retention-')))
  t.after(() => rmSync(repo, { recursive: true, force: true }))
  execFileSync('git', ['init', '-q'], { cwd: repo })
  const root = resolve(repo, 'build/e2e')
  function put(path, data) {
    mkdirSync(dirname(path), { recursive: true })
    const content = typeof data === 'string' ? data : JSON.stringify(data)
    writeFileSync(path, content)
    return {
      path,
      sha256: createHash('sha256').update(content).digest('hex'),
      byteLength: Buffer.byteLength(content),
    }
  }
  const fragment = '037'
  function take(engine, day, status = 'passed', route = 'forest', profile = 'capture') {
    const name = [engine, fragment, route, ...(profile === 'capture' ? ['capture'] : [])].join('-')
    const old = put(resolve(root, `${engine}-036/end.save.json`), engine)
    const parent = put(resolve(root, `${engine}-036/report.json`), {
      engine,
      checkpoint: old,
      profile: 'verify',
      kind: 'verify',
      status: 'passed',
    })
    const predecessor = { report: parent.path, reportSha256: parent.sha256, sha256: old.sha256 }
    const dir = resolve(root, `${name}-2026-12-${day}T01-42-14-123Z`)
    const file = (leaf) => put(resolve(dir, leaf), dir + leaf)
    const save = file('end.save.json')
    const media =
      profile === 'capture'
        ? {
            kind: 'local-fragment-capture',
            engine,
            fragment,
            status,
            video: file('story.mp4'),
            native: file('story.webm'),
            frames: [1, 2, 3].map((n) => file(`story-frame-${n}.png`)),
          }
        : undefined
    const report = put(resolve(dir, 'report.json'), {
      name,
      engine,
      fragment,
      status,
      profile,
      media,
      revision: 'test-revision',
      route: { status: 'passed' },
      checkpointWorld: { controlReturned: true },
      contextTraces: [file('trace.json'), file('fresh.json')],
      freshPresentation: file('fresh-presentation.json'),
      kind: profile,
      case: 'story',
      predecessor,
      checks: { terminalSave: 'passed', terminalRestore: 'passed' },
      presentation: file('presentation.json'),
      checkpoint: save,
      persistence: { freshContext: true },
    })
    return { report, dir, save, media, predecessor }
  }
  const engines = ['game', 'reforge']
  const a = engines.map((engine) => take(engine, 15))
  const formal = engines.map((engine) => take(engine, 16, 'passed', 'forest', 'verify'))
  const target = put(resolve(root, 'review/037.mp4'), 'stereo')
  const split = {
    fragment,
    status: 'passed',
    kind: 'capture',
    case: 'story',
    speed: 1,
    channels: { left: 'game', right: 'reforge' },
    peaks: [16, 640],
    duration: 3,
    target: target.path,
    sha256: target.sha256,
    comparison: { findings: [] },
    sourceChanges: [],
    decoded: engines.map((engine) => ({ engine, spans: [], sceneChecks: [{ status: 'passed' }] })),
    recordings: engines.map((engine, i) => ({
      engine,
      revision: 'test-revision',
      report: a[i].report.path,
      predecessor: a[i].predecessor,
      reportSha256: a[i].report.sha256,
      recording: a[i].media.video.path,
      recordingSha256: a[i].media.video.sha256,
    })),
    formalAcceptance: engines.map((engine, i) => ({ engine, report: formal[i].report })),
  }
  const source = put(resolve(root, 'review/split.json'), split)
  const receipt = source.path
  const parts = []
  function appendProgress(note) {
    const visit = `visit-${parts.length + 1}`
    const ref = { path: 'build/e2e/review/split.json', sha256: source.sha256 }
    const event = {
      id: visit,
      at: '2026-12-16T02:00:00Z',
      actor: 'reviewer',
      entry: { sceneId: 's037', channel: 'onEnter', schemeId: 'default', stageId: 'initial' },
      context: { id: visit, description: `Forest arrival ${visit}` },
      axis: 'review',
      from: 'unreviewed',
      to: 'in-review',
      sourceFingerprint: source.sha256,
      dependencies: [ref],
      evidence: [ref],
      note,
    }
    const batch = packProgress([event], parts.length)
    parts.push(...batch.parts)
    mkdirSync(resolve(repo, PART_DIRECTORY), { recursive: true })
    for (const [path, bytes] of batch.files) writeFileSync(resolve(repo, path), bytes)
    const index = {
      kind: 'type-pal-script-progress',
      version: 2,
      project: 'pal',
      scope: 'scene-hooks-and-entity-behavior-steps',
      eventCount: parts.length,
      parts,
    }
    const lines = ['```json script-progress-ledger', JSON.stringify(index), '```', '']
    put(resolve(repo, PROGRESS_PATH), lines.join('\n'))
    return resolve(repo, PART_DIRECTORY, parts.at(-1).file)
  }
  appendProgress('Inspect the split recording.')
  return {
    repo,
    a,
    split,
    receipt,
    formal,
    take,
    put,
    appendProgress,
    run: (action, ...args) => runRetention(repo, [action, receipt, ...args]),
  }
}

test('plan, apply and recheck preserve the formal pair, failures, exceptions and other routes', (t) => {
  const { run, take, a, formal, split } = fixture(t)
  const retry = take('game', 10)
  const held = take('game', 11)
  const keep = `${basename(held.dir)}=unique motion counterexample`
  const others = [
    take('game', 12, 'failed'),
    take('game', 14, 'passed', 'town'),
    take('reforge', 17),
  ]
  const { id, snapshot } = JSON.parse(run('plan', keep))
  assert.throws(() => run('plan', `${basename(others[0].dir)}=motion`), /inspect failed evidence/u)
  assert.equal(snapshot.retired.length, 15)
  assert.throws(() => run('apply', id), /plan changed/u)
  assert(existsSync(retry.media.native.path))
  const line = run('apply', id, keep)
  assert.equal(run('verify', id), line)
  assert.equal(run('apply', id, keep), line)
  const summary = readRetentionLine(line)
  assert.equal(summary.held, 2)
  assert.equal(summary.split, split.sha256)
  assert.equal(summary.game, formal[0].save.sha256)
  assert.equal(summary.removed, 15)
  for (const r of [retry, ...a]) {
    assert(!existsSync(r.media.video.path) && !existsSync(r.media.native.path))
    assert(r.media.frames.every((f) => !existsSync(f.path)))
    assert(existsSync(r.save.path) && existsSync(r.report.path))
  }
  for (const r of [held, ...others]) assert(existsSync(r.media.video.path))
  const routes = new Set(['037'])
  assert(checkCard('E2E-037-1-example.md', line, routes).has('037'))
  assert.throws(() => checkCard('E2E-037-1-example.md', '', routes), /missing/u)
  assert.throws(() => checkCard('E2E-038-1.md', line, routes))
  assert.throws(() => checkCard('E2E-037-1.md', `${line}\n${line}`, routes), /duplicate/u)
  assert.throws(
    () => readRetentionLine(line.replace('"removed":15', '"removed":0')),
    /summary changed/u,
  )
  writeFileSync(formal[1].save.path, 'edited')
  assert.throws(() => run('verify', id), /changed evidence/u)
})

test('a quiet channel in a normal split prevents retirement of either recording', (t) => {
  const { a, put, receipt, run, split } = fixture(t)
  put(receipt, { ...split, peaks: [640, 15] })
  assert.throws(() => run('plan'), /both engines’ original audio/u)
  assert(!existsSync(`${receipt}.retention.json`))
  for (const { media } of a) assert(existsSync(media.native.path) && existsSync(media.video.path))
})

test('changes to the last source, registered inputs or split verdict stop the whole deletion', (t) => {
  const { run, a, split, receipt, repo, put } = fixture(t)
  const { id } = JSON.parse(run('plan'))
  const last = a[1].media.frames[2]
  const bytes = readFileSync(last.path)
  writeFileSync(last.path, 'different')
  assert.throws(() => run('apply', id), /changed evidence/u)
  writeFileSync(last.path, bytes)
  const file = resolve(repo, 'docs/exception.md')
  put(file, last.sha256)
  assert.throws(() => run('apply', JSON.parse(run('plan')).id), /check references/u)
  unlinkSync(file)
  split.comparison.findings.push('unresolved')
  put(receipt, split)
  assert.throws(() => run('apply', id))
  assert(existsSync(a[0].media.video.path) && !existsSync(`${receipt}.retention.json`))
})

for (const field of ['path', 'sha256']) {
  test(`a ${field} in a later compressed ledger part stops deletion before the first file`, (t) => {
    const { a, appendProgress, receipt, run } = fixture(t)
    const { id } = JSON.parse(run('plan'))
    const last = a[1].media.frames.at(-1)
    const path = `build/e2e/${basename(a[1].dir)}/${basename(last.path)}`
    appendProgress(`Keep this frame for review: ${field === 'path' ? path : last.sha256}`)
    assert.throws(() => run('apply', id), /check references.*script-progress\.md/u)
    assert(existsSync(a[0].media.video.path) && existsSync(last.path))
    assert(!existsSync(`${receipt}.retention.json`))
  })
}

for (const file of ['index', 'part']) {
  test(`a missing ledger ${file} blocks cleanup before the plan is recorded`, (t) => {
    const { a, appendProgress, receipt, repo, run } = fixture(t)
    const { id } = JSON.parse(run('plan'))
    const part = appendProgress('Inspect the second visit.')
    unlinkSync(file === 'index' ? resolve(repo, PROGRESS_PATH) : part)
    assert.throws(() => run('apply', id), file === 'index' ? /ENOENT/u : /missing ledger parts/u)
    assert(existsSync(a[0].media.video.path) && !existsSync(`${receipt}.retention.json`))
  })
}

test('external receipts, links and tracked evidence are outside the cleanup boundary', (t) => {
  const { repo, a, run, receipt } = fixture(t)
  assert.throws(() => runRetention(repo, ['plan', resolve(repo, 'external.json')]), /checkout/u)
  const src = a[1].media.video.path
  const link = resolve(repo, 'alias')
  linkSync(src, link)
  assert.throws(() => run('plan'), /independent/u)
  unlinkSync(link)
  const frame = a[1].media.frames[1].path
  unlinkSync(frame)
  symlinkSync(src, frame)
  assert.throws(() => run('plan'), /linked/u)
  execFileSync('git', ['add', '-f', receipt], { cwd: repo })
  assert.throws(() => run('plan'), /tracked evidence/u)
  assert(existsSync(src))
})

test('a second capture cannot stand in for verification or lose protected media', (t) => {
  const { take, run, put, split, receipt } = fixture(t)
  const prior = take('game', 10)
  const keep = `${basename(prior.dir)}=timing evidence`
  const { id } = JSON.parse(run('plan', keep))
  const formal = split.formalAcceptance[0].report
  split.formalAcceptance[0].report = prior.report
  put(receipt, split)
  assert.throws(() => run('plan'), /expected verified terminal/u)
  split.formalAcceptance[0].report = formal
  put(receipt, split)
  unlinkSync(prior.media.video.path)
  assert.throws(() => run('apply', id, keep), /plan changed/u)
  assert(existsSync(prior.media.native.path))
  unlinkSync(prior.media.native.path)
  assert.throws(() => run('plan', keep), /protected media missing/u)
  const pred = split.recordings[0].predecessor
  const report = JSON.parse(readFileSync(pred.report))
  pred.reportSha256 = put(pred.report, { ...report, profile: 'capture', kind: 'capture' }).sha256
  put(receipt, split)
  assert.throws(() => run('plan'), /formal predecessor required/u)
  unlinkSync(pred.report)
  assert.throws(() => run('plan'), /ENOENT/u)
})

test('a chapter readback binds the terminal payload separately from the evidence newline', (t) => {
  const { a, formal, put, receipt, run, split } = fixture(t)
  const side = split.recordings[0]
  const link = side.predecessor
  const directory = dirname(link.report)
  const world = { gs: { sceneId: 146 } }
  const bytes = JSON.stringify(world)
  const endpoint = put(resolve(directory, 'continuous-036-live.json'), {
    engine: 'game',
    fragment: '036',
    status: 'passed',
    endWorld: { controlReturned: true },
    world,
  })
  const controller = put(resolve(directory, 'continuous-both.json'), {
    kind: 'continuous-story-replay',
    status: 'passed',
    wholeChapter: true,
    terminal: '036',
    engineReports: { game: resolve(directory, 'report.json') },
  })
  function bind(content, payload) {
    const save = put(resolve(directory, '036.end.save.json'), content)
    link.sha256 = createHash('sha256').update(payload).digest('hex')
    link.reportSha256 = put(link.report, {
      status: 'passed',
      profile: 'verify',
      engine: 'game',
      errors: [],
      save: { ...save, path: basename(save.path) },
      source: {
        path: controller.path,
        controller: controller.sha256,
        terminal: link.sha256,
        endpoint: { ...endpoint, path: basename(endpoint.path) },
      },
    }).sha256
    function attach({ path }) {
      return put(path, { ...JSON.parse(readFileSync(path)), predecessor: link })
    }
    side.reportSha256 = attach(a[0].report).sha256
    split.formalAcceptance[0].report = attach(formal[0].report)
    put(receipt, split)
  }
  bind(`${bytes}\n`, bytes)
  assert(JSON.parse(run('plan')).id)
  bind(`${bytes} \n`, bytes)
  assert.throws(() => run('plan'), /readback payload mismatch/u)
  bind(`${bytes}\n`, JSON.stringify({ gs: { sceneId: 147 } }))
  assert.throws(() => run('plan'), /readback terminal mismatch/u)
})
