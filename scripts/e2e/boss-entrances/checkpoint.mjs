import assert from 'node:assert/strict'
import { tsImport } from 'tsx/esm/api'
import { toGamePixel } from '../battle-scripted-defeat-scenario.mjs'
import { sha256 } from '../browser-journey.mjs'
import { readBossPage } from './page-state.mjs'
import {
  battlePartyFor,
  gameScene,
  grid,
  growthPools,
  initialTrack,
  json,
  nativeMusic,
  observesForeground,
  partyFor,
  scenarios,
  statsFields,
} from './scenarios.mjs'

export function prepareCheckpoint(scenario, source, game) {
  const spec = scenarios[scenario]
  const { entrance, revisit } = spec
  const itemEntrance = spec.sceneRoute?.item
  const initialInventory = itemEntrance
    ? [{ itemId: itemEntrance.id, count: 1 }]
    : (spec.inventory ?? [])
  const checkpointScene = entrance?.scene ?? spec.sceneRoute?.checkpoint ?? spec.scene
  const checkpoint = entrance?.start ?? revisit?.checkpoint ?? spec.start
  const fieldMusic = initialTrack(spec)
  const approach = spec.approach ?? 'ArrowUp'
  const facing = (entrance?.key ?? revisit?.into.runs[0][0] ?? approach)
    .slice('Arrow'.length)
    .toLowerCase()
  const party = partyFor(spec)
  const battleParty = battlePartyFor(spec)
  const fixtureMembers = source.automatic
    ? [...new Map([...party, ...battleParty].map((member) => [member.roleId, member])).values()]
    : battleParty.length > party.length
      ? battleParty
      : party
  const hasReserve = fixtureMembers.length > party.length
  const stagedMembers = source.automatic ? party : fixtureMembers
  const roles = fixtureMembers.map(({ role }) => role)
  const nativeRoles = fixtureMembers.map(({ roleId }) => roleId)
  const initialOwner = Number(spec.owner.slice(1))
  const query = {
    game,
    roles,
    nativeRoles,
    initialOwner,
    readsSkills: Boolean(spec.learned),
    readsItems: Boolean(spec.inventory?.length),
    settlementDwellMs: spec.settlementDwellMs,
    victoryFade: Boolean(source.tower),
    gateId: source.tian?.gateId,
    activation: spec.world.activates,
  }
  const read = (page) => page.evaluate(readBossPage, query)
  return {
    checkpoint,
    checkpointScene,
    fieldMusic,
    party,
    initialInventory,
    approach,
    read,
    makeGameFixture,
    makeReforgeFixture,
    restoreGame,
  }

  async function dismissGameBoot(page) {
    const reject = page.getByRole('button', { name: '拒绝', exact: true })
    if (await reject.isVisible()) await reject.click()
    const loading = page.locator('#boot-loading-enter-btn')
    if (await loading.isVisible()) await loading.click()
    const start = page.getByText('点击屏幕开始 / Click to start', { exact: true })
    if (await start.isVisible()) await start.click()
  }

  async function makeGameFixture(page, baseURL, until) {
    await page.goto(
      `${baseURL}/?skip-intro=1&dev-scene=${gameScene({ scene: checkpointScene }) - 1}`,
    )
    await until(
      async () => {
        await dismissGameBoot(page)
        return read(page)
      },
      ({ state } = {}) => state?.scene === checkpointScene && state.ready,
      'Game canonical scene',
      60_000,
    )
    const { canonical, staged } = await page.evaluate(
      async (preparation) => {
        const { serializeSave } = await import('/src/tools/save-io.ts')
        const world = globalThis.__tpgs
        const canonical = serializeSave(world)
        if (!preparation) return { canonical, staged: canonical }
        const { removeEquipmentEffect } = await import('/src/core/equipment-state.ts')
        for (const id of preparation) {
          for (const [slot, row] of world.PlayerRolesRuntime.rgwEquipment.entries()) {
            removeEquipmentEffect(world, id, slot)
            row[id] = 0
          }
        }
        return { canonical, staged: serializeSave(world) }
      },
      spec.party === 'city' ||
        spec.party === 'tomb' ||
        source.gai ||
        source.route ||
        source.serial ||
        source.finale ||
        revisit ||
        source.wood ||
        source.phoenix ||
        source.qilin
        ? stagedMembers.map(({ roleId }) => roleId)
        : null,
    )
    const payload = JSON.parse(staged)
    const gs = payload.gs
    assert.equal(gs.wNumScene, gameScene({ scene: checkpointScene }))
    for (const table of entrance ? [gs.allEventObjects] : [gs.npcs, gs.allEventObjects]) {
      const actor = table.find(({ id }) => id === initialOwner)
      assert.deepEqual([actor.x, actor.y, actor.sState, actor.triggerMode], spec.disk.owner)
      if (!source.setup && !itemEntrance)
        assert.equal(actor.triggerLabel, `L_${spec.disk.firstVisit ?? spec.disk.entry}`)
      for (const [id, state] of Object.entries(itemEntrance?.states ?? {})) {
        const placed = table.find(({ id: number }) => `e${number}` === id)
        assert(placed, `missing predecessor actor ${id}`)
        placed.sState = state
        if (itemEntrance.frames[id] !== undefined) {
          placed.facing = 'down'
          placed.scriptedFrame = itemEntrance.frames[id]
        }
      }
      for (const [id, prepared] of Object.entries(source.setup ?? {})) {
        const npc = table.find(({ id: number }) => `e${number}` === id)
        assert(npc, `missing original predecessor actor ${id}`)
        npc.sState = prepared.state
        if (prepared.triggerIp === undefined) continue
        Object.assign(npc, {
          x: prepared.x,
          y: prepared.y,
          facing: prepared.facing,
          scriptedFrame: prepared.frame,
          currentFrameNum: 0,
          triggerMode: prepared.triggerMode,
          triggerLabel: `L_${prepared.triggerIp}`,
        })
        if (prepared.autoIp) npc.autoLabel = `L_${prepared.autoIp}`
        else delete npc.autoLabel
      }
      for (const [id, state] of Object.entries(source.preludeStates)) {
        const activated = table.find(({ id: objectId }) => `e${objectId}` === id)
        assert.equal(activated?.sState, source.preludeBefore[id], `predecessor input for ${id}`)
        activated.sState = state
      }
    }
    if (revisit) {
      gs.sceneOnEnterIp[gameScene({ scene: revisit.scene })] = revisit.hookIp
      const departed = gs.allEventObjects.find(({ id }) => id === 1846)
      assert.equal(departed.triggerLabel, 'L_21296')
      departed.sState = 0
    }
    if (spec.sceneRoute?.predecessor) {
      const [visit] = spec.sceneRoute.visits
      gs.sceneOnEnterIp[gameScene(visit)] = visit.start
    }
    const [x, y] = toGamePixel(checkpoint)
    gs.party = { x, y, facing }
    gs.camera = { x: x - 160, y: y - 112 }
    const [xx, yy] = toGamePixel(entrance?.contact ?? source.toad?.steps.into[0].to ?? spec.contact)
    gs.trail = Array.from({ length: 5 }, (_, i) => ({
      x: x - (xx - x) * i,
      y: y - (yy - y) * i,
      dir: facing,
    }))
    gs.partyMembers = party.map(({ roleId }) => roleId)
    for (const member of stagedMembers) {
      const id = member.roleId
      for (const [name, field] of Object.entries(statsFields))
        gs.PlayerRolesRuntime[field][id] = member[name]
      for (const row of gs.PlayerRolesRuntime.rgwEquipment) row[id] = 0
      for (const [slot, row] of gs.PlayerRolesRuntime.rgwMagic.entries())
        row[id] = Number(spec.learned?.[member.role]?.[slot] ?? 0)
      gs.Exp.rgPrimaryExp[id] = { wExp: 0, wLevel: member.level, wCount: 0 }
      for (const pool of Object.values(growthPools))
        assert.deepEqual(gs.Exp[pool][id], { wExp: 0, wLevel: source.hiddenLevels[id], wCount: 0 })
    }
    gs.inventory = initialInventory.map(({ itemId, count }) => ({ itemId: Number(itemId), count }))
    if (source.lingerAppearance) {
      const { portrait, sprite, fighter } = source.lingerAppearance.native
      gs.PlayerRolesRuntime.rgwAvatar[1] = portrait
      gs.PlayerRolesRuntime.rgwSpriteNum[1] = sprite
      gs.PlayerRolesRuntime.rgwSpriteNumInBattle[1] = fighter
    }
    gs.dwCash = 0
    gs.wNumMusic = fieldMusic
    if (spec.prelude?.night !== undefined) gs.nightPalette = true
    if (spec.party === 'tomb') gs.PlayerRolesRuntime.rgwEquipment[5][1] = 274
    if (spec.accessory)
      gs.PlayerRolesRuntime.rgwEquipment[5][party[0].roleId] = Number(spec.accessory)
    if (spec.prelude?.completedAt !== undefined)
      gs.sceneOnEnterIp[gs.wNumScene] = spec.prelude.completedAt + 1
    if (source.preludeWave) {
      gs.wScreenWave = source.preludeWave.level
      gs.sWaveProgression = source.preludeWave.progression
    }
    if (source.preludePartyLayer !== undefined)
      assert.equal(gs.wLayer, source.preludePartyLayer * 8)
    if (observesForeground(spec)) gs.partyScriptedFrame = {}
    if (spec.disk.music !== undefined && scenario === 'yueru-outside')
      gs.wNumBattleMusic = spec.music
    if (source.tower || source.tian || scenario === 'thief-courtyard') {
      gs.wNumBattleField = spec.field
      gs.wNumBattleMusic = spec.music
    }
    if (scenario === 'fox') {
      const snake = gs.allEventObjects.find(({ id }) => id === 671)
      assert.equal(snake.triggerLabel, 'L_9472')
      snake.triggerResume = { ip: 9495 }
      snake.triggerMode = 2
      snake.facing = 'down'
      snake.scriptedFrame = 1
    }
    return { payload, bootSHA: sha256(canonical) }
  }

  async function makeReforgeFixture() {
    const { applySetParty, buildWorld, validateActors } = await tsImport(
      '../../../packages/content/src/index.ts',
      import.meta.url,
    )
    const { buildCurrentSavePayload } = await tsImport(
      '../../../packages/reforge/src/save/ops.ts',
      import.meta.url,
    )
    const actors = validateActors(
      (await json('projects/pal/content/actors.json')).filter(({ id }) => roles.includes(id)),
    )
    const actorsById = Object.fromEntries(actors.map((actor) => [actor.id, actor]))
    const world = buildWorld({ party: roles, money: 0, inventory: initialInventory }, actorsById)
    for (const [i, { role, roleId, ...stats }] of fixtureMembers.entries()) {
      if (!stagedMembers.some((member) => member.roleId === roleId)) continue
      Object.assign(world.party[i], stats, {
        equipment:
          spec.party === 'tomb' && roleId === 1
            ? { accessory: '274' }
            : spec.accessory && roleId === party[0].roleId
              ? { accessory: spec.accessory }
              : {},
        hiddenExp: Object.fromEntries(
          Object.keys(growthPools).map((name) => [
            name,
            { level: source.hiddenLevels[roleId], exp: 0 },
          ]),
        ),
      })
      world.learnedSkills[role] = spec.learned?.[role] ?? []
    }
    if (hasReserve)
      applySetParty(
        world,
        party.map(({ role }) => role),
        actorsById,
      )
    world.audio = { currentMusic: nativeMusic(fieldMusic) }
    if (source.lingerAppearance) {
      const linger = [...world.party, ...(world.reserve ?? [])].find(
        ({ template }) => template === 'zhao-linger',
      )
      assert(linger, 'the equipped princess must travel with the party to the altar')
      linger.appearance = source.lingerAppearance.authored
    }
    if (spec.prelude?.night !== undefined) world.ambience = 'night'
    if (spec.prelude) {
      world.script.entityState[spec.scene] = source.preludeStates
    }
    if (itemEntrance) {
      world.script.entityState[checkpointScene] = itemEntrance.states
      const scene = await json(`projects/pal/content/scenes/${checkpointScene}.json`)
      world.script.entityPos ??= {}
      world.script.entityPos[checkpointScene] = Object.fromEntries(
        Object.keys(itemEntrance.frames).map((id) => {
          const entity = scene.entities.find((entry) => entry.id === id)
          assert(entity?.pos, `missing position for placed pearl ${id}`)
          return [id, entity.pos]
        }),
      )
    }
    if (spec.prelude?.completedAt !== undefined) {
      world.script.behaviors.scenes = {
        [spec.scene]: {
          onEnter: {
            cursor: {
              hook: 'default',
              at: spec.prelude.resumeStage
                ? { kind: 'stage', stage: spec.prelude.resumeStage }
                : { kind: 'completed' },
            },
          },
        },
      }
    }
    if (source.preludeWave) {
      world.script.vars['sys:screenWave'] = source.preludeWave.level
      world.script.vars['sys:waveProgression'] = source.preludeWave.progression
    }
    if (source.preludePartyLayer !== undefined)
      world.script.vars['sys:partyLayer'] = source.preludePartyLayer
    if (revisit) {
      world.script.behaviors.scenes = {
        [revisit.scene]: { onEnter: { selection: { kind: 'use', value: revisit.hook } } },
      }
      world.script.entityState[revisit.scene] = { e1846: 0 }
    }
    if (spec.sceneRoute?.predecessor) {
      const [visit] = spec.sceneRoute.visits
      world.script.behaviors.scenes = {
        [visit.scene]: { onEnter: { selection: { kind: 'use', value: visit.variant } } },
      }
    }
    if (source.setup) {
      world.script.entityState[spec.scene] = {}
      world.script.entityPos ??= {}
      world.script.entityPos[spec.scene] = {}
      world.script.behaviors.entities = { [spec.scene]: {} }
      for (const [id, prepared] of Object.entries(source.setup)) {
        world.script.entityState[spec.scene][id] = prepared.state
        if (!prepared.pos) continue
        world.script.entityPos[spec.scene][id] = prepared.pos
        world.script.behaviors.entities[spec.scene][id] = {
          trigger: { selection: { kind: 'use', value: prepared.triggerVariant } },
          triggerActivation: prepared.activation,
          auto: { selection: prepared.auto },
        }
      }
      if (source.inn.setupHook) {
        world.script.behaviors.scenes = {
          [spec.scene]: { onEnter: { selection: { kind: 'use', value: source.inn.setupHook } } },
        }
      }
    }
    if (scenario === 'fox') {
      world.script.behaviors.entities = {
        s041: {
          e671: {
            triggerActivation: { kind: 'use', value: { on: 'interact', range: 2 } },
            trigger: {
              cursor: { behavior: 'default', at: { kind: 'stage', stage: 'legacy-002' } },
            },
          },
        },
      }
    }
    const sceneRuntime = itemEntrance
      ? {
          [checkpointScene]: {
            entities: Object.fromEntries(
              Object.entries(itemEntrance.frames).map(([id, fixedFrame]) => [
                id,
                { facing: 'down', fixedFrame, motion: {} },
              ]),
            ),
            automatic: {},
            chaseClaims: [],
            actions: [],
          },
        }
      : undefined
    return {
      payload: buildCurrentSavePayload(
        world,
        { sceneId: checkpointScene, pos: grid(checkpoint), facing },
        'pal',
        sceneRuntime,
      ),
    }
  }

  async function restoreGame(page, baseURL, until, press, payload) {
    await page.goto(baseURL)
    await until(
      async () => {
        await dismissGameBoot(page)
        const video = await page.evaluate(() => document.querySelector('video')?.currentSrc)
        if (video) {
          await press('Enter', 'restore')
          await until(
            () => page.evaluate(() => document.querySelector('video')?.currentSrc),
            (current) => current !== video,
            'close title film',
          )
        }
        return read(page)
      },
      (view) => view?.state?.menu?.kind === 'opening',
      'Game title menu',
      60_000,
    )
    const readback = await page.evaluate(async (saved) => {
      const { Save } = await import('/src/core/save/api.ts')
      const { parseImportedSave, serializeSave } = await import('/src/tools/save-io.ts')
      if ((await Save.listSlots()).length !== 0) throw new Error('fixture slot is occupied')
      await Save.saveSlot(1, parseImportedSave(saved))
      return serializeSave(await Save.loadSlot(1))
    }, JSON.stringify(payload))
    assert.deepEqual(JSON.parse(readback), payload, 'Game canonical save readback')
    await press('ArrowDown', 'restore')
    await until(
      () => read(page),
      (view) => view?.state?.menu?.cursor === 1,
      'select 旧的回忆',
    )
    await press('Enter', 'restore')
    await until(
      () => read(page),
      (view) => view?.state?.menu?.kind === 'save-slot',
      'select slot 1',
    )
    await press('Enter', 'restore')
    return sha256(`${readback}\n`)
  }
}
