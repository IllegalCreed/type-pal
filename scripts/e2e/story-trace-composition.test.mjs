import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { register } from 'tsx/esm/api'

// Use the serve configurations' pre-transforms in their declared order. Several
// probes consume code emitted by an earlier plugin, before Vite strips the types.
async function instrument(plugins, source, id) {
  let code = source
  for (const plugin of plugins) {
    if (!plugin.transform) continue
    assert.equal(plugin.enforce, 'pre', plugin.name)
    const result = await plugin.transform(code, id, { ssr: false })
    if (result != null) code = typeof result === 'string' ? result : result.code
  }
  return code
}

async function checkHost(config, file, observations) {
  const id = fileURLToPath(new URL(`../../packages/${file}`, import.meta.url))
  const source = await readFile(id, 'utf8')
  const normal = await instrument(config.plugins, source, id)
  for (const observation of observations)
    assert.equal(normal.split(observation).length - 1, 1, `${file} must supply one ${observation}`)
  const versioned = await instrument(config.plugins, source, `${id}?v=43cf5115`)
  assert.ok(versioned === normal, `versioned ${file} lost or changed instrumentation`)
  const other = fileURLToPath(new URL(`../../../other/packages/${file}`, import.meta.url))
  const foreign = await instrument(config.plugins, source, other)
  assert.ok(foreign === source, `instrumented another checkout's ${file}`)
  return normal
}

const main = 'reforge/src/main.ts'
const world = '__palacePresentation?.world('
const menu = '__observeRecoveryMenu ='
const film = ['__teachingFilm.takeDither()', '__teachingFilm?.takeDrawn()']

// Configs read their engine at module initialization. Share one isolated
// loader within each engine so its fragment and chapter use the same plugins.
for (const engine of ['game', 'reforge']) {
  describe(engine, () => {
    let loader
    const env = {
      CONTINUOUS_CHAPTER: '9',
      CONTINUOUS_CHAPTER_ENGINE: engine,
      Q2_DEFEAT_ENGINE: engine,
      ISLAND_RETURN_ENGINE: engine,
      INN_DOOR_RETURN_ENGINE: engine,
      SUZHOU_ARRIVAL_ENGINE: engine,
      Q2_BOSS_FOREGROUND: '0',
      E2E: '1',
    }
    const original = new Map()
    before(() => {
      for (const [key, value] of Object.entries(env)) {
        original.set(key, process.env[key])
        process.env[key] = value
      }
      loader = register({ namespace: `chapter-host-${engine}` })
    })
    after(async () => {
      for (const [key, value] of original) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      await loader?.unregister()
    })

    if (engine === 'reforge') {
      test('013 collects the use menu and the rendered world from the same host', async () => {
        const config = await loader.import('./inn-recovery-reforge.config.mts', import.meta.url)
        await checkHost(config.default, main, [menu, world, '__e2eSceneBoundary?.('])
      })
      test('016 attaches the film and dither to the presentation commit', async () => {
        const config = await loader.import(
          './jiu-jianxian-teaching-reforge.config.mts',
          import.meta.url,
        )
        await checkHost(config.default, main, [...film, world])
      })
      test('ordinary inn encounters observe dialogue without the gambling victory shortcut', async () => {
        const { default: ordinary } = await loader.import(
          './inn-ambush-replay-guard.config.mts',
          import.meta.url,
        )
        const { default: casino } = await loader.import(
          './suzhou-jinyuan.config.mts',
          import.meta.url,
        )
        const session = 'reforge/src/battle/battle-session.ts'
        const observed = await checkHost(ordinary, session, ['__innAmbushReplay?.dialogueDrawn('])
        assert.ok(!observed.includes('__innVictory'), 'ordinary encounter accepts a forced win')
        await checkHost(casino, session, [
          '__innVictory?.apply(',
          'this.pendingDeaths = s.enemies.flatMap(',
        ])
      })
    }

    for (const [route, owner] of [
      ['island-return', 'e207'],
      ['inn-door-return', 'e206'],
    ]) {
      test(`${route} binds escape and the actual battle dialogue input receiver`, async () => {
        const { default: config } = await loader.import(`./${route}.config.mts`, import.meta.url)
        const dialogue = '__openingCauseDialogueDraw?.('
        if (engine === 'game') {
          await checkHost(config, 'game/src/present/battle/present-battle.ts', [dialogue])
          await checkHost(config, 'game/src/shell/bootstrap.ts', ['__enemyEscape?.gameFrame('])
        } else {
          await checkHost(config, 'reforge/src/dialog/dialog-box.ts', [dialogue])
          await checkHost(config, main, [`lifecycleEntryFor("${owner}")`])
        }
      })
    }

    test('the forest and cave probes survive composition into the continuous chapter', async () => {
      const game = engine === 'game'
      const random = game ? 'game/src/core/event-system.ts' : 'reforge/src/script-project-core.ts'
      const wave = game ? 'game/src/present/screen-wave.ts' : 'reforge/src/screen-wave.ts'
      for (const entry of ['./miao-lava.config.mts', './suzhou-chapter.config.mts']) {
        const { default: config } = await loader.import(entry, import.meta.url)
        await checkHost(config, random, ["'wildlife-roll'"])
        await checkHost(config, wave, ['__baiheFieldEffects.wave ='])
      }
    })

    test('side stories observe the choice and the native blocked step on this engine', async () => {
      const { default: side } = await loader.import(
        `./side-stories/${engine}.config.mts`,
        import.meta.url,
      )
      const choice = '__sideStoryUi?.choice('
      const attempts = 'fenceAttempts.push('
      if (engine === 'game') {
        await checkHost(side, 'game/src/present/present.ts', [choice])
        await checkHost(side, 'game/src/core/scene-system.ts', [attempts])
      } else {
        await checkHost(side, main, [choice, attempts])
      }
    })

    test('Vite data imports cannot supply executable story or battle observations', async () => {
      const { default: chapter } = await loader.import(
        './continuous-chapter.config.mts',
        import.meta.url,
      )
      const file = engine === 'game' ? 'game/src/shell/bootstrap.ts' : main
      const id = fileURLToPath(new URL(`../../packages/${file}`, import.meta.url))
      const source = await readFile(id, 'utf8')
      const url = file.slice(engine.length)
      for (const [query, value] of [
        ['?raw', source],
        ['?v=43cf5115&url', url],
      ]) {
        const data = `export default ${JSON.stringify(value)}`
        const result = await instrument(chapter.plugins, data, id + query)
        assert.ok(result === data, `instrumented ${file}${query} as executable code`)
      }
    })

    test('the chapter keeps map, frame boundary and battle taps on their own hosts', async () => {
      const { default: chapter } = await loader.import(
        './continuous-chapter.config.mts',
        import.meta.url,
      )
      if (engine === 'reforge') {
        await checkHost(chapter, main, [
          world,
          menu,
          ...film,
          '__observeTravelMenu =',
          '__liveStoryMapIds?.set(assets.map, id)',
          '__chapterFrameParking',
          'trackHostile(encounterSignal,',
          '__readChapterDiagnosticHandoff =',
        ])
        await checkHost(chapter, 'reforge/src/audio/bgm.ts', ['__defeat?.music('])
        await checkHost(chapter, 'reforge/src/battle/battle-session.ts', [
          '__innVictory?.apply(',
          'if (offerVictory(',
        ])
      } else {
        await checkHost(chapter, 'game/src/shell/bootstrap.ts', [
          '__liveStoryMapIds?.set(sceneAssets.tilemap, sceneAssets.mapNum)',
          '__liveStoryMapIds?.set(replacement.tilemap, mapNum)',
        ])
        await checkHost(chapter, 'game/src/present/present.ts', [world])
        await checkHost(chapter, 'game/src/present/battle/present-battle.ts', [
          '__openingCauseDialogueDraw?.(',
        ])
        await checkHost(chapter, 'game/src/shell/main-loop.ts', ['__chapterFrameParking'])
        await checkHost(chapter, 'game/src/core/battle/battle-system.ts', [
          '__innVictory?.apply(',
          '__islandBattleVerification.apply(',
        ])
      }
    })
  })
}
