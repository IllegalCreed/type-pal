// Playwright serializes the callback without module bindings. The first island trip
// needs the full settlement record. On the later trips the enemy flees by script.
export async function waitForRouteOrEncounter(source = 'settlement') {
  function currentBattle() {
    if (source === 'settlement') return window.__islandBattle?.read()
    if (source === 'game') return window.__tpgs.mode === 'battle'
    if (source === 'reforge') return window.__tpObserve.readRuntime().battleActive
    throw new Error('unknown island encounter source')
  }
  const route = window.__routeWait()
  let timer
  const encounter = new Promise((resolve, reject) => {
    const observe = () => {
      try {
        const battle = currentBattle()
        if (battle) resolve({ battle })
        else timer = setTimeout(observe, 12)
      } catch (error) {
        // A later timer runs outside the promise executor.
        reject(error)
      }
    }
    observe()
  })
  try {
    return await Promise.race([route, encounter])
  } finally {
    clearTimeout(timer)
  }
}

export function observeBattleWorld({ game, entityId }) {
  if (game) {
    const gs = window.__tpgs
    const entity = gs.allEventObjects.find(({ id }) => `e${id}` === entityId)
    return {
      party: gs.partyMembers,
      level: gs.Exp.rgPrimaryExp[0].wLevel,
      exp: gs.Exp.rgPrimaryExp[0].wExp,
      cash: gs.dwCash,
      hidden: entity ? entity.sState < 0 && entity.sVanishTime > 0 : null,
    }
  }
  const world = window.__rfWorld
  const entity = window.__rfScene.entities.find(({ id }) => id === entityId)
  return {
    party: world.party.map(({ id }) => id),
    level: world.party[0].level,
    exp: world.party[0].exp,
    cash: world.money,
    hidden: entity ? !!entity.hidden : null,
  }
}
