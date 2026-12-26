import assert from 'node:assert/strict'
import { inspectServices, readServices, serviceSource } from './baihe-services-compare.mjs'
import { withCheckpointAncestors } from './suzhou-releases.mjs'

const [service, game, reforge] = process.argv.slice(2)
const results = []
for (const [i, path] of [game, reforge].entries()) {
  const engine = i ? 'reforge' : 'game',
    findings = []
  const source = await serviceSource(service)
  const read = () => readServices(path, engine, source, findings)
  const { issue, original, ...data } = await (i ? withCheckpointAncestors(read) : read())
  const ctx = { ...structuredClone(data), issue, original }
  const audit = () => {
    const pair = inspectServices(ctx, source)
    assert.deepEqual(findings, [])
    return pair
  }
  const baseline = audit()
  const check = (name, obj, key, value) => {
    const old = obj[key]
    assert.notDeepEqual(old, value)
    let diagnostic
    try {
      obj[key] = value
      audit()
    } catch (e) {
      if (e.code !== 'ERR_ASSERTION') throw e
      diagnostic = e.message.slice(0, 115)
    } finally {
      obj[key] = old
      findings.length = 0
    }
    assert(diagnostic, `${name} was accepted`)
    results.push({ engine, name, diagnostic })
  }
  const { r, rows, reloaded } = ctx
  const last = service === 'arms' ? r.shops.at(-1) : r.shops[0]
  const choice = last.draws.find((x) => x.phase === 'confirm' && x.confirmYes)
  check('seller misbound', last, 'owner', 895)
  check('wrong price', choice.prices[0], 1, 1)
  check('cursor price mismatch', choice, 'cursor', 999)
  check('wrong confirmation', choice, 'confirmYes', false)
  check('cancelled sale charged', last.cancelled, 'money', 0)
  check('missing stock', r.shops[0].draws[0], 'products', source.stock.slice(1))
  check('lost payment', last.after, 'money', last.before.money)
  check('shop closed before escape', last, 'closedAt', last.openedAfter)
  const heard = ctx.recording.events.find((e) => e.kind === 'scene-route-trigger')
  check('wrong target', heard, 'owner', 'e0')
  const restored = reloaded[0].cast.find((x) => x.id === 'party-member-1')
  check('lost idle facing', restored, 'frame', (restored.frame + 3) % 12)
  const page = rows.find((x) => x.id === baseline.side.pages.at(-1).frame)
  check('dialogue moved', page.slots[0], 'slot', 'bottom')
  check('hidden field behind dialogue', page, 'backdropBlack', true)
  const actor = (row, id) => row.cast.find((a) => a.id === id)
  if (service === 'rice') {
    check('wrong question target', r.choices[2].default, 'owner', 53)
    check('decline changed', r.choices[0].selected, 'selectedYes', true)
    check('loss on insufficient funds', r.choices[2].after, 'money', 0)
    check('missing rice', r.choices[1].after.inventory, '75', 0)
    check('merchant failed to turn', actor(page, 'e846'), 'frame', 0)
  } else if (service === 'herbs') {
    const abi = actor(page, 'e897')
    check('stirring skipped', abi, 'frame', 1 - abi.frame)
  } else
    check(
      'manager missing',
      page,
      'cast',
      page.cast.filter((a) => a.id !== 'e848'),
    )
  assert.deepEqual(audit(), baseline)
}
console.log(JSON.stringify({ service, results }, null, 2))
