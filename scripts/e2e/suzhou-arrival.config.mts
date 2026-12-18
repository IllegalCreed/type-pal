import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import game from '../../packages/game/vite.config'
import reforge from '../../packages/reforge/vite.config'
import { islandEntranceTracePlugin } from './island-entrance-trace.mjs'
import { withPalacePresentation } from './palace-overnight-presentation.mjs'
import { storyTraceSource } from './story-trace-source.mjs'
import { SUZHOU_SCENES } from './suzhou-arrival-route.mjs'

const engine = process.env.SUZHOU_ARRIVAL_ENGINE
assert(engine === 'game' || engine === 'reforge', 'choose a Suzhou arrival engine')
const base = engine === 'game' ? game : reforge
function after(source: string, anchor: string, added: string) {
  assert.equal(source.split(anchor).length, 2, `travel menu witness moved: ${anchor}`)
  return source.replace(anchor, `${anchor}\n${added}`)
}

export const travelMenuObservation = {
  name: 'suzhou-travel-menu-observation',
  enforce: 'pre' as const,
  apply: 'serve' as const,
  transform(source: string, id: string) {
    const file = storyTraceSource(id)
    if (file === 'packages/game/src/present/menu/draw-inventory.ts') {
      return after(
        source,
        '    blitSpriteOpaque(fb, cursorFrame, cursorScreenPos.x, cursorScreenPos.y)',
        `    const slot = state.inventory[state.cursor];
    if (slot && (state.filter === 'usable' || state.filter === 'equip')) {
      globalThis.__recordTravelDraw?.({
        source: 'Game:drawInventoryMenu', item: String(slot.itemId),
        panel: state.filter === 'equip' ? 'equip' : 'use', phase: 'list', cursor: state.cursor,
        marker: [cursorScreenPos.x, cursorScreenPos.y],
      });
    }`,
      )
    }
    if (file === 'packages/game/src/present/menu/draw-equip.ts') {
      return after(
        source,
        '      EQUIP_ROLE_LIST_BOX.y + 13 + 18 * i,\n      color,\n      glyphs,\n      true,\n    )',
        `    if (isSelected) globalThis.__recordTravelDraw?.({
      source: 'Game:drawEquipPickRole', panel: 'equip', phase: 'pick-role',
      item: String(wItem), wearer: roleId, marker: [EQUIP_ROLE_LIST_BOX.x + 13,
        EQUIP_ROLE_LIST_BOX.y + 13 + 18 * i],
      weapon: String(gs.PlayerRolesRuntime.rgwEquipment[3]?.[roleId] ?? 0),
    });`,
      )
    }
    if (file === 'packages/reforge/src/menu/item-list.ts') {
      return after(
        source,
        '      ctx.drawImage(assets.cursorGrid, x + CURSOR_DX, y + CURSOR_DY)',
        `    if (selected && assets.cursorGrid) {
      const menu = globalThis.__observeTravelMenu?.();
      if (menu?.panel === 'use' || menu?.panel === 'equip') globalThis.__recordTravelDraw?.({
        source: 'Reforge:drawItemGridList', panel: menu.panel, phase: 'list',
        item: item.id, cursor, marker: [x + CURSOR_DX, y + CURSOR_DY],
      });
    }`,
      )
    }
    if (file === 'packages/reforge/src/menu/equip-box.ts') {
      return after(
        source,
        '      PR_ROLE_BOX.y + PR_ROLE_NAME.dy + index * PR_ROLE_LINE,\n      { glyphs, shadow: true, forceRgba: color },\n    )',
        `    if (selected && sel)
      globalThis.__recordTravelDraw?.({
        source: 'Reforge:drawEquipPickRole', panel: 'equip', phase: 'pick-role',
        item: sel.id, wearer: member.id, weapon: wearer.equipment.weapon ?? null,
        marker: [PR_ROLE_BOX.x + PR_ROLE_NAME.dx,
          PR_ROLE_BOX.y + PR_ROLE_NAME.dy + index * PR_ROLE_LINE],
      });`,
      )
    }
    if (file !== 'packages/reforge/src/main.ts') return null
    return after(
      source,
      'const rewardGainQueue = new RewardGainQueue()',
      `
        globalThis.__observeTravelMenu = () => {
          const { menu, equipMenu, useMenu } = menus.view;
          const panel = menu.openPanel ?? null;
          const details = panel === 'equip' ? equipMenu : useMenu;
          return {
            active: menus.active,
            panel,
            levels: menu.stack.map(({ nodes, cursor }) => ({ ids: nodes.map(node => node.id), cursor })),
            phase: details.phase === 'pick-item' ? 'list' : details.phase,
            cursor: details.cursor,
            items: details.items.map(item => item.id),
            selected: details.selectedItemId ?? null,
            wearer: panel === 'equip' ? equipMenu.casterId : null,
          };
        };`,
    )
  },
}

export default withPalacePresentation({
  ...base,
  cacheDir: fileURLToPath(
    new URL(`../../build/e2e/vite-suzhou-arrival-${engine}`, import.meta.url),
  ),
  plugins: [...base.plugins, islandEntranceTracePlugin(SUZHOU_SCENES), travelMenuObservation],
})
