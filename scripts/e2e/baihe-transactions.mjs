import assert from 'node:assert/strict'
import { assertPromptFrames } from './side-stories/city-prompt.mjs'
import { checkPromptInputs, checkShopInputs } from './side-stories/suzhou-branch-inputs.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'

function orders(products, turn, items, draws, game, depleted) {
  const sell = turn.mode === 'sell',
    target = products.indexOf(turn.select)
  const observed = [['list', 0]],
    keys = []
  const remaining = depleted ? products.filter((id) => id !== turn.select) : products
  if (turn.select) {
    assert(target >= 0)
    if (sell) assert(items.get(turn.select).flags.sellable)
    const stride = sell ? 3 : 1
    let cursor = 0
    const stops = [target]
    if (turn.noQuote) {
      const disabled = products.indexOf(turn.noQuote)
      assert(sell && disabled >= 0 && disabled < target && !items.get(turn.noQuote).flags.sellable)
      stops.unshift(disabled)
    }
    for (const stop of stops) {
      while (cursor < stop) {
        const down = cursor + stride <= stop
        cursor += down ? stride : 1
        keys.push(down ? 'ArrowDown' : 'ArrowRight')
        observed.push(['list', cursor])
      }
      if (stop === target) break
      keys.push('Enter')
      observed.push(['list', cursor])
    }
    keys.push('Enter', 'Enter', 'Enter', 'ArrowRight', 'Enter')
    observed.push(
      ['confirm', target, false],
      ['list', target],
      ['confirm', target, false],
      ['confirm', target, true],
      ['list', Math.max(0, Math.min(target, remaining.length - 1))],
    )
  }
  assert.equal(draws.length, observed.length)
  let top = 0
  for (const [i, d] of draws.entries()) {
    const grid = i === draws.length - 1 ? remaining : products
    assert.deepEqual([d.mode, d.products], [turn.mode, grid])
    assert.deepEqual(
      d.phase === 'list' ? [d.phase, d.cursor] : [d.phase, d.cursor, d.confirmYes],
      observed[i],
    )
    if (!game && !sell) top = Math.min(d.cursor, Math.max(top, d.cursor - 7))
    const prices = (
      sell ? grid.slice(d.cursor, d.cursor + 1) : game ? grid : grid.slice(top, top + 8)
    ).flatMap((id) => {
      const item = items.get(id)
      if (sell && !item.flags.sellable) return []
      return [[id, sell ? Math.floor(item.price / 2) : item.price]]
    })
    assert.deepEqual(d.prices, prices, `${turn.id} native visible prices`)
  }
  return [...keys, 'Escape']
}

const inventory = (state) =>
  Object.fromEntries(state.inventory.filter((x) => x.count > 0).map((x) => [x.itemId, x.count]))
export function inspectShop(entry, turn, edges, source, kit, allIds, game) {
  const { id, at, owner, pages, mode, select } = turn
  const { draws, closedAt, openedAfter } = entry
  const products = mode === 'sell' ? allIds : source.stock
  const depleted = mode === 'sell' && select && kit.inventory[select] === 1
  const keys = orders(products, turn, source.items, draws, game, depleted)
  const inputs = edges.map(([a, e]) => {
    assert.equal(a.phase, id)
    return e
  })
  assert.deepEqual([entry.id, entry.owner, entry.scene, entry.before], [id, owner, at.scene, kit])
  assert.deepEqual(
    inputs.map((i) => i.key),
    [...Array(pages + 1).fill(game ? 'Space' : 'Enter'), ...keys],
  )
  assert(openedAfter <= inputs[0].atMs && inputs.at(-1).atMs <= closedAt)
  assert.deepEqual(edges[0][0].reason, `ask e${owner}`)
  // Space confirms field dialogue in Game, Enter in Reforge.
  if (game) {
    const menu = inputs.slice(pages)
    for (const [i, d] of draws.entries())
      assert(menu[i].atMs < d.atMs && d.atMs <= menu[i + 1].atMs)
  } else checkShopInputs(entry, inputs)
  if (select) {
    assert.deepEqual(entry.cancelled, kit)
    const delta = mode === 'sell' ? -1 : 1
    const item = source.items.get(select)
    if (depleted) {
      allIds.splice(allIds.indexOf(select), 1)
      delete kit.inventory[select]
    } else {
      if (!allIds.includes(select)) allIds.push(select)
      kit.inventory[select] = (kit.inventory[select] ?? 0) + delta
    }
    kit.money += delta < 0 ? Math.floor(item.price / 2) : -item.price
  } else assert.equal(entry.cancelled, undefined)
  assert.deepEqual(entry.after, kit)
  return { id, mode, select, draws: draws.length, cancelled: Boolean(select), money: kit.money }
}

function calls(ctx, source) {
  const { r, story, fresh } = ctx,
    { spec } = source,
    game = r.engine === 'game'
  const entrance = spec.shop === 9 ? [{ owner: 829, first: 9675, last: 9678 }] : []
  const turns = [...entrance, ...spec.visits, ...(spec.questions ?? [])]
  const runs = interactiveRuns(story, game)
  assert.deepEqual(interactiveRuns(fresh, game), [])
  assert.equal(runs.length, turns.length)
  assert.equal(new Set(runs.map((c) => c.runId)).size, runs.length)
  return runs.map((c, i) => {
    const t = turns[i],
      run = c.runId,
      owner = t.owner,
      chain = story.causes.filter((x) => x.runId === run)
    if (game) {
      const expected = t.first
        ? Array.from({ length: t.last - t.first + 1 }, (_, i) => t.first + i)
        : [
            11017,
            11018,
            11019,
            ...(t.no ? [] : [11020]),
            ...(t.id === 'pay' ? [11021, 11022] : [11012, 11013, 11014, 11015, 11016]),
          ]
      const actual = chain
        .filter((x) => x.phase === 'command')
        .map((x) => {
          assert.equal(x.actor, owner)
          return x.ip
        })
        .filter((v, j, a) => v !== a[j - 1])
      assert.deepEqual(actual, expected)
      return { owner, run, actual }
    }
    const stage =
      t === spec.visits[1] ? 'after-checkpoint' : owner === 897 ? 'phase-004' : 'initial'
    assert.deepEqual(
      [c.author.entity, c.author.behavior, c.stage],
      [`e${owner}`, owner === 897 ? 'legacy-001' : 'default', stage],
    )
    const done = chain
      .filter((x) => x.phase === 'leaf-completed')
      .map((x) => x.occurrence.command.command)
    const shops = done.filter((x) => x.kind === 'openShop')
    assert.deepEqual(
      shops,
      t.mode ? [{ kind: 'openShop', shop: t.mode === 'sell' ? 0 : spec.shop, mode: t.mode }] : [],
    )
    const spending = done.filter((x) => ['giveMoney', 'giveItem', 'loseItem'].includes(x.kind))
    assert.deepEqual(
      spending,
      t.id === 'pay'
        ? [
            { kind: 'giveMoney', delta: -100 },
            { kind: 'giveItem', itemId: '75' },
          ]
        : [],
    )
    if (!t.first) {
      const direct = done.filter((x) =>
        ['takeEntity', 'faceEntityToParty', 'setEntityFrame', 'releaseEntity'].includes(x.kind),
      )
      assert.deepEqual(
        direct.map((x) => [x.kind, x.target.scene, x.target.entity]),
        ['takeEntity', 'faceEntityToParty', 'setEntityFrame', 'releaseEntity'].map((k) => [
          k,
          's050',
          `e${owner}`,
        ]),
      )
      assert.equal(direct[2].frame, 0)
    }
    return { owner, run, stage }
  })
}
function transaction(ctx, source) {
  const { r, steps, save } = ctx,
    { spec } = source,
    game = r.engine === 'game',
    engine = r.engine
  const old = JSON.parse(ctx.original),
    open = game ? old.gs : old.world,
    end = game ? save.gs : save.world
  const kit = structuredClone(r.shops[0].before)
  assert.deepEqual(
    [kit.inventory, kit.money, kit.party],
    [inventory(open), game ? open.dwCash : open.money, ['li-xiaoyao', 'lin-yueru']],
  )
  const allIds = open.inventory.map((x) => String(x.itemId))
  const edges = [...steps.delivered]
  if (game) assert.equal(edges.pop()[0].key, 'F5')
  const inPeriod = (start, end) => edges.filter(([, e]) => e.atMs >= start && e.atMs <= end)
  assert.equal(r.shops.length, spec.visits.length)
  const stepsSeen = []
  let last = r.markers.start.atMs
  const take = (a, b) => {
    assert(last <= a && a < b)
    last = b
    const batch = inPeriod(a, b)
    stepsSeen.push(...batch)
    return batch
  }
  const shops = r.shops.map((v, i) =>
    inspectShop(v, spec.visits[i], take(v.openedAfter, v.closedAt), source, kit, allIds, game),
  )
  const choices = []
  assert.equal((r.choices ?? []).length, (spec.questions ?? []).length)
  for (const [index, t] of (spec.questions ?? []).entries()) {
    const p = r.choices[index]
    const inputs = take(p.startedAt, p.endedAt).map(([, e]) => e)
    const paid = t.id === 'pay'
    assert.deepEqual([p.id, p.before, p.selected.selectedYes], [t.id, kit, !t.no])
    assert.deepEqual(
      inputs.map((x) => x.key),
      [
        'Enter',
        ...(t.no ? [] : ['ArrowRight']),
        'Enter',
        ...(paid ? [] : [game ? 'Space' : 'Enter']),
      ],
    )
    const submit = checkPromptInputs({
      engine,
      ip: 11019,
      index,
      initial: p.default,
      selected: p.selected,
      inputs,
    })
    assert(p.selected.atMs <= p.atMs && p.atMs <= submit.atMs)
    assertPromptFrames({ engine, rendered: ctx.rendered }, p, p, [source.question])
    if (paid) {
      assert(kit.money >= 100)
      kit.money -= 100
      kit.inventory['75'] = (kit.inventory['75'] ?? 0) + 1
    } else if (!t.no) assert(kit.money < 100)
    assert.deepEqual(p.after, kit)
    choices.push({ id: p.id, money: kit.money, quantity: kit.inventory['75'] ?? 0 })
  }
  assert.deepEqual(stepsSeen, edges)
  assert.deepEqual([inventory(end), game ? end.dwCash : end.money], [kit.inventory, kit.money])
  return { shops, choices, kit }
}
export function inspectTransactions(ctx, source) {
  const runs = calls(ctx, source)
  return { runs, ...transaction(ctx, source) }
}
