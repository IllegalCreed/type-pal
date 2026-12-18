import assert from 'node:assert/strict'
import { storyTraceSource } from '../story-trace-source.mjs'

export function sideStoryUiDraws() {
  return {
    name: 'side-story-ui-draws',
    enforce: 'pre',
    apply: 'serve',
    transform(source, id) {
      const file = storyTraceSource(id)
      let anchors
      if (file === 'packages/game/src/present/present.ts') {
        anchors = [
          [
            '    drawConfirmBox(fb, gs.eventCursor.confirmYes ?? false, ctx.uiSpriteFrames, ctx.glyphs)',
            'globalThis.__sideStoryUi?.choice(gs.eventCursor.ip, gs.eventCursor.confirmYes ?? false)',
          ],
        ]
      } else if (file === 'packages/game/src/present/menu/draw-menu.ts') {
        anchors = [
          [
            '      const sell = entry.state as SellMenuState',
            "globalThis.__sideStoryUi?.shop('sell',sell.grid.inventory.map(({ itemId }) => String(itemId)),sell.grid.cursor,sell.phase,sell.confirmYes)",
          ],
        ]
      } else if (file === 'packages/game/src/present/menu/draw-shop.ts') {
        anchors = [
          [
            "      { x: SELL_PRICE_BOX.x + 48, y: SELL_PRICE_BOX.y + 15 },\n      'yellow',\n      'right',\n      uiSpriteFrames,\n    )",
            'globalThis.__sideStoryUi?.price(String(item.id), Math.floor(item.price/2))',
          ],
          [
            'export function drawShopMenu(input: DrawShopInput): void {',
            'globalThis.__sideStoryUi?.shop(input.state.mode, input.state.list.items.map(({ id }) => String(id)),input.state.list.cursor,input.state.phase,input.state.confirmYes)',
          ],
          [
            "      { x: ITEM_PRICE_X, y: ITEM_PRICE_Y_BASE + i * ITEM_NAME.lineH },\n      'yellow',\n      'right',\n      uiSpriteFrames,\n    )",
            'globalThis.__sideStoryUi?.price(String(it.id), price)',
          ],
        ]
      } else if (file === 'packages/reforge/src/menu/shop-box.ts') {
        anchors = [
          [
            '      drawNumber(ctx, sel.sellPrice, SELL_PRICE_BOX.x + 48 + 30, SELL_PRICE_BOX.y + 15, assets.nums)',
            'globalThis.__sideStoryUi?.price(sel.id, sel.sellPrice)',
          ],
          [
            '      drawNumber(ctx, it.buyPrice, PRICE_RIGHT_X, PRICE_Y0 + i * LINE_H, assets.nums)',
            'globalThis.__sideStoryUi?.price(id, it.buyPrice)',
          ],
        ]
      } else if (file === 'packages/reforge/src/main.ts') {
        anchors = [
          [
            '  let stepFrame = 0 // 0..3 走帧相位(步进节拍 = advanceMoves 的全局世界拍)',
            'if (globalThis.__sideStoryUi) globalThis.__sideStoryUi.readPartyGait = () => ({ walking, stepFrame })',
          ],
          [
            '      scriptConfirmModal.presented()',
            'globalThis.__sideStoryUi?.choice(scriptConfirm.token, scriptConfirm.selectedYes)',
          ],
          [
            '      if (shop) {\n        ctx.save()',
            'globalThis.__sideStoryUi?.shop(shop.ui.mode,shop.ui.list,shop.ui.cursor,shop.ui.phase,shop.ui.confirmYes)',
          ],
        ]
      } else return null
      for (const [anchor, draw] of anchors) {
        assert.equal(source.split(anchor).length, 2, 'side story UI draw anchor changed')
        source = source.replace(anchor, `${anchor}\n      ${draw}`)
      }
      return { code: source, map: null }
    },
  }
}

export function observeSideStoryUi() {
  let choice = { id: 0 }
  let shop
  window.__sideStoryUi = {
    choice(owner, selectedYes) {
      const id = choice.owner === owner ? choice.id : choice.id + 1
      choice = { id, owner, selectedYes, atMs: performance.now() }
    },
    shop(mode, products, cursor, phase, confirmYes) {
      shop = {
        mode,
        cursor,
        phase,
        confirmYes,
        products: [...products],
        prices: [],
        atMs: performance.now(),
      }
    },
    price(id, price) {
      shop?.prices.push([String(id), price])
    },
    finishChoice() {
      choice = { id: choice.id }
    },
    readChoice: () => choice,
    readShop: () => shop,
  }
}
