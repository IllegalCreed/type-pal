// Playwright serializes this function. Pass every host value through its argument.
export function readBossPage({
  game,
  roles,
  nativeRoles,
  initialOwner,
  settlementDwellMs,
  victoryFade,
  gateId,
  readsSkills,
  readsItems,
  activation,
}) {
  const observed = globalThis.__defeat?.read()
  if (observed?.overflow)
    throw new Error('native battle and world observation exceeded its evidence budget')
  if (!observed?.state) return observed
  const gs = globalThis.__tpgs
  const world = globalThis.__rfWorld
  const battle = game ? gs.battleState : globalThis.__rfBattle
  const state = game ? battle : battle?.state
  const selected = game ? state?.players[state.selectingPlayerIdx] : state && battle.nextSelecting()
  const selectingPlayerId = game
    ? roles[nativeRoles.indexOf(selected?.roleId)]
    : state?.players[selected]?.roleId
  const selection = game ? null : battle?.selection.view
  const skillMenu =
    readsSkills && state
      ? game && state.magicSelect
        ? {
            cursor: state.magicSelect.cursor,
            items: state.magicSelect.items.map(({ id, disabled }) => ({
              skillId: String(id),
              disabled: Boolean(disabled),
            })),
          }
        : selection?.phase === 'skill' && state.players[selected]
          ? {
              items: state.players[selected].skills.map((skillId) => ({
                skillId,
                disabled: state.players[selected].mp < state.skills[skillId].cost.mp,
              })),
            }
          : null
      : null
  const itemMenu =
    readsItems && state
      ? game && state.itemSelect
        ? {
            cursor: state.itemSelect.cursor,
            items: state.itemSelect.items.map(({ id, disabled }) => ({
              itemId: String(id),
              disabled: Boolean(disabled),
            })),
          }
        : selection?.phase === 'item'
          ? { cursor: selection.itemIndex, items: battle.usableItems() }
          : null
      : null
  const settlement = game ? state?.settlement : battle?.settlementPresentation
  const screen = game ? settlement?.screens[settlement.index] : settlement?.currentScreen
  const owner = game
    ? gs.npcs.find(({ id }) => id === initialOwner)
    : globalThis.__rfScene?.entities.find(({ id }) => id === `e${initialOwner}`)
  return {
    ...observed,
    atMs: performance.now(),
    successor: globalThis.__bossForeground?.successor(),
    scriptedReturn: globalThis.__bossForeground?.scriptedReturn(),
    choice: globalThis.__bossForeground?.choice(),
    ...(activation && {
      activation: game
        ? gs.allEventObjects.find(({ id }) => `e${id}` === activation.owner)?.sState
        : (world.script.entityState[activation.scene]?.[activation.owner] ?? null),
    }),
    ...(gateId && {
      gate: game
        ? gs.npcs.find(({ id }) => `e${id}` === gateId)?.triggerLabel
        : world.script.behaviors.entities?.[observed.state.scene]?.[gateId]?.trigger,
    }),
    owner:
      owner &&
      (game
        ? {
            state: owner.sState,
            ...(victoryFade && { vanishTime: owner.sVanishTime ?? 0 }),
            triggerMode: owner.triggerMode,
            label: owner.triggerLabel,
            resume: owner.triggerResume?.ip ?? null,
          }
        : {
            hidden: owner.hidden === true,
            ...(victoryFade && {
              lifecycle: world.entityLifecycles?.[observed.state.scene]?.[owner.id] ?? null,
            }),
            state: world.script.entityState[observed.state.scene]?.[owner.id] ?? null,
            behavior: world.script.behaviors.entities?.[observed.state.scene]?.[owner.id] ?? null,
          }),
    live:
      state && !observed.ended
        ? {
            engine: game ? 'game' : 'reforge',
            turn: state.turn + (game ? 1 : 0),
            phase: state.phase,
            busy: game
              ? Boolean(state.introFade || state.battleAnim)
              : !globalThis.__tpObserve.readRuntime().battleActive ||
                battle.selectionStartedForTurn !== state.turn,
            selectingPlayerId,
            uiState: game ? state.uiState : undefined,
            menuState: game ? state.menuState : undefined,
            selectedAction: game ? state.selectedAction : undefined,
            uiCursor: game ? state.uiCursor : undefined,
            selection,
            skillMenu,
            itemMenu,
            snapshot: {
              players: state.players.map((player, slot) => ({
                id: game ? roles[nativeRoles.indexOf(player.roleId)] : player.roleId,
                slot,
              })),
              enemies: state.enemies.map((enemy, slot) =>
                enemy && (game ? enemy.objectId : enemy.def)
                  ? {
                      id: game ? `enemy-${enemy.objectId}` : enemy.def.id,
                      slot,
                      alive: (game ? enemy.e.health : enemy.hp) > 0,
                    }
                  : null,
              ),
            },
            settlement:
              screen &&
              (game
                ? settlement.shownMs >= (settlementDwellMs ?? 120) && settlement.index
                : settlement.pageDrawn &&
                  settlement.elapsedMs >= (settlementDwellMs ?? 325) &&
                  settlement.screenIndex),
          }
        : null,
  }
}
