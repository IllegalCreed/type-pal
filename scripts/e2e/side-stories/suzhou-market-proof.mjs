import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { parsePalSpriteChunk } from '../../../packages/shared/src/rle.ts'
import { assertActorRecording } from '../actor-recording-contract.mjs'
import { repoRoot } from '../browser-journey.mjs'
import { assertDependencyClosure, recordingDependencies } from '../evidence-dependencies.mjs'
import { displayRows, inspectDraws } from '../inn-ambush-compare.mjs'
import { inspectOrdinaryPlayerStride, inspectStoryWalkCycle } from '../ordinary-player-stride.mjs'
import { assertNoUnplannedYield } from '../route-yield.mjs'
import { inspectStoryActorDraws } from '../story-actor-draws.mjs'
import { readJinyuanStart } from '../suzhou-jinyuan-route.mjs'
import { inspectMarketDraws } from '../suzhou-market-draws.mjs'

const span = (start, end) => Array.from({ length: end - start + 1 }, (_, i) => start + i)
const errand = [
  ['grocery-list', 429, 'initial', span(6321, 6338), 4],
  ['reversed-weights', 429, 'legacy-002', span(6339, 6342), 1],
]
const food = [
  ['empty-bag', 427, 'initial', [6394, ...span(6417, 6419)], 1],
  ['food-stall', 426, 'initial', span(6379, 6393), 4],
  ['candied-fruit', 437, 'initial', span(7567, 7571), 1],
  ['give-cake', 427, 'initial', span(6394, 6402), 2],
  ['give-fruit', 427, 'legacy-002', span(6403, 6409), 2],
  ['give-egg', 427, 'legacy-003', span(6410, 6416), 2],
  ['still-hungry', 427, 'legacy-004', span(6417, 6419), 1],
]
const script = (fragment) => (fragment === '027-market' ? food : errand)
export const marketPageCounts = (fragment) => script(fragment).map((row) => row[4])

export async function marketTiles() {
  const [original, migrated] = await Promise.all([
    readFile(resolve(repoRoot, 'data/extracted/data/tileset/23.rle')),
    readFile(resolve(repoRoot, 'projects/pal/assets/migrated/tilesets/023.rle')),
  ])
  assert(original.equals(migrated), 'market tilesets differ')
  return parsePalSpriteChunk(gunzipSync(original))
}

function checkRuns(report, story, commands) {
  const game = report.engine === 'game'
  const plan = script(report.fragment)
  assert.deepEqual(
    report.phases.map((p) => [p.id, p.owner]),
    plan.map(([id, owner]) => [id, owner]),
  )
  const runs = []
  for (const [i, [id, owner, stage, ips]] of plan.entries()) {
    const { startedAt, endedAt } = report.phases[i]
    const actor = `e${owner}`
    const events = story.causes.filter(
      (c) =>
        c.scene === 's023' &&
        c.atMs >= startedAt &&
        c.atMs <= (owner === 426 ? report.shopClosedAt : endedAt),
    )
    const actual = events.filter((c) =>
      game
        ? c.actor === owner && c.channel === 'trigger' && c.phase === 'command'
        : c.author?.entity === actor && c.author.channel === 'trigger' && c.phase === 'run-started',
    )
    assert(actual.length, id)
    const run = actual[0].runId
    assert(actual.every((x) => x.runId === run) && !runs.includes(run), id)
    runs.push(run)
    if (game) {
      const path = actual.map((x) => x.ip).filter((ip, j, a) => ip !== a[j - 1])
      assert.deepEqual(path, ips, id)
    } else {
      const chain = story.causes.filter((c) => c.runId === run)
      const steps = chain.filter((c) => c.phase === 'command')
      assert.equal(steps[0]?.occurrence.path[0], stage, id)
      const leaves = chain
        .filter((c) => c.phase === 'leaf-completed')
        .map((c) => c.occurrence.command.command)
      const target = { scene: 's023', entity: actor }
      const opening = [
        ...(owner === 437 ? [] : [{ kind: 'takeEntity', target }]),
        { kind: 'faceEntityToParty', target },
        { kind: 'setEntityFrame', target, frame: 0 },
      ]
      assert.deepEqual(leaves.slice(0, opening.length), opening, id)
      if (owner === 426)
        assert.deepEqual(
          leaves.slice(-2),
          [{ kind: 'clearDialog' }, { kind: 'openShop', mode: 'buy', shop: 4 }],
          id,
        )
      const inventory = leaves.filter((c) => ['giveItem', 'loseItem', 'giveMoney'].includes(c.kind))
      let expected = []
      if (owner === 437)
        expected = [
          { kind: 'giveMoney', delta: commands[7569].operands[0] - 65536 },
          { kind: 'giveItem', itemId: String(commands[7570].itemId) },
        ]
      if (owner === 427 && ips[1] === ips[0] + 1 && commands[ips[0]].opcode === 32) {
        const [item, count] = commands[ips[0]].operands
        assert.equal(count, 1)
        expected = [{ kind: 'loseItem', itemId: String(item) }]
      }
      assert.deepEqual(inventory, expected, id)
    }
  }
  return runs
}

export function resources(payload) {
  const state = payload.gs ?? payload.world
  return {
    money: state.dwCash ?? state.money,
    inventory: Object.fromEntries(
      state.inventory.filter((x) => x.count > 0).map((x) => [String(x.itemId), x.count]),
    ),
  }
}

function checkReceipts(report, story, rows, opening, terminal, fresh) {
  const start = resources(opening)
  const end = resources(terminal)
  const buying = report.fragment === '027-market'
  const balances = story.events.filter((x) => x.kind === 'progress').map((e) => e.state.money)
  assert.deepEqual(
    balances.filter((x, i) => x !== balances[i - 1]),
    buying ? [2083, 2043, 1943, 1923] : [2083],
  )
  assert.equal(start.money, 2083)
  assert.deepEqual(end, { ...start, money: buying ? 1923 : 2083 })
  assert.deepEqual(
    [report.endKit.inventory, report.endKit.money, story.final.money, fresh.final.money],
    [end.inventory, end.money, end.money, end.money],
  )
  const cursors = buying
    ? [
        [426, 6391, 'after-checkpoint'],
        [427, 6417, 'legacy-004'],
        [437, 7567, 'initial'],
      ]
    : [[429, 6339, 'legacy-002']]
  for (const [n, ip, stage] of cursors) {
    const id = `e${n}`
    if (report.engine === 'game') {
      assert.equal(terminal.gs.allEventObjects[n].triggerResume?.ip, ip, id)
      assert.equal(fresh.final.actors[id].resume?.ip, ip, id)
    } else {
      const cursor = { behavior: 'default', at: { kind: 'stage', stage } }
      assert.deepEqual(terminal.world.script.behaviors.entities.s023[id].trigger.cursor, cursor, id)
      assert.deepEqual(fresh.final.actors[id].behavior.trigger.cursor, cursor, id)
    }
  }
  if (!buying) {
    assert.deepEqual(
      report.actorMeetings.map((x) => [x.id, x.position]),
      [
        [429, [89, 21]],
        [429, [89, 21]],
      ],
    )
    assert(!report.shop && !report.choices.length)
    return
  }
  const history = [
    ['start', 2083, 0, 0, 0],
    ['empty-bag', 2083, 0, 0, 0],
    ['egg', 2043, 0, 0, 1],
    ['cake', 1943, 1, 0, 1],
    ['candied-fruit', 1923, 1, 1, 1],
    ['give-cake', 1923, 0, 1, 1],
    ['give-fruit', 1923, 0, 0, 1],
    ['give-egg', 1923, 0, 0, 0],
    ['still-hungry', 1923, 0, 0, 0],
  ]
  assert.deepEqual(
    report.market.map((r) => [r.phase, r.money, ...r.food]),
    history,
  )
  for (const [i, r] of report.market.entries()) {
    const wanted = { ...start.inventory }
    for (const [j, id] of [76, 80, 78].entries()) if (r.food[j]) wanted[id] = r.food[j]
    assert.deepEqual(r.inventory, wanted, r.phase)
    if (i) assert(r.atMs > report.market[i - 1].atMs)
  }
  const { shop, purchases, choices } = report
  assert.deepEqual(
    purchases.map((p) => [p.phase, p.cursor, p.phase === 'confirm' && p.confirmYes]),
    [2, 4].flatMap((n) => [
      ['list', n - 1, false],
      ['list', n, false],
      ['confirm', n, false],
      ['confirm', n, true],
      ['list', n, false],
    ]),
  )
  for (const [i, p] of purchases.entries()) {
    assert.deepEqual(p.products, shop.products)
    assert.deepEqual(p.prices, shop.prices)
    assert(p.atMs > (purchases[i - 1] ?? shop).atMs && p.atMs < report.shopClosedAt)
  }
  const exitKey = story.inputs.find(
    (e) => e.type === 'keydown' && e.key === 'Escape' && e.atMs >= shop.atMs,
  )
  assert(exitKey && purchases.at(-1).atMs < exitKey.atMs && exitKey.atMs <= report.shopClosedAt)
  const open = rows.filter((r) => r.atMs >= shop.atMs && r.atMs < exitKey.atMs)
  assert(
    open.length && open.every((row) => row.lit && !row.slots.length),
    'dialogue or black frame over food stall',
  )
  const [choice] = choices
  assert.equal(choices.length, 1)
  assert.deepEqual(
    [choice.questionAck, choice.default.selectedYes, choice.yes.selectedYes],
    [false, false, true],
  )
  assert.equal(choice.default.id, choice.yes.id)
  assert(choice.default.atMs < choice.yes.atMs && choice.yes.atMs < report.market[4].atMs)
}

export async function inspectStreetBranch(
  record,
  story,
  fresh,
  opening,
  terminal,
  commands,
  findings,
) {
  const { report, engine, rendered } = record
  const { predecessor } = await readJinyuanStart(engine, report.predecessor.report)
  assert.equal(report.predecessor.sha256, predecessor.sha256)
  assert.equal(report.predecessor.reportSha256, predecessor.reportSha256)
  const { rows, scenes, keys } = await inspectBranchEvidence(
    record,
    story,
    fresh,
    [22, 23],
    findings,
  )
  const runs = checkRuns(report, story, commands)
  checkReceipts(report, story, rows, opening, terminal, fresh)
  const proof = inspectMarketDraws({ report, rendered, story, fresh, commands, scenes })
  return { ...proof, runs, shared: { ...proof.shared, keys } }
}

export async function inspectBranchEvidence(record, story, fresh, ids, findings) {
  const { report, engine, rendered } = record
  const { dependencies } = report
  assert.equal(dependencies.definition.entry, 'scripts/e2e/side-stories/play.mjs')
  assert.equal(dependencies.definition.traceConfig, `scripts/e2e/side-stories/${engine}.config.mts`)
  assert.deepEqual(report.hashes, dependencies.hashes)
  assertDependencyClosure(
    dependencies,
    await recordingDependencies(repoRoot, dependencies.definition),
  )
  for (const trace of [story, fresh]) {
    assertActorRecording(trace, engine)
    assertNoUnplannedYield(trace, engine)
  }
  const rows = displayRows(rendered, {
    startAtMs: report.storyStart,
    endAtMs: rendered.frames.at(-1).atMs,
  })
  const issue = (name, row, detail = {}) =>
    findings.push({ engine, issue: name, frame: row?.id, ...detail })
  inspectStoryActorDraws(rows, story, engine, issue)
  for (const inspect of [inspectStoryWalkCycle, inspectOrdinaryPlayerStride]) {
    for (const f of inspect(report, story, rendered).findings) findings.push({ engine, ...f })
  }
  const scenes = {}
  for (const id of ids) {
    const path = `data/extracted/data/scene/${id}.json`
    assert(report.hashes[path])
    scenes[`s0${id}`] = JSON.parse(await readFile(resolve(repoRoot, path)))
  }
  const maps = Object.fromEntries(
    Object.entries(scenes).map(([id, scene]) => [
      id,
      `map-${String(scene.mapNum).padStart(3, '0')}`,
    ]),
  )
  await inspectDraws(rows, story, new Map(), issue, maps)
  const keys = story.inputs
    .filter((e) => e.atMs >= report.storyStart && e.atMs <= report.storyEnd && e.type === 'keydown')
    .map((e) => e.key)
  assert.deepEqual(
    keys,
    report.actions
      .filter((a) => a.scope === 'story' && a.context !== 'terminal-restore' && a.kind !== 'up')
      .map((a) => a.key),
  )
  return { rows, scenes, keys }
}
