import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from '../browser-journey.mjs'
import { arenaSource, inspectArenaRecording } from '../suzhou-arena-compare.mjs'
import { readArenaStart } from '../suzhou-arena-route.mjs'
import { inspectCityDraws } from '../suzhou-city-draws.mjs'
import { readJinyuanStart } from '../suzhou-jinyuan-route.mjs'
import { verifySwordStart } from '../suzhou-rescue-compare.mjs'
import { cityCommands, cityPages } from './city-dialogue.mjs'
import { assertPromptFrames } from './city-prompt.mjs'
import { inspectCityRedraws } from './city-redraws.mjs'
import { sideStories } from './routes.mjs'
import { checkPromptInputs, checkShopInputs } from './suzhou-branch-inputs.mjs'
import { inspectBranchEvidence, resources } from './suzhou-branch-proof.mjs'
import { cityShops } from './suzhou-sources.mjs'

const parse = (file) => readFile(resolve(repoRoot, file), 'utf8').then(JSON.parse)
const moneyByOwner = new Map([
  [433, 400],
  [536, 50],
  [540, 100],
])
const stock = new Map([
  [433, 7],
  [539, 5],
  [542, 6],
])
const picked = new Map([
  [398, 173],
  [474, 64],
  [475, 94],
  [476, 252],
  [477, 91],
  [515, 114],
])
const isShop = ({ owner, variant }) =>
  owner === 535 || (stock.has(owner) && (owner !== 433 || variant !== 'call'))
const hasPrompt = ({ owner, variant }) =>
  owner === 536 || (owner === 540 && ['call', 'refuse', 'short'].includes(variant))
const shortName = (id) => `e${id}`
const timed = (turn) => picked.has(turn.owner)
const same = (left, right, id) => assert.deepEqual(left, right, id)

// Every turn binds to one native runner. Compare the actual executed path,
// including jump targets and repeats, independently of what remained on screen.
function inspectRunner(turn, phase, story, game, groups, seen) {
  const { id, scene, owner } = turn
  const events = story.causes.filter(
    (c) =>
      c.scene === scene &&
      c.atMs >= phase.startedAt &&
      c.atMs <= phase.endedAt &&
      (game
        ? c.actor === owner && c.channel === 'trigger' && c.phase === 'command'
        : c.author?.entity === shortName(owner) &&
          c.author.channel === 'trigger' &&
          c.phase === 'run-started'),
  )
  const run = events[0]?.runId
  assert(events.length && run != null && !seen.has(run) && events.every((c) => c.runId === run), id)
  seen.add(run)
  const expected = cityCommands(turn)
  if (game) {
    const actual = events.map((c) => c.ip).filter((ip, i, a) => ip !== a[i - 1])
    same(actual, expected, id)
    return { id, run, actual }
  }
  const chain = story.causes.filter((c) => c.runId === run)
  const leaves = chain
    .filter((c) => c.phase === 'leaf-completed')
    .map((c) => c.occurrence.command.command)
  const pages = leaves
    .filter((c) => c.kind === 'dialog')
    .flatMap((c) => c.cue.rows.map((row) => row.text))
  const rows = groups.flatMap((g) => g.rows.map((row) => row.id))
  same(pages, rows, id)
  same(
    leaves.filter((c) => c.kind === 'openShop').map((c) => [c.mode, c.shop]),
    isShop(turn) ? [[owner === 535 ? 'sell' : 'buy', stock.get(owner) ?? 0]] : [],
    id,
  )
  const changes = leaves.filter((c) => ['giveItem', 'loseItem', 'giveMoney'].includes(c.kind))
  const effects = []
  if (turn.variant === 'call') {
    if (moneyByOwner.has(owner))
      effects.push({ kind: 'giveMoney', delta: -moneyByOwner.get(owner) })
    const item = owner === 433 ? 199 : picked.get(owner)
    if (item) effects.push({ kind: 'giveItem', itemId: String(item) })
  }
  same(changes, effects, id)
  const stage = chain.find((c) => c.phase === 'command')?.occurrence.path[0]
  assert(stage, id)
  return { id, run, stage, pages, effects }
}

function choice({ turn, phase, record, index, pages, inputs }) {
  const answer = record.report.choices[index]
  const { id, owner, variant } = turn
  const { engine } = record
  const yes = variant !== 'refuse'
  assert(answer?.selected && answer.default, `missing prompt for ${id}`)
  same([answer.id, answer.selected.selectedYes], [id, yes], id)
  const submit = checkPromptInputs({
    engine,
    ip: owner === 536 ? 7484 : 7452,
    index,
    initial: answer.default,
    selected: answer.selected,
    inputs,
  })
  assert(
    answer.default.atMs >= phase.startedAt &&
      answer.selected.atMs <= answer.atMs &&
      answer.atMs <= submit.atMs &&
      submit.atMs < phase.endedAt,
    `prompt time for ${id}`,
  )
  if (yes) assert(answer.selected.atMs > answer.default.atMs, id)
  assertPromptFrames(record, phase, answer, pages)
  return yes
}

function buyStock(owner, stores, shops, game) {
  const id = stock.get(owner)
  const source = stores.find((s) => s.id === id).items.map(String)
  const authored = shops.find((s) => s.id === id).items
  // 4b20b3fce removes only the duplicate ninth Silver Needle from PAL shop 7.
  if (id === 7) {
    same([source.length, source[4], source[8]], [9, '255', '255'], 'source shop 7')
    same(authored, source.slice(0, 8), 'authored shop 7')
  } else same(authored, source, `shop ${id}`)
  return game ? source : authored
}

function shop(turn, phase, entry, products, items, game) {
  const { owner, id } = turn
  const { draws, closedAt } = entry
  const sell = owner === 535
  same(entry.id, id, id)
  assert(closedAt <= phase.endedAt && closedAt > draws.at(-1)?.atMs, id)
  const expected = [['list', 0]]
  const keys = []
  const quantity = turn.variant === 'sell' ? 1 : owner === 542 && turn.variant === 'call' ? 2 : 0
  if (quantity) {
    const index = products.indexOf('173')
    assert(index >= 0, id)
    let cursor = 0
    const stride = sell ? 3 : 1
    while (cursor < index) {
      const step = cursor + stride <= index
      cursor += step ? stride : 1
      keys.push(step ? 'ArrowDown' : 'ArrowRight')
      expected.push(['list', cursor])
    }
    for (let i = 0; i < quantity; i++) {
      keys.push('Enter', 'ArrowRight', 'Enter')
      expected.push(['confirm', index, false], ['confirm', index, true], ['list', index])
    }
  }
  same(draws.length, expected.length, id)
  let top = 0
  for (const [i, d] of draws.entries()) {
    assert(d.atMs > (draws[i - 1]?.atMs ?? phase.startedAt), id)
    same([d.mode, d.products], [sell ? 'sell' : 'buy', products], id)
    // Game paints every row. Reforge scrolls an eight-row viewport. Verify
    // the complete stock above and exactly the prices painted at this step.
    if (!sell && !game) top = Math.min(d.cursor, Math.max(top, d.cursor - 7))
    const prices = sell
      ? [d.cursor]
      : products.map((_, k) => k).slice(top, game ? products.length : top + 8)
    const shown = prices.flatMap((k) => {
      const it = items.get(products[k])
      if (sell && !it.flags.sellable) return []
      return [[products[k], sell ? Math.floor(it.price / 2) : it.price]]
    })
    same(d.prices, shown, id)
    same(
      d.phase === 'list' ? [d.phase, d.cursor] : [d.phase, d.cursor, d.confirmYes],
      expected[i],
      id,
    )
  }
  return { id, mode: sell ? 'sell' : 'buy', products, quantity, keys: [...keys, 'Escape'], game }
}

function notice(turn, phase, record, pages, story) {
  const { rendered } = record
  const text = pages[0].rows[0].text
  // Original scroll centre is x=160 with an 8 px inset and half-cell alignment.
  const units = Array.from(text).reduce((n, ch) => n + (ch.charCodeAt(0) < 128 ? 1 : 2), 0)
  const x = 160 - units * 4 + 8 + 4 * (units % 2)
  const frames = rendered.frames.filter(
    (f) => f.atMs >= phase.startedAt && f.atMs <= phase.endedAt && f.painted,
  )
  const visible = frames.filter((f) =>
    rendered.dialogues[f.dialogue]?.some(
      (slot) => slot.slot === 'narration' && slot.lines.join('') === text,
    ),
  )
  assert(visible.length, turn.id)
  for (const frame of visible) same(rendered.ink[frame.ink], [['text', text, x, 50]], turn.id)
  const first = visible[0],
    last = visible.at(-1)
  assert.equal(visible.length, frames.indexOf(last) - frames.indexOf(first) + 1, turn.id)
  const next = frames[frames.indexOf(last) + 1]
  assert(next, `${turn.id} never cleared`)
  const ms = next.atMs - first.atMs
  const keys = story.inputs.filter(
    (e) => e.type === 'keydown' && e.atMs >= first.atMs && e.atMs < next.atMs,
  )
  if (turn.variant === 'again') {
    same(
      keys.map((e) => e.key),
      ['Enter'],
      turn.id,
    )
    assert(ms < 1400 && keys[0].atMs >= first.atMs && next.atMs - keys[0].atMs <= 150, turn.id)
  } else {
    same(keys, [], turn.id)
    assert(ms >= 1300 && ms <= 1550, `${turn.id} notice duration ${ms}`)
  }
  return { id: turn.id, text, x, ms, start: first.id, cleared: next.id }
}

function dialogueInputs({ turn, phase, record, story, pages, inputs, index }) {
  const keys = turn.auto ? [] : ['Enter']
  if (timed(turn)) {
    if (turn.variant === 'again') keys.push('Enter')
    return { keys, notice: notice(turn, phase, record, pages, story) }
  }
  let answer
  for (const [i] of pages.entries()) {
    if (hasPrompt(turn) && i === (turn.owner === 540 ? 1 : 0)) {
      // The last Enter opened the question. Its next key either changes
      // the selection or submits No, without a separate acknowledgement.
      const yes = choice({
        turn,
        phase,
        record,
        index,
        pages: pages.slice(0, i + 1),
        inputs: inputs.slice(keys.length - 1),
      })
      if (yes) keys.push('ArrowRight')
      answer = [turn.id, yes]
    }
    keys.push('Enter')
  }
  return { keys, answer }
}

export async function inspectCityVisits({
  record,
  story,
  fresh,
  opening,
  terminal,
  commands,
  presses,
}) {
  const { report, engine } = record
  const game = engine === 'game'
  const spec = sideStories[report.fragment]
  const turns = spec.itinerary.filter((a) => a.owner)
  const { visits, shops } = report.city
  const expectedTurns = turns.map((t) => [t.id, t.owner, t.variant])
  same(
    visits.map((t) => [t.id, t.owner, t.variant]),
    expectedTurns,
    'visits',
  )
  same(
    report.phases.map((t) => [t.id, t.owner, t.scene, t.auto]),
    turns.map((t) => [t.id, t.owner, t.scene, t.auto]),
    'phases',
  )
  const [stores, catalog, authored] = await Promise.all([
    parse('data/extracted/data/stores.json'),
    parse('data/extracted/data/items.json'),
    parse(cityShops),
  ])
  const items = new Map(catalog.map((it) => [String(it.id), it]))
  const state = resources(opening)
  const itemOrder = (opening.gs ?? opening.world).inventory.map((o) => String(o.itemId))
  const balances = [state.money]
  const changes = [],
    choices = [],
    menus = [],
    notices = [],
    runs = []
  const seen = new Set()
  same(
    [report.city.opening.money, report.city.opening.inventory],
    [state.money, state.inventory],
    'initial inventory',
  )
  const give = (id, delta) => {
    const key = String(id)
    if (!itemOrder.includes(key)) itemOrder.push(key)
    state.inventory[key] = (state.inventory[key] ?? 0) + delta
    changes.push([key, delta])
  }
  const pay = (amount) => {
    state.money -= amount
    balances.push(state.money)
  }
  for (const [i, turn] of turns.entries()) {
    const phase = report.phases[i],
      visit = visits[i]
    const { owner, variant, id } = turn
    assert(
      phase.startedAt >= (visits[i - 1]?.atMs ?? report.storyStart) &&
        phase.startedAt <= phase.endedAt &&
        visit.atMs >= phase.endedAt,
      id,
    )
    const pages = cityPages(commands, turn)
    runs.push(inspectRunner(turn, phase, story, game, pages, seen))
    const inputs = presses.get(id)
    const interaction = dialogueInputs({
      turn,
      phase,
      record,
      story,
      pages,
      inputs,
      index: choices.length,
    })
    if (interaction.notice) notices.push(interaction.notice)
    if (interaction.answer) choices.push(interaction.answer)
    const keys = interaction.keys
    if (isShop(turn)) {
      const products = owner === 535 ? [...itemOrder] : buyStock(owner, stores, authored, game)
      const entry = shops[menus.length]
      assert(entry, `missing shop for ${id}`)
      const receipt = shop(turn, phase, entry, products, items, game)
      checkShopInputs(entry, inputs)
      menus.push(receipt)
      keys.push(...receipt.keys)
      for (let j = 0; j < receipt.quantity; j++) {
        const buying = receipt.mode === 'buy'
        pay(buying ? 1000 : -500)
        give(173, buying ? 1 : -1)
      }
    }
    same(
      inputs.map((e) => e.key),
      keys,
      id,
    )
    if (variant === 'call') {
      if (moneyByOwner.has(owner)) pay(moneyByOwner.get(owner))
      if (owner === 433) give(199, 1)
      if (picked.has(owner)) give(picked.get(owner), 1)
    }
    same([visit.kit.money, visit.kit.inventory], [state.money, state.inventory], id)
  }
  same(
    [menus.length, choices.length],
    [shops.length, report.choices.length],
    'extra choices or shops',
  )
  const observed = story.events.filter((e) => e.kind === 'progress').map((e) => e.state.money)
  same(
    observed.filter((n, i, a) => n !== a[i - 1]),
    balances,
    'native cash history',
  )
  same(resources(terminal), state, 'terminal inventory')
  same(
    [story.final.money, fresh.final.money, report.endKit.money, report.endKit.inventory],
    [state.money, state.money, state.money, state.inventory],
    'terminal readback',
  )
  const redraws = inspectCityRedraws(record, story, commands)
  return {
    runs,
    menus,
    notices,
    redraws,
    shared: {
      redraws: redraws.map(({ id, ip }) => [id, ip]),
      changes,
      balances,
      choices,
      transactions: menus.map((m) => [m.id, m.mode, m.quantity]),
    },
  }
}

export async function inspectCityBranch(
  record,
  story,
  fresh,
  opening,
  terminal,
  commands,
  findings,
) {
  const { report, engine, rendered } = record
  const spec = sideStories[report.fragment]
  let rescue
  let morning
  if (spec.preceding === '026-revival') {
    const proof = await verifySwordStart(report.predecessor.report, engine)
    same(proof.side.originals[0].sha256, report.predecessor.reportSha256, 'sword precursor')
    rescue = proof.shared
  } else if (spec.preceding === '028') {
    const origin = await inspectArenaRecording(
      report.predecessor.report,
      engine,
      await arenaSource(),
      findings,
    )
    same(origin.side.originals[0].sha256, report.predecessor.reportSha256, 'morning origin')
    assert(origin.side.state.greetingPending, 'arena greeting already consumed')
    morning = origin.shared
  } else if (spec.preceding === '026' || spec.preceding === '027') {
    const readStart = spec.preceding === '026' ? readJinyuanStart : readArenaStart
    const { predecessor } = await readStart(engine, report.predecessor.report)
    same(
      [report.predecessor.sha256, report.predecessor.reportSha256],
      [predecessor.sha256, predecessor.reportSha256],
      'gate',
    )
  }
  const { scenes, presses } = await inspectBranchEvidence(record, story, fresh, spec, findings)
  const receipt = await inspectCityVisits({
    record,
    story,
    fresh,
    opening,
    terminal,
    commands,
    presses,
  })
  const actors = inspectCityDraws({ report, rendered, story, fresh, commands, scenes })
  return {
    ...receipt,
    ...actors,
    shared: {
      ...receipt.shared,
      ...actors.shared,
      ...(rescue ? { rescue } : {}),
      ...(morning ? { morning } : {}),
    },
  }
}
