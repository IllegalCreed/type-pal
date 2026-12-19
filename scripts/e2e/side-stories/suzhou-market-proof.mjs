import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { parsePalSpriteChunk } from '../../../packages/shared/src/rle.ts'
import { repoRoot } from '../browser-journey.mjs'
import { readJinyuanStart } from '../suzhou-jinyuan-route.mjs'
import { inspectMarketDraws } from '../suzhou-market-draws.mjs'
import { sideStories } from './routes.mjs'
import { checkPromptInputs, checkShopInputs } from './suzhou-branch-inputs.mjs'
import { inspectBranchEvidence, resources } from './suzhou-branch-proof.mjs'
import { streetTilesets } from './suzhou-sources.mjs'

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
  const [original, migrated] = await Promise.all(
    streetTilesets.map((path) => readFile(resolve(repoRoot, path))),
  )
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

function checkReceipts({ report, story, rows, opening, terminal, fresh, presses }) {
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
  checkFoodInventory(report.market, start.inventory)
  checkFoodStall(report, rows, presses.get('food-stall'))
  checkFruitVendor(report, presses.get('candied-fruit'))
}

function checkFoodInventory(market, inventory) {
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
    market.map((r) => [r.phase, r.money, ...r.food]),
    history,
  )
  for (const [i, r] of market.entries()) {
    const wanted = { ...inventory }
    for (const [j, id] of [76, 80, 78].entries()) if (r.food[j]) wanted[id] = r.food[j]
    assert.deepEqual(r.inventory, wanted, r.phase)
    if (i) assert(r.atMs > market[i - 1].atMs)
  }
}

function checkFoodStall(report, rows, inputs) {
  const { shop, purchases } = report
  assert.deepEqual([shop?.mode, shop?.cursor, shop?.phase], ['buy', 0, 'list'], 'food shop opening')
  // Interact and advance four dialogue pages before buying the egg and cake.
  assert.deepEqual(
    inputs.map((e) => e.key),
    [
      ...Array(5).fill('Enter'),
      ...[2, 4].flatMap(() => ['ArrowDown', 'ArrowDown', 'Enter', 'ArrowRight', 'Enter']),
      'Escape',
    ],
    'food shop purchases',
  )
  checkShopInputs({ draws: [shop, ...purchases], closedAt: report.shopClosedAt }, inputs)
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
    assert.equal(p.mode, 'buy', 'food purchase mode')
    assert.deepEqual(p.products, shop.products)
    assert.deepEqual(p.prices, shop.prices)
    assert(p.atMs > (purchases[i - 1] ?? shop).atMs && p.atMs < report.shopClosedAt)
  }
  const exitKey = inputs.at(-1)
  const open = rows.filter((r) => r.atMs >= shop.atMs && r.atMs < exitKey.atMs)
  assert(
    open.length && open.every((row) => row.lit && !row.slots.length),
    'dialogue or black frame over food stall',
  )
}

function checkFruitVendor(report, prompt) {
  const { choices } = report
  const [choice] = choices
  assert.equal(choices.length, 1)
  assert.deepEqual(
    [choice.questionAck, choice.default.selectedYes, choice.yes.selectedYes],
    [false, false, true],
  )
  assert.equal(choice.scene, 's023', 'choice scene')
  assert.equal(prompt.length, 3, 'extra choice acknowledgement')
  checkPromptInputs({
    engine: report.engine,
    ip: 7568,
    index: 0,
    initial: choice.default,
    selected: choice.yes,
    inputs: prompt,
  })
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
  const { rows, scenes, keys, presses } = await inspectBranchEvidence(
    record,
    story,
    fresh,
    sideStories[report.fragment],
    findings,
  )
  const runs = checkRuns(report, story, commands)
  checkReceipts({ report, story, rows, opening, terminal, fresh, presses })
  const proof = inspectMarketDraws({ report, rendered, story, fresh, commands, scenes })
  return { ...proof, runs, shared: { ...proof.shared, keys } }
}
