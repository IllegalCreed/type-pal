import assert from 'node:assert/strict'
import { escapeSources, reforgeFixture, spec } from './battle-enemy-escape-fixture.mjs'
import { enemyEscapeObserver } from './battle-enemy-escape-observer.mjs'
import { dismissGameBoot, restoreGameCheckpoint } from './battle-game-checkpoint.mjs'
import { recordBattlePage } from './battle-page.mjs'
import { runBrowserJourney, sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { canonicalInput, pressRecordedKey, withRecordedKey } from './input-ledger.mjs'

const [engine, mode] = process.argv.slice(2)
assert(
  ['game', 'reforge'].includes(engine) &&
    [undefined, '--probe', '--capture'].includes(mode) &&
    process.argv.length <= 4,
  'usage: node scripts/e2e/battle-enemy-escape.mjs game|reforge [--probe|--capture]',
)
const read = (page) => page.evaluate(() => globalThis.__enemyEscape?.read())
const trace = (page) => page.evaluate(() => globalThis.__enemyEscape.trace())
const ready = (state) => state?.scene === spec.scene && state.ready
const pageKey = (box) => JSON.stringify([box?.at, box?.text, box?.style])
const confirmable = (box) =>
  box && ['waiting-input', 'waiting-page-key', 'waiting-end-key'].includes(box.phase)

async function gameFixture(page, baseURL, until) {
  await page.goto(`${baseURL}/?skip-intro=1&dev-scene=36`)
  await until(
    async () => {
      await dismissGameBoot(page)
      return read(page)
    },
    ready,
    'Game predecessor map',
    60_000,
  )
  const canonical = await page.evaluate(async () => {
    const { serializeSave } = await import('/src/tools/save-io.ts')
    return serializeSave(globalThis.__tpgs)
  })
  const payload = JSON.parse(canonical)
  const gs = payload.gs
  const [col, row] = spec.start
  const x = 16 * (col - row),
    y = 8 * (col + row)
  gs.party = { x, y, facing: 'right' }
  gs.camera = { x: x - 160, y: y - 112 }
  gs.trail = Array.from({ length: 5 }, (_, i) => ({ x: x - i * 16, y: y - i * 8, dir: 'right' }))
  gs.partyMembers = [0, 2]
  gs.dwCash = 150
  gs.inventory = []
  // The s034 precursor enables the authored s036 encounter.
  for (const table of [gs.npcs, gs.allEventObjects]) {
    for (const [id, state] of [
      [601, 0],
      [602, 2],
      [603, 0],
    ]) {
      const actor = table.find((npc) => npc.id === id)
      assert(actor, `missing native e${id}`)
      actor.sState = state
    }
  }
  return { payload, canonicalSha256: sha256(canonical) }
}

async function restoreReforge(page, baseURL, payload) {
  await page.route('**/__q2-enemy-escape-save.json', (request) =>
    request.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(payload),
    }),
  )
  await page.goto(`${baseURL}/?e2e-load=%2F__q2-enemy-escape-save.json`)
}

async function playEncounter({
  page,
  baseURL,
  until,
  capture,
  fixture,
  report,
  result,
  press,
  record,
}) {
  const { context } = result
  if (engine === 'game') {
    result.slotReadback = await restoreGameCheckpoint({
      page,
      baseURL,
      until,
      press,
      payload: fixture.payload,
      readMenu: async () => (await read(page))?.menu,
    })
    assert.equal(result.slotReadback, report.save.sha256)
  } else await restoreReforge(page, baseURL, fixture.payload)
  const initial = await until(
    () => read(page),
    (state) => ready(state) && (engine === 'game' || state.checkpoint === 'loaded'),
    'native encounter fixture ready',
    60_000,
  )
  result.initial = initial
  assert.deepEqual(initial.position, spec.start)
  assert.deepEqual(
    initial.party.map(([id]) => id),
    spec.party,
  )
  assert.equal(initial.ownerState, 2)
  await capture.arm(page, {
    event: 'before-enemy-escape',
    scene: spec.scene,
    grid: spec.start,
  })
  let contact
  await withRecordedKey({
    keyboard: page.keyboard,
    key: 'ArrowRight',
    body: async () => {
      contact = await until(
        () =>
          page.evaluate(() =>
            globalThis.__enemyEscape.trace().events.find(({ kind }) => kind === 'contact'),
          ),
        Boolean,
        'e602 contact after one right step',
        7000,
      )
    },
    onInput: (action) => record({ ...action, context, phase: 'approach' }),
  })
  assert.deepEqual(contact.position, spec.contact)
  let confirms = 0
  for (;;) {
    const state = await until(
      () => read(page),
      (value) => confirmable(value?.box),
      'next authored dialogue',
    )
    const key = pageKey(state.box)
    if (capture.enabled && state.box.text)
      await capture.readable(state.box.text, key, async () => pageKey((await read(page)).box))
    if (state.scene === spec.nextScene) {
      result.returned = state
      break
    }
    assert(++confirms < 10, 'enemy escape did not finish within bounded confirm count')
    await press(engine === 'game' ? 'Space' : 'Enter', 'dialogue')
    await until(
      () => read(page),
      (value) => !confirmable(value?.box) || pageKey(value.box) !== key,
      'native dialogue confirmation consumed',
    )
  }
  await capture.finish(page, {
    event: 'enemy-escape-scene-continuation',
    scene: result.returned.scene,
    grid: result.returned.position,
  })
}

const observer = enemyEscapeObserver({ ...spec, engine })
await runBrowserJourney({
  name: `q2-enemy-escape-${engine}-${mode?.slice(2) ?? 'verify'}`,
  packageName: `@type-pal/${engine}`,
  traceConfig: `scripts/e2e/battle-enemy-escape-${engine}.config.mts`,
  environment: { E2E: '1', VITE_PROJECT_ID: 'pal' },
  sources: escapeSources(engine),
  arguments: ['--headless', ...(mode === '--capture' ? [mode] : [])],
  viewport: { width: 960, height: 720 },
  initScripts: [installCommittedRoutePlayback, observer],
  async journey({ newPage, until, baseURL, report, out, capture }) {
    Object.assign(report, { engine, input: spec, cases: [] })
    let fixture
    if (engine === 'game') {
      const setup = await newPage('canonical-boot')
      try {
        fixture = await gameFixture(setup, baseURL, until)
      } finally {
        await setup.close()
      }
    } else fixture = await reforgeFixture()
    report.save = {
      ...(await writeEvidenceArtifact(out, 'input.json', fixture.payload)),
      ...(fixture.canonicalSha256 ? { canonicalSha256: fixture.canonicalSha256 } : {}),
    }
    report.fragment = 'q2-enemy-escape'
    report.predecessor = { kind: 'enemy-escape-fixture', ...report.save }
    for (let i = 1; i <= (mode ? 1 : 2); i++) {
      const context = `half-snake-${i}`
      const result = { context, actionRange: { start: report.actions.length } }
      report.cases.push(result)
      const page = await newPage(context)
      const record = (action) => report.actions.push(canonicalInput(action))
      const press = async (key, phase) => {
        await pressRecordedKey({ keyboard: page.keyboard, action: { key, phase, context }, record })
        if (engine === 'game') {
          const frame = await page.evaluate(() => globalThis.__tpgs?.frameNum)
          if (frame !== undefined) {
            const consumed = await page.waitForFunction(
              (prior) => globalThis.__tpgs.frameNum > prior,
              frame,
              { timeout: 3000 },
            )
            await consumed.dispose()
          }
        }
      }
      const recording = {}
      try {
        const native = await recordBattlePage(
          { page, out, runId: context, result: recording, readTrace: trace },
          async () => {
            await playEncounter({
              page,
              baseURL,
              until,
              capture,
              fixture,
              report,
              result,
              press,
              record,
            })
          },
        )
        assert(native.events.length, 'empty enemy escape trace')
        assert.deepEqual(native.errors, [])
        assert.equal(native.overflow, false)
      } finally {
        result.actionRange.end = report.actions.length
        if (recording.trace) result.raw = recording.trace
      }
    }
  },
})
