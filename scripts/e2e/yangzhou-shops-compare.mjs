import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'
import { inspectYangzhouShops, yangzhouShopSource } from './yangzhou-shop-transactions.mjs'

const contacts = [
  ['s093', 'e1723', [82, 33, 0]],
  ['s082', 'e1563', [83, 40, 0]],
  ['s082', 'e1548', [82, 33, 0]],
  ['s096', 'e1772', [57, 19, 0]],
  ['s096', 'e1767', [64, 19, 0]],
  ['s082', 'e1549', [82, 11, 0]],
  ['s096', 'e1774', [81, -3, 0]],
  ['s096', 'e1768', [90, -3, 0]],
  ['s082', 'e1564', [83, -3, 0]],
]
export async function compareShops(game, reforge) {
  const source = await yangzhouShopSource()
  return compareSide(game, reforge, source, (ctx, src) =>
    inspectScene(ctx, src, {
      interactions: inspectYangzhouShops,
      contacts,
      lengths: [2, 57, 10, 6, 7, 24, 7, 9, 15, 1],
      track: 54,
      scenes: ['s093', 's082', 's096', 's082', 's096', 's082'],
      ports: [12986, 12994, 13025, 12998, 13029],
      transferLegs: [0, 2, 4, 5, 7],
      active: () => undefined,
      special({ r }, source, views, actors, pages, { kit, runs, shops }) {
        assert.equal(pages.length, 4)
        const party = views.flatMap((v) =>
          v.rooms.map((room) => compact(room, ({ row }) => partyAt(row))),
        )
        const moving = fieldCast(views, actors, source, r.engine === 'game')
        const transactions = shops.map(({ draws, ...purchase }) => {
          assert(draws > 0)
          return purchase
        })
        return { shared: { party, transactions, kit }, runs, shops, moving }
      },
    }),
  )
}
