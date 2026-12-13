import assert from 'node:assert/strict'

export function sideStoryUiDraws() {
  return {
    name: 'side-story-ui-draws',
    enforce: 'pre',
    apply: 'serve',
    transform(source, id) {
      let anchors
      if (id.endsWith('/packages/game/src/present/present.ts')) {
        anchors = [
          [
            '    drawConfirmBox(fb, gs.eventCursor.confirmYes ?? false, ctx.uiSpriteFrames, ctx.glyphs)',
            'globalThis.__sideStoryUi?.choice(gs.eventCursor.ip, gs.eventCursor.confirmYes ?? false)',
          ],
        ]
      } else if (id.endsWith('/packages/game/src/present/menu/draw-shop.ts')) {
        anchors = [
          [
            'export function drawShopMenu(input: DrawShopInput): void {',
            'globalThis.__sideStoryUi?.shop(input.state.mode, input.state.list.items.map(({ id }) => String(id)))',
          ],
          [
            "      { x: ITEM_PRICE_X, y: ITEM_PRICE_Y_BASE + i * ITEM_NAME.lineH },\n      'yellow',\n      'right',\n      uiSpriteFrames,\n    )",
            'globalThis.__sideStoryUi?.price(String(it.id), price)',
          ],
        ]
      } else if (id.endsWith('/packages/reforge/src/menu/shop-box.ts')) {
        anchors = [
          [
            '      drawNumber(ctx, it.buyPrice, PRICE_RIGHT_X, PRICE_Y0 + i * LINE_H, assets.nums)',
            'globalThis.__sideStoryUi?.price(id, it.buyPrice)',
          ],
        ]
      } else if (id.endsWith('/packages/reforge/src/main.ts')) {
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
            'globalThis.__sideStoryUi?.shop(shop.ui.mode, shop.ui.list)',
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
    shop(mode, products) {
      shop = { mode, products: [...products], prices: [], atMs: performance.now() }
    },
    price(id, price) {
      shop?.prices.push([String(id), price])
    },
    readChoice: () => choice,
    readShop: () => shop,
  }
}
