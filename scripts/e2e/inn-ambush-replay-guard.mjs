import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { tsImport } from 'tsx/esm/api'
import { bossObserver } from './boss-entrances/observe.mjs'
import { repoRoot, runBrowserJourney, sha256 } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { pressRecordedKey } from './input-ledger.mjs'

assert.equal(process.argv.length, 2, 'usage: node scripts/e2e/inn-ambush-replay-guard.mjs')
const context = 'inn-ambush-ordinary-reuse'
const scene = 's070'
const owner = 'e1382'
const team = 'team-19'
const species = ['enemy-495', 'enemy-485', 'enemy-495']
const roles = ['li-xiaoyao', 'zhao-linger']
const position = { col: 102, row: 40, height: 0 }
const sourcePaths = {
  events: 'data/extracted/events/all.json',
  objects: 'data/extracted/data/event-objects.json',
  teams: 'data/extracted/data/enemy-teams.json',
  scene: 'projects/pal/content/scenes/s070.json',
  map: 'projects/pal/content/maps/map-063.json',
  actors: 'projects/pal/content/actors.json',
  authorTeams: 'projects/pal/content/enemy-teams.json',
}
const readJson = async (path) => JSON.parse(await readFile(resolve(repoRoot, path), 'utf8'))

const [events, objects, teams, sceneDef, map, actorData, authorTeams] = await Promise.all(
  Object.values(sourcePaths).map(readJson),
)
assert.deepEqual(
  {
    range: objects.sceneRanges[70],
    ...Object.fromEntries(
      Object.entries(objects.eventObjects[1382]).filter(([key]) =>
        ['id', 'x', 'y', 'triggerLabel', 'autoLabel', 'triggerMode', 'sState'].includes(key),
      ),
    ),
  },
  {
    range: [1379, 1388],
    id: 1382,
    x: 1056,
    y: 1104,
    triggerLabel: 'L_41189',
    autoLabel: 'L_41099',
    triggerMode: 5,
    sState: 2,
  },
)
const { opcode, operands } = events.segments[0].commands[41189]
assert.deepEqual([opcode, operands], [7, [19, 41075, 41073]])
assert.deepEqual(
  teams.find(({ id }) => id === 19).enemyObjectIndexes,
  [495, 485, 495, 65535, 65535],
)
assert.deepEqual(authorTeams.find(({ id }) => id === team).slots, species)
const hostile = sceneDef.entities.find(({ id }) => id === owner)
assert.equal(hostile.hostile.enemyTeamId, team)
assert.deepEqual(hostile.pos, { col: 102, row: 36, height: 0 })
assert.equal(sceneDef.mapId, 'map-063')
const { buildWorld, validateActors } = await tsImport(
  '../../packages/content/src/index.ts',
  import.meta.url,
)
const { buildCurrentSavePayload } = await tsImport(
  '../../packages/reforge/src/save/ops.ts',
  import.meta.url,
)
const { isBlockedAt } = await tsImport('../../packages/reforge/src/collision.ts', import.meta.url)
assert.equal(isBlockedAt(map, position), false)
const actors = validateActors(actorData.filter(({ id }) => roles.includes(id)))
const world = buildWorld(
  {
    party: roles,
    money: 0,
    inventory: [],
    seedStats: { 'zhao-linger': { hp: 240, mp: 240 } },
  },
  Object.fromEntries(actors.map((actor) => [actor.id, actor])),
)
const save = buildCurrentSavePayload(world, { sceneId: scene, pos: position, facing: 'up' }, 'pal')

function installReplayObservation() {
  let active = false
  globalThis.__innAmbushReplay = {
    contact(sceneId, owner, team, position, enemyPosition) {
      active = true
      globalThis.__defeat.reforgeContact(sceneId, owner, position)
      globalThis.__defeat.event('ordinary-hostile-contact', {
        sceneId,
        owner,
        team,
        position: { ...position },
        enemyPosition: { ...enemyPosition },
      })
    },
    dialogueDrawn(slots) {
      if (!active) return
      for (const slot of slots) {
        // A configured slot has null text until it draws. Its first painted
        // frame can already show a portrait or name before the first letter.
        if (slot.visibleText === null) continue
        if (!slot.visibleText.trim() && !slot.portraitAsset && !slot.speaker) continue
        globalThis.__defeat.eventOnce('ordinary-battle-dialogue-drawn', {
          slot: slot.slot,
          ids: slot.pageTextIds,
          text: slot.visibleText,
          portrait: slot.portraitAsset,
          speaker: slot.speaker,
          phase: slot.phase,
        })
      }
    },
  }
}

const ordinaryAction = (event) =>
  event.kind === 'action' &&
  event.turn === 1 &&
  event.action.side === 'enemy' &&
  event.action.idx === 1 &&
  ['attack', 'cast'].includes(event.action.kind)
const dialogueDraw = (event) => event.kind === 'ordinary-battle-dialogue-drawn'
const commandMenu = (event) => event.kind === 'command-menu-drawn'

function leaderActionWindow(events) {
  const leader = events.find(ordinaryAction)
  if (!leader) return
  // The second party member also occupies slot 1. A pose from either
  // defender or a later attack cannot vouch for this enemy action.
  const next = events.find(
    (event) =>
      event.order > leader.order &&
      (event.kind === 'action' ||
        (event.kind === 'boss-frame' && event.slot === leader.action.idx && event.active)),
  )
  if (next) return { leader, next }
}

await runBrowserJourney({
  name: 'reforge-022-inn-ambush-replay-guard',
  packageName: '@type-pal/reforge',
  traceConfig: 'scripts/e2e/inn-ambush-replay-guard.config.mts',
  environment: {
    VITE_PROJECT_ID: 'pal',
    Q2_DEFEAT_ENGINE: 'reforge',
    Q2_BOSS_FOREGROUND: '0',
    Q2_BOSS_ITEM_ENTRANCE: '0',
    Q2_BOSS_COURTYARD: '0',
    Q2_BOSS_FINALE: '0',
  },
  sources: [
    ...Object.values(sourcePaths),
    'projects/pal/manifest.json',
    'projects/pal/assets/index.json',
    ...['enemies', 'battle-fields', 'locale', 'skills', 'items', 'shared-scripts', 'sprites'].map(
      (name) => `projects/pal/content/${name}.json`,
    ),
  ],
  arguments: ['--headless'],
  viewport: { width: 960, height: 720 },
  journeyTimeoutMs: 110_000,
  initScripts: [
    installCommittedRoutePlayback,
    bossObserver({ engine: 'reforge', scene, gameScene: 71, owner, seed: 4 }),
    installReplayObservation,
  ],
  async journey({ newPage, baseURL, report, out, until }) {
    const page = await newPage(context)
    report.inputFixture = {
      kind: 'canonical-world-save-fixture',
      scope: 'An ordinary caller with Zhao Linger present to expose the inherited story dialogue',
      scene,
      owner,
      team,
      originalEntry: 41189,
      party: roles,
      position,
      ...(await writeEvidenceArtifact(out, 'input.json', save)),
    }
    const fixture = '__inn-ambush-ordinary-reuse.json'
    await page.route(`**/${fixture}`, (route) => route.fulfill({ json: save }))
    await page.goto(`${baseURL}/?e2e-load=%2F${fixture}`)
    const read = () => page.evaluate(() => globalThis.__defeat.read())
    const trace = () => page.evaluate(() => globalThis.__defeat.trace())
    const press = (key, phase) =>
      pressRecordedKey({
        keyboard: page.keyboard,
        action: { context, key, phase },
        record: (entry) => report.actions.push(entry),
      })
    const initial = await until(
      read,
      ({ state }) => state?.scene === scene && state.ready && state.checkpoint === 'loaded',
      'ordinary encounter checkpoint loaded with world control',
    )
    assert.deepEqual(initial.state.position, [position.col, position.row, position.height])
    assert.deepEqual(
      initial.state.party.map(({ id }) => id),
      roles,
    )
    const readback = await page.evaluate(() => globalThis.__tpE2e.dumpSave())
    assert.deepEqual(readback.position, save.position)
    assert.deepEqual(JSON.parse(JSON.stringify(readback.world.party)), save.world.party)
    report.readback = await writeEvidenceArtifact(out, 'readback.json', readback)
    const opening = await until(
      trace,
      ({ events }) => events.some(dialogueDraw) || events.some(commandMenu),
      'ordinary battle first actual menu or unexpected drawn dialogue',
    )
    const contacts = opening.events.filter(({ kind }) => kind === 'ordinary-hostile-contact')
    const prepared = opening.events.find(({ kind }) => kind === 'prepared')
    report.opening = {
      contact: contacts[0],
      prepared,
      firstDialog: opening.events.find(dialogueDraw) ?? null,
    }
    if (report.opening.firstDialog) {
      report.trace = await writeEvidenceArtifact(out, 'trace.json', opening)
      assert.fail(
        `The ordinary encounter drew a story dialogue: ${report.opening.firstDialog.ids.join(', ')}`,
      )
    }
    assert.deepEqual(
      contacts.map(({ sceneId, owner, team }) => [sceneId, owner, team]),
      [[scene, owner, team]],
    )
    assert(prepared && contacts[0].order < prepared.order, 'ordinary encounter was not prepared')
    assert.deepEqual([prepared.team, prepared.boss, prepared.auto], [team, false, false])
    assert.deepEqual(
      prepared.players.map(({ roleId }) => roleId),
      roles,
    )
    const visible = await read()
    assert.deepEqual(
      visible.state.battle.slots.map(({ id }) => id),
      species,
    )
    const firstMenu = opening.events.find(commandMenu)
    assert.equal(firstMenu.turn, 1)
    const menu = await page.screenshot({ path: resolve(out, 'first-menu.png') })
    report.firstMenu = {
      event: firstMenu,
      path: 'first-menu.png',
      sha256: sha256(menu),
    }
    for (const [slot, role] of roles.entries()) {
      await until(
        () =>
          page.evaluate(() => {
            const battle = globalThis.__rfBattle
            return battle?.state.players[battle.nextSelecting()]?.roleId
          }),
        (selected) => selected === role,
        `ordinary battle selected ${role}`,
      )
      await press('KeyD', 'round-one-defend')
      await until(
        trace,
        ({ events }) => events.some((event) => event.kind === 'command' && event.slot === slot),
        `ordinary battle committed slot ${slot} command`,
      )
    }
    const played = await until(
      trace,
      ({ events }) => leaderActionWindow(events),
      'reused enemy resolved and drew its normal first round action',
    )
    report.trace = await writeEvidenceArtifact(out, 'trace.json', played)
    assert.deepEqual(played.errors, [])
    assert.equal(played.overflow, false)
    assert.equal(
      played.events.some(dialogueDraw),
      false,
      'ordinary battle replayed scripted dialogue',
    )
    assert.deepEqual(
      played.events
        .filter(({ kind }) => kind === 'command')
        .map(({ slot, turn, action }) => [slot, turn, action.kind]),
      [
        [0, 1, 'defend'],
        [1, 1, 'defend'],
      ],
    )
    const { leader, next } = leaderActionWindow(played.events)
    assert.equal(next.kind, 'boss-frame', 'next action began before the leader was drawn')
    assert.deepEqual(
      next.active,
      {
        turn: leader.turn,
        side: leader.action.side,
        slot: leader.action.idx,
        kind: leader.action.kind,
        target: leader.action.targetPlayerIdx ?? leader.action.targetEnemyIdx ?? null,
      },
      'leader draw does not belong to the ordinary enemy action',
    )
    report.ordinaryAction = leader
  },
})
