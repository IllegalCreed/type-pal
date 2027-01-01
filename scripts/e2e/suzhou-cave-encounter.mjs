import assert from 'node:assert/strict'
import { CAVE_FIGHTS } from './suzhou-cave-admission.mjs'

// A route may enter several battles. Bind both the request and its consumer
// to the same native battle instance, exact caller, first menu and roster.
function install(game, { encounters, field: fields, gameParty, roles }) {
  const observer = globalThis.__defeat
  const once = observer.eventOnce,
    event = observer.event
  const current = () => (game ? globalThis.__tpgs?.battleState : globalThis.__rfBattle?.state)
  const rewards = new Set()
  const menus = new WeakMap(),
    used = new WeakSet()
  let owner, team, field, request
  const contact = observer.reforgeContact
  globalThis.__caveContact = (scene, id, pos, enemyTeamId) => {
    if (enemyTeamId) contact(scene, id, pos)
    owner = { scene, id, position: [pos.col, pos.row], enemyTeamId }
    event('cave-contact', owner)
  }
  observer.reforgeContact = (scene, id, pos) => {
    contact(scene, id, pos)
    if (id) globalThis.__caveContact(scene, id, pos)
  }
  observer.event = (type, detail) => {
    if (type === 'prepared') team = detail
    if (type === 'field') field = detail.fieldId
    if (type === 'battle-caller') field = detail.battleFieldId
    return event(type, detail)
  }
  observer.eventOnce = (type, detail) => {
    if (type === 'command-menu-drawn') {
      const state = current()
      if (state && !menus.has(state)) {
        menus.set(state, performance.now())
        event('cave-command-menu', detail)
      }
    }
    return once(type, detail)
  }
  const enemies = (s) => s.enemies.filter((e) => (game ? e?.objectId : e?.def))
  function identify(s) {
    if (
      !s ||
      current() !== s ||
      s.phase !== 'selectAction' ||
      s.turn !== (game ? 0 : 1) ||
      s.pendingActions.size ||
      !menus.has(s)
    )
      return
    const gs = globalThis.__tpgs
    const resume = gs?.postBattleResume
    const scene = game ? gs.wNumScene - 1 : Number(owner?.scene.slice(1))
    const id = game ? resume?.currentEventObjectId : Number(owner?.id.slice(1))
    const expectedField = typeof fields === 'number' ? fields : fields[scene]
    if (!Number.isSafeInteger(expectedField)) throw new Error(`unplanned encounter scene ${scene}`)
    const match = encounters.find(([where, who]) => where === scene && who === id)
    if (!match)
      throw new Error(
        `unplanned cave battle ${JSON.stringify([scene, id, resume?.triggerOwnerId, owner])}`,
      )
    const [, , ip, teamId, roster] = match
    const slots = enemies(s)
    const actual = slots.map((e) =>
      game ? [e.objectId, e.e.health] : [Number(e.def.id.split('-')[1]), e.hp],
    )
    const ready = game
      ? gs.mode === 'battle' &&
        gs.wNumBattleField === expectedField &&
        !s.isBoss &&
        resume.wonIp === ip + 1 &&
        resume.triggerOwnerId === id &&
        gs.partyMembers.join(',') === gameParty.join(',') &&
        s.selectionStartedForTurn === 0 &&
        s.selectingPlayerIdx === 0 &&
        !gs.dialogBox &&
        !gs.paletteFadeState &&
        !s.battleFade &&
        !s.battleAnim &&
        !s.battleDialogQueue?.length
      : !team?.auto &&
        !team?.boss &&
        team?.team === `team-${teamId}` &&
        (!owner.enemyTeamId || owner.enemyTeamId === team.team) &&
        s.players.map((a) => a.roleId).join(',') === roles.join(',') &&
        globalThis.__rfBattle.selectionStartedForTurn === 1 &&
        !globalThis.__rfBattle.opts.encounterChoreo?.length &&
        !s.lastAction &&
        !s.enemyFled
    if (field !== expectedField || JSON.stringify(actual) !== JSON.stringify(roster))
      throw new Error(`cave team or field ${JSON.stringify({ field, actual, match })}`)
    if (!ready) return
    return {
      scene: `s${String(scene).padStart(3, '0')}`,
      id: `e${id}`,
      team: teamId,
      field,
      roster: actual,
      menu: menus.get(s),
      position: game
        ? [(gs.party.x / 16 + gs.party.y / 8) / 2, (gs.party.y / 8 - gs.party.x / 16) / 2]
        : owner.position,
      cash: game ? gs.dwCash : globalThis.__rfWorld.money,
    }
  }
  globalThis.__innVictory = Object.freeze({
    read(menuOnly = false) {
      const s = current()
      if (!s) return null
      if (!used.has(s)) return identify(s) ?? null
      // Only the driver that observes a reward may timestamp its first page.
      if (menuOnly || s !== request?.s || !request.applied) return null
      const st = game ? s.settlement : globalThis.__rfBattle.settlementPresentation
      const screen = game ? st?.screens[st.index] : st?.currentScreen
      if (!screen || !(game ? st.shownMs >= 120 : st.pageDrawn)) return null
      const result = {
        reward: true,
        id: request.view.id,
        index: game ? st.index : st.screenIndex,
        kind: screen.kind,
        screen: structuredClone(screen),
        atMs: performance.now(),
      }
      const token = `${result.id}/${result.index}`
      if (!rewards.has(token)) {
        rewards.add(token)
        event('cave-settlement', { id: result.id, index: result.index, screen: result.screen })
      }
      return result
    },
    request() {
      const s = current()
      if (used.has(s)) return false
      const view = identify(s)
      if (!view) return false
      used.add(s)
      request = { s, view }
      event('cave-victory-request', view)
      return true
    },
    apply(s, resolve) {
      if (!request || request.s !== s || request.applied || !identify(s)) return false
      request.applied = true
      const targets = enemies(s)
      for (const enemy of targets) {
        if (game) enemy.e.health = 0
        else enemy.hp = 0
      }
      if (game) {
        s.uiState = 'hidden'
        s.selectingPlayerIdx = undefined
      }
      resolve()
      event('cave-victory-applied', {
        id: request.view.id,
        after: targets.map((e) => (game ? e.e.health : e.hp)),
      })
      return true
    },
  })
}
export function caveVictoryObserver(
  engine,
  contract = {
    encounters: CAVE_FIGHTS,
    field: 27,
    gameParty: [0, 2],
    roles: ['li-xiaoyao', 'lin-yueru'],
  },
) {
  return `(${install})(${engine === 'game'},${JSON.stringify(contract)})`
}
export async function unlockCaveAudio(page, engine, track = 78) {
  // Loading a checkpoint directly bypasses the title-screen gesture. Use
  // the page's real audio unlock before walking, without consuming a key.
  if (engine === 'reforge') {
    await page.evaluate(() => {
      window.addEventListener(
        'pointerdown',
        (e) => window.__defeat.event('cave-audio-gesture', { trusted: e.isTrusted }),
        { capture: true, once: true },
      )
    })
    await page.mouse.click(1, 1)
    // Some scripts stop the BGM and return control in silence. Prove
    // that we reached a trusted pointer event without starting a track.
    if (track === 0) {
      const receipt = await page.evaluate(() =>
        window.__defeat
          .trace()
          .events.filter((e) => e.kind === 'cave-audio-gesture' || e.kind.startsWith('music-'))
          .map((e) => [e.kind, e.trusted]),
      )
      assert.deepEqual(receipt, [['cave-audio-gesture', true]])
      return
    }
    await page.waitForFunction(
      (id) =>
        window.__defeat
          .trace()
          .events.some(
            (e) => e.kind === 'music-start' && e.track === id && e.context === 'running',
          ),
      track,
      { timeout: 3000 },
    )
  }
}

export async function crossCave({ walk, page, report, press, capture, health }, route) {
  if (report.mode !== 'continuous') await unlockCaveAudio(page, report.engine)
  return crossEncounters({ walk, page, report, press, capture, health }, route)
}
// Keep the first-menu request on the game's frame clock. Waiting for two
// browser round trips here can outlive the first command window under load.
// Only the native observer can authorise the request or apply a victory.
function followMenus() {
  const controller = globalThis.__innVictory
  let pending, failure, frame
  const inspect = (menuOnly = false) => {
    if (failure) throw failure
    if (pending) return pending
    const view = controller.read(menuOnly)
    if (!view || view.reward) return { view }
    pending = { view, receipt: [controller.request(), controller.request()] }
    return pending
  }
  function visit() {
    try {
      if (!pending) inspect(true)
      frame = requestAnimationFrame(visit)
    } catch (error) {
      failure = error
    }
  }
  frame = requestAnimationFrame(visit)
  return {
    take() {
      const result = inspect()
      pending = undefined
      return result
    },
    stop() {
      cancelAnimationFrame(frame)
      if (failure) throw failure
      if (pending) throw new Error('unconsumed first menu at route exit')
    },
  }
}

export async function crossEncounters(ctx, route) {
  const monitor = await ctx.page.evaluateHandle(followMenus)
  try {
    await traverse(ctx, route, monitor)
  } finally {
    try {
      await monitor.evaluate((watch) => watch.stop())
    } finally {
      await monitor.dispose()
    }
  }
}

async function traverse({ walk, page, report, press, capture, health }, route, monitor) {
  const seen = new Set()
  report.encounters = []
  for (const leg of route) {
    console.log('[cave]', leg.id, leg.scene)
    let done = false
    const battles = []
    const driver = walk(leg, 'story', battles).finally(() => {
      done = true
    })
    const settle = async () => {
      while (!done) {
        health()
        const { view, receipt } = await monitor.evaluate((watch) => watch.take())
        if (!view) {
          await page.waitForTimeout(45)
          continue
        }
        if (!view.reward) {
          console.log('[battle]', JSON.stringify(view))
          assert.deepEqual(receipt, [true, false])
          const encounter = { ...view, leg: leg.id, receipt, screens: [] }
          battles.push(encounter)
          report.encounters.push(encounter)
        } else if (!seen.has(`${view.id}/${view.index}`)) {
          const battle = report.encounters.at(-1)
          assert.equal(view.id, battle.id)
          seen.add(`${view.id}/${view.index}`)
          battle.screens.push(view)
          console.log('[reward]', view.id, view.index, view.kind)
          // Verification gives the native player a chance to start the
          // victory track too. Never confirm on the first painted sample.
          await page.waitForFunction(({ start, ms }) => performance.now() >= start + ms, {
            start: view.atMs,
            ms: capture ? 650 : 160,
          })
          await press('Enter', 'confirm the displayed cave victory settlement')
        } else await page.waitForTimeout(45)
      }
    }
    await Promise.all([driver, settle()])
  }
}
