import { battleSourceFile, observationAnchors } from './battle-source-file.mts'
import base from './battle-world-bee-game.config.mts'

const { replaceOnce, after } = observationAnchors('Game save evidence anchor changed')

const saves = {
  name: 'game-world-save-evidence',
  apply: 'serve' as const,
  enforce: 'pre' as const,
  transform(source: string, id: string) {
    const file = battleSourceFile(id, 'game')
    if (file === 'core/scene-system.ts') {
      return replaceOnce(
        replaceOnce(
          source,
          '    updateEventObjectsAndTrigger(gs)',
          `    const witness = gs.wNumScene === 7 ? globalThis.__q2BeePostWin : undefined
    const bee = witness && gs.npcs.find((npc) => npc.id === 154)
    const before = bee && [(bee.sState ?? 1) < 0, bee.sVanishTime ?? 0]
    updateEventObjectsAndTrigger(gs)
    if (bee) witness.tick({ clock: gs.frameNum, before,
      after: [(bee.sState ?? 1) < 0, bee.sVanishTime ?? 0],
      grid: [(gs.party.x / 16 + gs.party.y / 8) / 2, (gs.party.y / 8 - gs.party.x / 16) / 2],
      foot: [bee.x - gs.camera.x, bee.y - gs.camera.y],
    })`,
        ),
        '      globalThis.__beeGameContact?.(gs, npc)',
        `      globalThis.__beeGameContact?.(gs, npc)
      if (gs.wNumScene === 7 && npc.id === 154)
        globalThis.__q2BeePostWin?.contact({ entity: 'e154', entry: gs.eventCursor?.ip,
          grid: [(gs.party.x / 16 + gs.party.y / 8) / 2, (gs.party.y / 8 - gs.party.x / 16) / 2],
        })`,
      )
    }
    if (file === 'present/present.ts') {
      return replaceOnce(
        source,
        '      draw: (f) => drawSprite(f, capturedSprite, capturedSX, capturedSY + 7),',
        `      draw: (f) => {
        drawSprite(f, capturedSprite, capturedSX, capturedSY + 7)
        if (capturedNpcId === 154 && gs.wNumScene === 7)
          globalThis.__q2BeePostWin?.paint({ foot: [capturedSX, capturedSY],
            size: [capturedSprite.width, capturedSprite.height] })
      },`,
      )
    }
    if (file === 'present/battle/draw-battle-ui.ts') {
      return replaceOnce(
        replaceOnce(
          source,
          "        case 'main':\n          break",
          `        case 'main':
          globalThis.__q2BeePostWin?.menu(state.selectedAction, 'team-' + globalThis.__lastBattleEnemyTeam)
          break`,
        ),
        '      renderText(fb, getWord(it.id, it.label), x, y, color, glyphs, true)',
        `      renderText(fb, getWord(it.id, it.label), x, y, color, glyphs, true)
      if (it.id === 354) globalThis.__q2BeePostWin?.spell({ id: String(it.id),
        label: getWord(it.id, it.label), mp: parseRightNumber(it.rightText), enabled: !it.disabled,
        selected, position: [x, y] })`,
      )
    }
    if (file === 'core/menu/menu-driver.ts') {
      return after(
        source,
        'await Save.saveSlot(slot, gs)',
        '          globalThis.__q2SaveWritten?.(slot)',
      )
    }
    if (file === 'tools/toast.ts') {
      return after(
        source,
        "el.style.transform = 'translateY(0)'",
        '  globalThis.__q2SaveToast?.(message)',
      )
    }
    if (file === 'shell/bootstrap.ts') {
      const restored = after(
        source,
        'globalThis.__beeGameRestored?.(gs);',
        'globalThis.__q2SaveRestored?.(slot);',
      )
      return after(
        restored,
        `      console.warn(\`[bootstrap.loadGame] slot \${slot} 空,load skip\`)`,
        '      globalThis.__q2SaveAbsent?.(slot)',
      )
    }
    return null
  },
}

export default { ...base, plugins: [...base.plugins, saves] }
