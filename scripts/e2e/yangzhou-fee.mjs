import assert from 'node:assert/strict'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { askKey } from './yangzhou-visits.mjs'

// L0x0A keeps its prompt under the choice box. A separate confirmation of
// the question would select No. Advance only the response after the decision.
export async function decision(ctx, question, opened) {
  const { page, engine, report, advance, press, until, control, capture } = ctx
  const { id, at, owner, automatic, yes, pages, delta } = question
  const read = () => page.evaluate(() => window.__sideStoryUi.readChoice())
  const now = () => page.evaluate(() => performance.now())
  const kit = () => readTravelKit(page, engine)
  const show = async (t) => {
    if (capture) await page.waitForFunction((v) => performance.now() >= v + 460, t)
  }
  await advance(id, 0, at.scene)
  if (!automatic) await control(at)
  const witness = {
    id,
    owner,
    startedAt: opened?.startedAt ?? (await now()),
    before: opened?.before ?? (await kit()),
  }
  report.choices ??= []
  report.choices.push(witness)
  if (!automatic) await press(askKey(engine), `ask e${owner}`)
  const first = await until(
    read,
    (v) => v.id === report.choices.length && v.selectedYes === false,
    `default No on ${id}`,
    7000,
  )
  assert.equal(engine === 'game' ? first.owner === question.ip : first.owner != null, true)
  witness.default = first
  await show(first.atMs)
  witness.selected = first
  if (yes) {
    await press('ArrowRight', 'select Yes')
    witness.selected = await until(
      read,
      (v) => v.id === first.id && v.owner === first.owner && v.selectedYes && v.atMs > first.atMs,
      `choose Yes on ${id}`,
      4000,
    )
    await show(witness.selected.atMs)
  }
  witness.atMs = await now()
  await press('Enter', `answer ${id}`)
  await advance(id, pages)
  await control(at)
  witness.endedAt = await now()
  witness.after = await kit()
  assert.deepEqual(witness.after, { ...witness.before, money: witness.before.money + delta })
  await page.evaluate(() => window.__sideStoryUi.finishChoice())
}

export async function guardsMoved({ page, engine }) {
  await page.waitForFunction(
    (game) =>
      [
        [1583, 15],
        [1584, 18],
      ].every(([id, row]) => {
        const final = id === 1583 ? 'down' : 'up'
        if (game) {
          const n = window.__tpgs.npcs.find((n) => n.id === id)
          return n?.x === (103 - row) * 16 && n.y === (103 + row) * 8 && n.facing === final
        }
        const guard = window.__rfScene.entities.find((n) => n.id === `e${id}`)
        const p = guard?.pos
        return p?.col === 103 && p.row === row && (guard.facing ?? 'down') === final
      }),
    engine === 'game',
    { timeout: 5000 },
  )
}

export async function verifyCell({ page, engine }, thief, after) {
  const seen = await page.evaluate(
    (game) =>
      [1680, 1681, 1682].map((id) => {
        if (game) {
          const actor = window.__tpgs.npcs.find((n) => n.id === id)
          return [id, actor.sState > 0, actor.triggerMode]
        }
        const actor = window.__rfScene.entities.find((n) => n.id === `e${id}`)
        const activation = actor.pages?.[0]?.trigger
        return [
          id,
          !actor.hidden,
          !activation ? 0 : activation.range + (activation.on === 'touch' ? 4 : 0),
        ]
      }),
    engine === 'game',
  )
  assert.equal(seen[0][1], !thief)
  assert.equal(seen[1][1], thief)
  assert.equal(seen[thief ? 1 : 0][2], after && !thief ? 0 : 2)
  assert.deepEqual(seen[2], [1682, true, 2])
  return seen
}
