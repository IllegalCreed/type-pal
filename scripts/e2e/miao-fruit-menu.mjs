import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { verifyItemGrid } from './suzhou-item-grid.mjs'
import { compact } from './suzhou-world-draws.mjs'

const item = '291'
const file = 'data/extracted/data/items.json'

// The item itself isn't consuming. Only a successful one-cell search
// chooses the recipient, removes one banana and runs its selected trigger.
export function fruitMenu(ctx, src, runs) {
  const { r, steps, story } = ctx
  const { spec, commands } = src
  const { first, actor } = spec
  const bytes = readFileSync(resolve(repoRoot, file))
  assert(r.dependencies.definition.declared.includes(file))
  assert.equal(r.hashes[file], sha256(bytes))
  const original = JSON.parse(bytes)
  const raw = original.find((e) => e.id === 291)
  assert.deepEqual(
    [raw.scriptOnUse, raw.flags.usable, raw.flags.applyToAll, raw.flags.consuming],
    [39757, true, true, false],
  )
  for (const [ip, code, ...args] of [
    [39757, 129, 3301, 1, 39761],
    [39758, 37, 3301, 26017, 0],
    [39759, 32, 291, 0, 0],
    [39761, 129, 3302, 1, 38780],
    [39762, 37, 3302, 26062, 0],
    [39763, 32, 291, 0, 0],
  ])
    assert.deepEqual([commands[ip].opcode, ...commands[ip].operands], [code, ...args])
  const reason = actor ? `offer banana to ${actor}` : 'use banana away from both monkeys'
  const menu = [...steps.delivered].filter(
    ([a]) => a.reason === reason || a.reason === 'navigate to 291 in the native use panel',
  )
  const result = verifyItemGrid(
    ctx,
    src,
    original,
    JSON.parse(ctx.original),
    { ...r.offering, closed: r.offering.after },
    menu,
    item,
    reason,
  )
  const game = r.engine === 'game'
  const target = { scene: 's192', entity: actor }
  const delivery = runs.at(-1)
  if (game) {
    const caller = actor ? runs.at(-2) : delivery
    const sequence = story.causes.filter((q) => q.phase === 'command' && q.runId === caller.runId)
    assert.deepEqual(
      compact(sequence, (q) => q.ip),
      !actor
        ? [39757, 39761, 38780, 38781, 38782]
        : first
          ? [39757, 39758, 39759, 39760]
          : [39757, 39761, 39762, 39763, 39764],
    )
    for (const q of sequence) assert.deepEqual(q.command, commands[q.ip])
    assert(result.confirm.order < caller.order)
    if (actor) assert(sequence.at(-1).order < delivery.order)
  } else {
    const extra = story.causes.filter(
      (q) =>
        q.phase === 'command' &&
        q.occurrence.timing !== 'auto' &&
        !runs.some((a) => a.runId === q.runId),
    )
    assert.equal(new Set(extra.map((e) => e.runId)).size, 1)
    assert(result.confirm.order < extra[0].order)
    if (actor && !first) {
      // The second recipient runs inside the first miss arm. Its explicit
      // return must occur after the nested script and skip the outer gift.
      const exit = extra.pop()
      assert.deepEqual(exit.occurrence.command, { kind: 'returnScript' })
      const done = story.causes.filter((q) => q.phase === 'run-ended' && q.runId === delivery.runId)
      assert(done.length === 1 && done[0].order < exit.order)
    }
    if (actor) assert(extra.at(-1).order < delivery.order)
    const leaf = extra.map((q) => q.occurrence.command)
    const firstArm = leaf.shift()
    const condition = (entity) => ({
      kind: 'not',
      cond: { kind: 'facingEntity', target: { scene: 's192', entity }, range: 1 },
    })
    assert.deepEqual(firstArm.cond, condition('e3300'))
    if (!first) assert.deepEqual(leaf.shift().cond, condition('e3301'))
    if (!actor) {
      assert.deepEqual(
        leaf.map((c) => (c.kind === 'leaf' ? c.command : c)),
        [
          {
            kind: 'dialog',
            cue: {
              autoAdvance: 1400,
              rows: [{ text: 'dlg.12538' }],
              slot: 'narration',
            },
          },
          { kind: 'returnScript' },
        ],
      )
      return result
    }
    const value = first ? 'c8-7e64ec2dc136' : 'c8-ace628880e93'
    assert.deepEqual(
      leaf.map((c) => c.command),
      [
        {
          kind: 'selectEntityBehavior',
          target,
          channel: 'trigger',
          selection: { kind: 'use', value },
        },
        { kind: 'loseItem', itemId: item },
        { kind: 'runEntityTrigger', target },
      ],
    )
  }
  return result
}
