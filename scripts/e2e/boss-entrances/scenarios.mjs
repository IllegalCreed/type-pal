import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { readFireQilinSources } from './fire-qilin-presentation.mjs'
import { readGaiLuojiaoSources } from './gai-luojiao-presentation.mjs'
import { readGoldenToadSources } from './golden-toad-presentation.mjs'
import { readInnBattleDialogue, readInnFrames, readInnPredecessor } from './inn-sources.mjs'
import { readPhoenixSources } from './phoenix-presentation.mjs'
import { readPoisonLadySources } from './poison-lady-presentation.mjs'
import { readRingOpening } from './ring-opening-presentation.mjs'
import { gameScene, grid, gridFromDisk } from './scene-geometry.mjs'
import { readSerialBattles } from './serial-battles.mjs'
import { readStoneElderAutoPresentation } from './stone-elder-auto-presentation.mjs'
import { readStoneElderSources } from './stone-elder-presentation.mjs'
import { readTowerMingSources } from './tower-ming-presentation.mjs'
import { readWoodTaoistSources } from './wood-taoist-presentation.mjs'

export { scenarios } from './scenario-catalog.mjs'
export { gameScene, grid }

const fieldMusic = 78

const musicId = (track) => String(track).padStart(3, '0')
export const nativeMusic = (track) => `music.pal.${musicId(track)}`
export const initialTrack = (spec) => spec.mapMusic?.track ?? fieldMusic
export const returnTrack = (spec) => spec.world.music?.track ?? initialTrack(spec)
export const returnedPosition = (spec) => spec.world.returned ?? spec.contact
export const departingPosition = (spec) => spec.world.departure ?? spec.start
export const battleOperands = (spec) => [spec.team, spec.disk.loss ?? 41075, spec.disk.flee ?? 0]
export const isBossBattle = (spec) => battleOperands(spec)[2] === 0
export const observesForeground = (spec) =>
  spec.serial !== undefined ||
  spec.prelude !== undefined ||
  spec.revisit !== undefined ||
  spec.sceneRoute?.checkpoint !== undefined ||
  spec.world.join !== undefined ||
  spec.world.handoff !== undefined ||
  spec.world.finale !== undefined ||
  spec.world.scriptedReturn !== undefined ||
  spec.disk.victory !== undefined ||
  spec.disk.termination !== undefined

const party = [
  {
    role: 'li-xiaoyao',
    roleId: 0,
    level: 35,
    hp: 730,
    maxHP: 730,
    mp: 100,
    maxMP: 100,
    attack: 660,
    defense: 170,
    speed: 210,
    magicAttack: 65,
    luck: 32,
  },
  {
    role: 'lin-yueru',
    roleId: 2,
    level: 35,
    hp: 690,
    maxHP: 690,
    mp: 90,
    maxMP: 90,
    attack: 535,
    defense: 165,
    speed: 190,
    magicAttack: 60,
    luck: 32,
  },
]

const cityParty = [party[0], { ...party[1], role: 'zhao-linger', roleId: 1 }]
const fullParty = [...cityParty, party[1]]
const mingParty = [
  { ...fullParty[0], hp: 2800, maxHP: 2800, attack: 990 },
  { ...fullParty[1], hp: 2800, maxHP: 2800, attack: 940 },
  { ...fullParty[2], hp: 2800, maxHP: 2800, attack: 910 },
]
const mingOpeningParty = [mingParty[0], mingParty[2]]
const taoyuanParty = [
  { ...party[0], hp: 990, maxHP: 990, mp: 220, maxMP: 220, defense: 350 },
  {
    ...party[1],
    role: 'anu',
    roleId: 4,
    hp: 970,
    maxHP: 970,
    mp: 410,
    maxMP: 410,
    attack: 360,
    magicAttack: 420,
    defense: 330,
  },
]
const southernParty = [taoyuanParty[0], cityParty[1], taoyuanParty[1]].map((member) => ({
  ...member,
  hp: 1600,
  maxHP: 1600,
  attack: 1120 - member.roleId * 55,
  defense: 390,
}))
export function partyFor(spec) {
  const formations = {
    xiaoyao: [party[0]],
    'xiaoyao-protected': [{ ...party[0], defense: 350 }],
    city: cityParty,
    tomb: fullParty,
    ming: mingOpeningParty,
    taoyuan: taoyuanParty,
    'anu-led': [taoyuanParty[1], taoyuanParty[0]],
    shangshu: [party[1], party[0]],
    'dali-altar': [cityParty[1], taoyuanParty[0], taoyuanParty[1]].map((member) => ({
      ...member,
      hp: 1950,
      maxHP: 1950,
      attack: 1020 - member.roleId * 60,
    })),
    'southern-palace': [southernParty[1], southernParty[0], southernParty[2]],
    'baiyue-finale': southernParty.slice(0, 1),
  }
  if (spec.party !== undefined) {
    assert(Object.hasOwn(formations, spec.party), `unknown boss party: ${spec.party}`)
  }
  const members = spec.party === undefined ? party : formations[spec.party]
  return spec.initialHP === undefined
    ? members
    : members.map((member) => ({ ...member, hp: spec.initialHP }))
}
export function battlePartyFor(spec) {
  if (spec.party === 'ming') return mingParty
  if (spec.world.finale) return southernParty
  if (spec.automatic) return spec.automatic.members
  const members = partyFor(spec)
  if (typeof spec.solo === 'string') return members.filter(({ role }) => role === spec.solo)
  return spec.solo ? members.slice(0, 1) : members
}

export const statsFields = {
  level: 'rgwLevel',
  hp: 'rgwHP',
  maxHP: 'rgwMaxHP',
  mp: 'rgwMP',
  maxMP: 'rgwMaxMP',
  attack: 'rgwAttackStrength',
  defense: 'rgwDefense',
  speed: 'rgwDexterity',
  magicAttack: 'rgwMagicStrength',
  luck: 'rgwFleeRate',
}

export const growthPools = {
  maxHP: 'rgHealthExp',
  maxMP: 'rgMagicExp',
  attack: 'rgAttackExp',
  magicAttack: 'rgMagicPowerExp',
  defense: 'rgDefenseExp',
  speed: 'rgDexterityExp',
  luck: 'rgFleeExp',
}

const projectFile = (path) => new URL(`../../../${path}`, import.meta.url)
export const json = async (path) => JSON.parse(await readFile(projectFile(path), 'utf8'))
export function entranceSteps({ entrance }) {
  if (!entrance) return []
  const directions = {
    '-1,0': 'ArrowLeft',
    '1,0': 'ArrowRight',
    '0,-1': 'ArrowUp',
    '0,1': 'ArrowDown',
  }
  return entrance.walk.map((to, i) => {
    const from = i === 0 ? entrance.landing : entrance.walk[i - 1]
    const key = directions[[to[0] - from[0], to[1] - from[1]].join()]
    assert(key && to[2] === from[2], `non-cardinal entrance step ${from} → ${to}`)
    return { key, from, to }
  })
}

export async function readSources(spec) {
  const sceneNumber = gameScene(spec) - 1
  const mapMusic = spec.mapMusic ?? { scene: 's044', ip: 9673, track: fieldMusic }
  const checkpoint = spec.sceneRoute?.checkpoint
  const routePredecessor = spec.sceneRoute?.predecessor
  const itemEntrance = spec.sceneRoute?.item
  const finale = spec.world.finale
  const activation = spec.world.activates
  const files = {
    ...(checkpoint && {
      diskCheckpoint: `data/extracted/data/scene/${Number(checkpoint.slice(1))}.json`,
      checkpointScene: `projects/pal/content/scenes/${checkpoint}.json`,
    }),
    ...(routePredecessor && {
      routePredecessor: `projects/pal/content/scenes/${routePredecessor.scene}.json`,
    }),
    gameScene: `data/extracted/data/scene/${sceneNumber}.json`,
    commands: 'data/extracted/events/all.json',
    musicScene: `data/extracted/data/scene/${Number(mapMusic.scene.slice(1))}.json`,
    canonicalMusicScene: `projects/pal/content/scenes/${mapMusic.scene}.json`,
    ...(spec.mapMusic ? {} : { canonicalMaze: 'projects/pal/content/scenes/s046.json' }),
    actors: 'data/extracted/data/player-roles.json',
    ...(spec.learned ? { skills: 'projects/pal/content/skills.json' } : {}),
    enemies: 'data/extracted/data/enemies.json',
    objects: 'data/extracted/data/enemy-objects.json',
    teams: 'data/extracted/data/enemy-teams.json',
    rfScene: `projects/pal/content/scenes/${spec.scene}.json`,
    rfTeams: 'projects/pal/content/enemy-teams.json',
    ...Object.fromEntries(
      (spec.sceneRoute?.visits ?? []).flatMap(({ scene, owner }) => [
        [scene, `projects/pal/content/scenes/${scene}.json`],
        ...(owner || itemEntrance
          ? [[`disk-${scene}`, `data/extracted/data/scene/${Number(scene.slice(1))}.json`]]
          : []),
      ]),
    ),
    ...(spec.entrance || spec.sceneRoute?.visits.some(({ arrivalHook }) => arrivalHook)
      ? { sharedScripts: 'projects/pal/content/shared-scripts.json' }
      : {}),
    ...(spec.disk.termination !== undefined || spec.sceneRoute
      ? { rfEnemies: 'projects/pal/content/enemies.json' }
      : {}),
    ...(itemEntrance && {
      diskItems: 'data/extracted/data/items.json',
      rfItems: 'projects/pal/content/items.json',
    }),
    ...((itemEntrance || finale) && { rainFrames: 'data/extracted/data/rng-frames.json' }),
    ...(spec.id === 'stone-elder-auto' && { returnPalette: 'data/extracted/data/palette/0.json' }),
    ...((finale || spec.serial) && { relicsScene: 'projects/pal/content/scenes/s233.json' }),
    ...(finale && { levelUpExp: 'data/extracted/data/level-up-exp.json' }),
    ...(spec.predecessor
      ? { predecessor: `projects/pal/content/scenes/${spec.predecessor.scene}.json` }
      : {}),
    ...(spec.prelude?.source && {
      preludeScene: `projects/pal/content/scenes/${spec.prelude.source}.json`,
    }),
    ...(spec.revisit
      ? {
          revisitScene: `projects/pal/content/scenes/${spec.revisit.scene}.json`,
          diskRevisitScene: `data/extracted/data/scene/${Number(spec.revisit.scene.slice(1))}.json`,
        }
      : {}),
    ...(observesForeground(spec) ? { sprites: 'projects/pal/content/sprites.json' } : {}),
    ...(spec.world.handoff
      ? {
          handoffScene: `projects/pal/content/scenes/${spec.world.handoff.scene}.json`,
          diskHandoffScene: `data/extracted/data/scene/${Number(spec.world.handoff.scene.slice(1))}.json`,
        }
      : {}),
    ...(activation && {
      activationScene: `projects/pal/content/scenes/${activation.scene}.json`,
      diskActivationScene: `data/extracted/data/scene/${Number(activation.scene.slice(1))}.json`,
    }),
    locale: 'projects/pal/content/locale.json',
  }
  // A route may use the same scene for both music and contact. Read that file once per run.
  const inputs = new Map([...new Set(Object.values(files))].map((path) => [path, json(path)]))
  const data = Object.fromEntries(
    await Promise.all(
      Object.entries(files).map(async ([kind, path]) => [kind, await inputs.get(path)]),
    ),
  )
  const originalCheckpoint = data.diskCheckpoint ?? data.gameScene
  const actor = originalCheckpoint.eventObjects.find(({ id }) => `e${id}` === spec.owner)
  assert.deepEqual([actor.x, actor.y, actor.sState, actor.triggerMode], spec.disk.owner)
  if (!spec.predecessor && !itemEntrance)
    assert.equal(actor.triggerLabel, `L_${spec.disk.firstVisit ?? spec.disk.entry}`)
  const commands = data.commands.segments.flatMap(({ commands }) => commands)
  const fieldTrack = musicId(mapMusic.track)
  const { musicBody, preludeStates, preludePartyLayer, preludeWave } = readMusicAndPrelude(
    data,
    commands,
    spec,
    mapMusic,
  )
  if (spec.party === 'tomb') {
    assert.deepEqual([commands[11986].opcode, commands[11986].operands[0]], [0x86, 274])
    const itemsPath = 'projects/pal/content/items.json'
    const jade = (await json(itemsPath)).find(({ id }) => id === '274')
    assert.deepEqual([jade.equip.slot, jade.equip.equipableBy], ['accessory', ['zhao-linger']])
  }
  if (spec.accessory) {
    const item = (await json('projects/pal/content/items.json')).find(
      ({ id }) => id === spec.accessory,
    )
    assert(item.equip.equipableBy.includes(partyFor(spec)[0].role))
    assert.deepEqual(
      [item.equip.slot, item.equip.effects],
      ['accessory', [{ kind: 'resistance', element: 'poison', percent: 100 }]],
    )
  }
  const { battle, entry, last, reward, defeated, victory, flee } = spec.disk
  const setMusic = commands[spec.disk.music ?? battle - 2]
  const setField = commands[spec.disk.field ?? battle - 1]
  assert.deepEqual([setMusic.opcode, setMusic.operands[0]], [69, spec.music])
  assert.deepEqual([setField.opcode, setField.operands[0]], [74, spec.field])
  assert.deepEqual([commands[battle].opcode, commands[battle].operands], [7, battleOperands(spec)])
  assert.equal(commands[last].op, 'end')
  if (reward)
    assert.deepEqual(
      [commands[reward].op, String(commands[reward].itemId)],
      ['giveItem', spec.world.inventory[0].itemId],
    )
  const team = data.teams.find(({ id }) => id === spec.team)
  const slots = team.enemyObjectIndexes.map((id) => (id > 0 && id < 65535 ? `enemy-${id}` : null))
  assert.equal(slots[spec.slot], spec.enemy)
  const rfTeam = data.rfTeams.find(({ id }) => id === `team-${spec.team}`)
  assert.deepEqual(
    Array.from({ length: 5 }, (_, i) => rfTeam.slots[i] ?? null),
    slots,
  )
  const boss = (data.checkpointScene ?? data.rfScene).entities.find(({ id }) => id === spec.owner)
  const setup = spec.predecessor ? readInnPredecessor(data.predecessor, commands, spec) : undefined
  const inn = spec.entrance ? readInnFrames(data, commands, setup, spec) : undefined
  const toad = spec.revisit ? readGoldenToadSources(data, commands, spec) : undefined
  const trigger = itemEntrance
    ? readItemEntrance(data, commands, spec)
    : boss.behaviors.trigger[toad?.behavior ?? setup?.[spec.owner].triggerVariant ?? 'default'].flow
        .stages[0].body
  const route = spec.sceneRoute && readSceneRoute(data, commands, spec, trigger)
  const native = (route?.battleBody ?? trigger).flatMap((command) =>
    command.kind === 'callScript' &&
    data.sharedScripts &&
    Object.hasOwn(data.sharedScripts, command.script)
      ? data.sharedScripts[command.script].body
      : [command],
  )
  const finaleSource = readEnding(data, commands, spec, musicBody, native)
  const serial =
    spec.serial &&
    readSerialBattles({
      spec,
      commands,
      body: native,
      teams: data.teams,
      objects: data.objects,
      enemies: data.enemies,
    })
  if (serial) {
    assert.deepEqual(
      spec.watched,
      data.gameScene.eventObjects
        .filter(({ spriteNum }) => spriteNum > 0)
        .map(({ id }) => `e${id}`),
      'all actors from the native palace scene have an independent coverage entry',
    )
    assert.deepEqual(
      [commands[32091].opcode, ...commands[32091].operands],
      [0x75, ...partyFor(spec).map(({ roleId }) => roleId + 1)],
    )
  }
  if (activation) {
    const { owner, ip, state, scene } = activation
    const id = Number(owner.slice(1))
    assert.equal(data.diskActivationScene.eventObjects.find((actor) => actor.id === id).sState, 0)
    assert(data.activationScene.entities.some((actor) => actor.id === owner))
    assert.deepEqual(commands[ip].operands, [id + 1, state, 0])
    assert.equal(commands[ip].opcode, 0x49)
    assert(
      native.some(
        (row) =>
          row.kind === 'setEntityState' &&
          row.target.scene === scene &&
          row.target.entity === owner &&
          row.state === state,
      ),
    )
  }
  const launches = native.filter(({ kind }) => kind === 'startBattle')
  const launch = serial ? launches.at(-1) : launches[0]
  assert.deepEqual(
    [
      launch.boss ?? false,
      ...(serial ? [] : [launch.fieldId ?? data.rfScene.battleFieldId]),
      launch.music ?? data.rfScene.battleMusic,
      launch.enemyTeamId,
    ],
    [
      isBossBattle(spec),
      ...(serial ? [] : [spec.field]),
      nativeMusic(spec.music),
      `team-${spec.team}`,
    ],
  )
  assert.equal(launch.auto ?? false, Boolean(spec.automatic))
  let tower
  const towerAssets = []
  if (victory !== undefined) {
    assert.deepEqual([commands[22377].opcode, commands[22377].operands], [0x75, [1, 3, 0]])
    assert.deepEqual([commands[battle + 1].op, commands[battle + 1].to], ['goto', `L_${victory}`])
    assert.deepEqual(
      commands.slice(victory, last).map(({ opcode, operands }) => [opcode, operands]),
      [
        [0x52, [0, 0, 0]],
        [0x50, [0, 0, 0]],
      ],
    )
    assert.deepEqual([commands[flee].opcode, commands[flee].operands], [0x4b, [0, 0, 0]])
    assert.equal(commands[flee + 1].op, 'end')
    const owned = { scene: spec.scene, entity: spec.owner }
    assert.deepEqual(launch.onFlee, [
      { kind: 'suspendEntity', target: owned, ticks: 15 },
      { kind: 'finishStep', next: { kind: 'stay' } },
    ])
    assert.deepEqual(native.slice(native.indexOf(launch) + 1), [
      { kind: 'hideEntity', target: owned, ticks: 800 },
      { kind: 'fade', dir: 'out', ms: 600 },
      { kind: 'fade', dir: 'in', ms: 600 },
    ])
    const ambient = Number(actor.autoLabel.slice(2))
    assert.deepEqual([commands[ambient].opcode, commands[ambient + 1].to], [0x87, actor.autoLabel])
    const asset = actor.spriteNum
    towerAssets.push(
      `data/extracted/data/sprite/${asset}.rle`,
      `projects/pal/assets/migrated/sprites/${musicId(asset)}.rle`,
    )
    const [original, authored] = await Promise.all(
      towerAssets.map((path) => readFile(projectFile(path))),
    )
    assert.deepEqual(original, authored)
    const chunk = gunzipSync(original)
    const offsets = chunk.readUInt16LE(0)
    assert.equal(
      chunk.readUInt16LE((offsets - 1) * 2),
      0,
      'original sprite has a terminal empty slot',
    )
    tower = { asset, position: [actor.x, actor.y], frameCount: offsets - 1 }
  }
  if (spec.solo) {
    assert(
      commands
        .slice(entry, battle)
        .some(({ opcode, operands }) => opcode === 0x75 && operands.join() === '1,0,0'),
    )
    assert.deepEqual(
      native
        .slice(0, native.indexOf(launch))
        .filter(({ kind }) => kind === 'setParty')
        .at(-1)?.members,
      battlePartyFor(spec).map(({ role }) => role),
    )
  }
  if (spec.disk.loss) {
    assert.equal(commands[spec.disk.loss + 3].to, 'L_41075')
    assert.equal(
      launch.onLose[0].cue.rows[0].text,
      `dlg.${commands[spec.disk.loss + 2].messageIndex}`,
    )
  }
  const successorTrack = readSuccessorTrack(data, commands, spec, native, route)
  if (spec.world.music) {
    const { ip, track } = spec.world.music
    assert.deepEqual([commands[ip].opcode, commands[ip].operands[0]], [0x43, track])
    assert(native.some(({ kind, asset }) => kind === 'playMusic' && asset === nativeMusic(track)))
  }
  const original = data.enemies.find(({ id }) => id === team.enemies[spec.slot])
  const nativeEnemies = team.enemies
    .filter((_, i) => slots[i] !== null)
    .map((id) => data.enemies.find((enemy) => enemy.id === id))
  const object = data.objects.find(({ objectIndex }) => `enemy-${objectIndex}` === spec.enemy)
  assert.equal(object.enemyId, original.id)
  const gai = spec.world.join && readGaiLuojiaoSources(data, commands, spec, object)
  if (spec.id === 'tower-ming') route.ming = readTowerMingSources(commands, object)
  const automatic = spec.automatic && {
    ...readAutomaticBattle(commands, object, spec),
    presentation: readStoneElderAutoPresentation(data, commands, spec),
  }
  const tian =
    spec.disk.termination === undefined
      ? undefined
      : tianSource(data, commands, spec, native, object)
  const scriptedStop =
    spec.disk.scriptedStop !== undefined
      ? readTurnStartStop(
          commands,
          object.scriptOnTurnStart,
          spec.disk.scriptedStop,
          spec.disk.spellOnReady ? object.scriptOnReady : undefined,
        )
      : undefined
  const poisonLady =
    spec.id === 'poison-lady'
      ? readPoisonLadySources(commands, data.gameScene, data.diskHandoffScene)
      : undefined
  const stoneElder =
    spec.id === 'stone-elder-guiyin'
      ? readStoneElderSources(
          commands,
          data.gameScene,
          data.diskHandoffScene,
          object.scriptOnTurnStart,
        )
      : undefined
  const wood =
    spec.id === 'wood-taoist' ? readWoodTaoistSources(data, commands, spec, object) : undefined
  const phoenix =
    spec.id === 'gold-winged-phoenix' ? readPhoenixSources(data, commands, spec) : undefined
  const qilin =
    spec.id === 'fire-qilin'
      ? readFireQilinSources(data, commands, spec, partyFor(spec))
      : undefined
  const hook = spec.predecessor ? readInnBattleDialogue(commands, object, data.actors) : null
  const turnStart =
    hook ??
    (spec.party === 'city'
      ? commands.slice(
          object.scriptOnTurnStart,
          commands.findIndex(({ op }, ip) => ip >= object.scriptOnTurnStart && op === 'end'),
        )
      : [])
  if (defeated) {
    const id = defeated.enemy ?? spec.enemy
    assert(slots.includes(id))
    const dropper = data.objects.find(({ objectIndex }) => `enemy-${objectIndex}` === id)
    assert.equal(dropper.scriptOnBattleEnd, defeated.ip)
    assert.deepEqual(
      [commands[defeated.ip].op, String(commands[defeated.ip].itemId)],
      ['giveItem', defeated.itemId],
    )
    assert.equal(commands[defeated.ip + 2].messageIndex, defeated.note)
  }
  const summonScript = spec.team === 27 ? commands[42512] : null
  if (summonScript) assert.equal(summonScript.opcode, 0x9e)
  const summonObject = summonScript?.operands[0] ?? 403
  const summonedObject = data.objects.find(({ objectIndex }) => objectIndex === summonObject)
  const summoned = data.enemies.find(({ id }) => id === summonedObject.enemyId)
  const summonCount = summonScript?.operands[1] ?? (spec.team === 44 ? 4 : 0)
  const summonBonus = wood?.summonBonus ?? {
    exp: summonCount * summoned.exp,
    cash: summonCount * summoned.cash,
  }
  const battleTrack = musicId(spec.music)
  const outsideActors = ['e401', 'e402', 'e403']
    .map((id) => {
      if (spec.id !== 'lin-yueru-outside') return null
      const actor = data.gameScene.eventObjects.find((entry) => `e${entry.id}` === id)
      return {
        id,
        asset: actor.spriteNum,
        position: [actor.x, actor.y],
        frame: actor.nSpriteFrames * actor.direction + actor.currentFrameNum,
        facing: ['down', 'left', 'up', 'right'][actor.direction],
        stationary: id === 'e403',
      }
    })
    .filter(Boolean)
  const returnMusicPaths = spec.world.music
    ? [
        `data/extracted/music/${musicId(spec.world.music.track)}.mid`,
        `projects/pal/assets/migrated/music/${musicId(spec.world.music.track)}.mid`,
      ]
    : []
  const ring =
    spec.id === 'lin-yueru-ring'
      ? ringSource(commands, turnStart, data.gameScene.eventObjects, successorTrack)
      : undefined
  const ringAudioPaths = ring
    ? ['data/extracted', 'projects/pal/assets/migrated'].flatMap((root) => [
        `${root}/music/${musicId(ring.restartTrack)}.mid`,
        `${root}/music/${musicId(ring.successorTrack)}.mid`,
        `${root}/sounds/${ring.cue}.wav`,
      ])
    : []
  let lingerAppearance
  if (itemEntrance || finale || serial) {
    const [portrait, sprite, fighter] = commands.slice(31630, 31633).map((command, index) => {
      assert.equal(command.opcode, 0x1a)
      const [row, value, role] = command.operands
      assert.deepEqual([row, role], [[0, 2, 1][index], 2])
      return value
    })
    const authored = {
      portrait: `portrait.pal.${musicId(portrait)}`,
      spriteId: `sprite-${sprite}`,
      battleSprite: `player-fighter-${fighter}`,
    }
    const relicsBody =
      finale || serial
        ? data.relicsScene.hooks.onEnter.variants.default.flow.stages.flatMap(({ body }) => body)
        : musicBody
    const costume = relicsBody.filter(
      ({ kind, actor }) => kind === 'setActorAppearance' && actor === 'zhao-linger',
    )
    assert.deepEqual(
      Object.assign({}, ...costume.map(({ kind, actor, ...patch }) => patch)),
      authored,
    )
    lingerAppearance = { native: { portrait, sprite, fighter }, authored }
  }
  return {
    paths: [
      ...Object.values(files),
      ...(serial
        ? [
            'scripts/e2e/boss-entrances/serial-battles.mjs',
            'scripts/e2e/boss-entrances/southern-palace-presentation.mjs',
          ]
        : []),
      ...(itemEntrance
        ? [
            'scripts/e2e/boss-entrances/dali-altar-presentation.mjs',
            'scripts/e2e/boss-entrances/rain-route-presentation.mjs',
          ]
        : []),
      'data/extracted/data/event-objects.json',
      'data/extracted/data/battle-fields.json',
      `data/extracted/data/tilemap/${data.gameScene.mapNum}.json`,
      `data/extracted/music/${battleTrack}.mid`,
      `data/extracted/music/${fieldTrack}.mid`,
      'projects/pal/content/actors.json',
      'projects/pal/content/enemies.json',
      'projects/pal/content/battle-fields.json',
      ...(spec.party === 'tomb' || spec.accessory ? ['projects/pal/content/items.json'] : []),
      `projects/pal/content/maps/${data.rfScene.mapId}.json`,
      ...(checkpoint
        ? [
            `data/extracted/data/tilemap/${data.diskCheckpoint.mapNum}.json`,
            `projects/pal/content/maps/${data.checkpointScene.mapId}.json`,
            ...spec.sceneRoute.visits.flatMap(({ scene }) => [
              `data/extracted/data/tilemap/${Number(data[scene].mapId.slice(4))}.json`,
              `projects/pal/content/maps/${data[scene].mapId}.json`,
            ]),
          ]
        : []),
      `projects/pal/assets/migrated/music/${battleTrack}.mid`,
      `projects/pal/assets/migrated/music/${fieldTrack}.mid`,
      ...returnMusicPaths,
      ...ringAudioPaths,
      ...(ring ? ['scripts/e2e/boss-entrances/ring-opening-presentation.mjs'] : []),
      ...towerAssets,
      ...(stoneElder
        ? [
            'scripts/e2e/boss-entrances/stone-elder-presentation.mjs',
            'scripts/e2e/rendered-dialogue-comparison.mjs',
          ]
        : []),
      ...(toad
        ? [
            'scripts/e2e/boss-entrances/golden-toad-presentation.mjs',
            'scripts/e2e/rendered-dialogue-comparison.mjs',
            `data/extracted/data/tilemap/${data.diskRevisitScene.mapNum}.json`,
            `projects/pal/content/maps/${data.revisitScene.mapId}.json`,
          ]
        : []),
      ...(wood
        ? [
            'scripts/e2e/boss-entrances/wood-taoist-presentation.mjs',
            'scripts/e2e/rendered-dialogue-comparison.mjs',
            'data/extracted/data/scene/190.json',
            'projects/pal/content/scenes/s190.json',
            `data/extracted/data/tilemap/${data.diskHandoffScene.mapNum}.json`,
            `projects/pal/content/maps/${data.handoffScene.mapId}.json`,
          ]
        : []),
      ...(phoenix
        ? [
            'scripts/e2e/boss-entrances/phoenix-presentation.mjs',
            'scripts/e2e/rendered-dialogue-comparison.mjs',
            'data/extracted/data/scene/192.json',
            'projects/pal/content/scenes/s192.json',
            `data/extracted/data/tilemap/${data.diskHandoffScene.mapNum}.json`,
            `projects/pal/content/maps/${data.handoffScene.mapId}.json`,
          ]
        : []),
      ...(qilin
        ? [
            'scripts/e2e/boss-entrances/fire-qilin-presentation.mjs',
            'scripts/e2e/rendered-dialogue-comparison.mjs',
            'data/extracted/data/scene/205.json',
            'data/extracted/data/scene/206.json',
            'data/extracted/data/scene/212.json',
            'projects/pal/content/scenes/s205.json',
            'projects/pal/content/scenes/s206.json',
            'projects/pal/content/scenes/s212.json',
          ]
        : []),
      ...(gai
        ? [
            'scripts/e2e/boss-entrances/gai-luojiao-presentation.mjs',
            'scripts/e2e/rendered-dialogue-comparison.mjs',
          ]
        : []),
    ],
    preludeStates,
    preludeWave,
    preludePartyLayer,
    outsideActors,
    preludeBefore: Object.fromEntries(
      data.gameScene.eventObjects
        .filter(({ id }) => Object.hasOwn(preludeStates, `e${id}`))
        .map(({ id, sState }) => [`e${id}`, sState]),
    ),
    spriteChunks: new Map(
      data.sprites?.map(({ id, asset }) => [id, Number(asset.split('.').at(-1))]),
    ),
    hiddenLevels: Object.fromEntries(data.actors.roles.map(({ id, level }) => [id, level])),
    slots,
    original,
    nativeEnemies,
    setup,
    inn,
    successorTrack,
    turnStart,
    ring,
    tower,
    tian,
    scriptedStop,
    automatic,
    poisonLady,
    stoneElder,
    toad,
    gai,
    wood,
    phoenix,
    qilin,
    route,
    lingerAppearance,
    finale: finaleSource,
    rainFrames: data.rainFrames?.chunks,
    rainStreetActors: data['disk-s245']?.eventObjects.filter(({ id }) => id >= 4337 && id <= 4345),
    rainRouteActors: itemEntrance
      ? Object.fromEntries(
          [...new Set(spec.sceneRoute.visits.map(({ scene }) => scene)), spec.scene].map(
            (scene) => [
              scene,
              (data[`disk-${scene}`] ?? data.gameScene).eventObjects.filter(
                ({ spriteNum }) => spriteNum > 0,
              ),
            ],
          ),
        )
      : undefined,
    serial,
    summonBonus,
    summoning: summonScript && {
      id: `enemy-${summonObject}`,
      count: summonCount,
      hp: summoned.health,
    },
    tomb:
      spec.id === 'general-tomb-ghost-general' || spec.id === 'blood-pool-red-ghost'
        ? tombSource(data, commands, spec, actor)
        : undefined,
    pre: commands.slice(route ? spec.sceneRoute.return.start : entry, battle),
    post: commands.slice(
      victory ?? battle + 1,
      spec.world.scriptedReturn ? spec.world.scriptedReturn.wait + 1 : last,
    ),
    defeatedNote: defeated ? commands[defeated.ip + 2].text : null,
    canonical: native,
    locale: data.locale,
    ...((itemEntrance || serial || finale || spec.id === 'yangzhou-courtyard-thief') && {
      commands,
    }),
    ...(itemEntrance && { originalSceneActors: data.gameScene.eventObjects }),
  }
}

function readSceneRoute(data, commands, spec, trigger) {
  const { sceneRoute, scene, disk } = spec
  const { visits, leave, return: entry, checkpoint = scene, predecessor } = sceneRoute
  const segments = [
    { scene: checkpoint, start: disk.entry, leave, body: trigger },
    ...visits.map((visit) => {
      const loaded = data[visit.scene]
      const behavior = visit.owner
        ? loaded.entities.find(({ id }) => id === visit.owner).behaviors.trigger.default
        : loaded.hooks.onEnter.variants[visit.variant ?? 'default']
      if (visit.owner) {
        const original = data[`disk-${visit.scene}`].eventObjects.find(
          ({ id }) => `e${id}` === visit.owner,
        )
        assert.equal(original.triggerLabel, `L_${visit.start}`)
        const command = commands[visit.positionIp]
        assert.equal(command.opcode, 0x46)
        assert.deepEqual(visit.position, gridFromDisk(command.operands))
        const entryId = trigger.find(
          ({ kind, scene }) => kind === 'loadScene' && scene === visit.scene,
        )?.entryId
        assert.deepEqual(loaded.entries[entryId]?.pos, grid(visit.position))
      }
      const stages = behavior.flow.stages
      const stage = stages.find(({ id }) => id === (visit.stage ?? 'initial'))
      if (sceneRoute.item && !visit.stage) {
        assert.equal(data[`disk-${visit.scene}`].onEnterLabel, `L_${visit.start}`)
      }
      if (!visit.arrivalHook) return { ...visit, body: stage.body }
      assert.equal(loaded.hooks.onEnter.initial, visit.arrivalHook)
      const arrival = loaded.hooks.onEnter.variants[visit.arrivalHook].flow
      const arrivalStage = arrival.stages.find(({ id }) => id === arrival.initial)
      assert.deepEqual(arrivalStage.next, { kind: 'complete' })
      assert.deepEqual(
        arrivalStage.body,
        stage.body,
        'entry and touch use the same foreground body',
      )
      const body = stage.body.flatMap((command) => {
        if (command.kind === 'callScript') return data.sharedScripts[command.script].body
        assert.equal(command.kind, 'runEntityTrigger')
        assert.equal(command.target.scene, visit.scene)
        const entity = loaded.entities.find(({ id }) => id === command.target.entity)
        const page = entity.pages.find(({ id }) => id === entity.initialPage)
        assert.equal(
          page.triggerActivation,
          undefined,
          'foreground choreography needs no player trigger',
        )
        const flow = entity.behaviors.trigger[page.trigger].flow
        const step = flow.stages.find(({ id }) => id === flow.initial)
        assert.deepEqual(step.next, { kind: 'complete' })
        return step.body
      })
      return { ...visit, body }
    }),
  ]
  for (const [index, segment] of segments.entries()) {
    const destination = segments[index + 1]?.scene ?? scene
    assert.deepEqual(
      [commands[segment.leave].op, commands[segment.leave].sceneId],
      ['loadScene', gameScene({ scene: destination })],
    )
    assert(segment.body.some(({ kind, scene }) => kind === 'loadScene' && scene === destination))
  }
  if (sceneRoute.item) {
    const initial = visits.find(({ scene }) => scene === visits.at(-1).scene)
    const resume = visits.at(-1)
    assert(initial && initial !== resume)
    assert(commands[initial.leave + 1].advance)
    assert.equal(resume.start, initial.leave + 2)
    assert.equal(
      data[resume.scene].hooks.onEnter.variants.default.flow.stages[0].next,
      resume.stage,
    )
    assert.equal(data.gameScene.onEnterLabel, `L_${entry.start}`)
    assert.equal(data.rfScene.hooks.onEnter.initial, entry.variant)
  } else if (visits.length > 1) {
    assert(commands[visits[0].leave + 1].advance)
    assert.equal(visits.at(-1).start, visits[0].leave + 2)
  }
  if (entry.select !== undefined) {
    assert.deepEqual(
      [commands[entry.select].opcode, commands[entry.select].operands],
      [0x6d, [gameScene(spec), entry.start, 0]],
    )
    const selection = segments.at(-1).body.find(({ kind }) => kind === 'selectSceneHooks')
    assert.deepEqual(
      [selection.scene, selection.selection.onEnter],
      [scene, { kind: 'use', value: entry.variant }],
    )
  }
  if (predecessor) {
    const { scene, variant, start } = visits[0]
    assert.deepEqual(
      [commands[predecessor.select].opcode, commands[predecessor.select].operands],
      [0x6d, [gameScene({ scene }), start, 0]],
    )
    const actor = data.routePredecessor.entities.find(({ id }) => id === predecessor.owner)
    const selection = actor.behaviors.trigger.default.flow.stages[0].body.find(
      (command) => command.kind === 'selectSceneHooks' && command.scene === scene,
    )
    assert.deepEqual(selection.selection.onEnter, { kind: 'use', value: variant })
  }
  const stage = data.rfScene.hooks.onEnter.variants[entry.variant].flow.stages[0]
  const battleBody = [...(stage.entry?.prepare ?? []), ...stage.body]
  const members = battlePartyFor(spec)
  const partyCommand = commands[entry.partyIp ?? spec.automatic?.partyIp ?? disk.battle - 4]
  assert.deepEqual(
    [partyCommand.opcode, partyCommand.operands],
    [0x75, [...members.map(({ roleId }) => roleId + 1), ...Array(3 - members.length).fill(0)]],
  )
  const beforeBattle = battleBody.slice(
    0,
    battleBody.findIndex(({ kind }) => kind === 'startBattle'),
  )
  assert.deepEqual(
    beforeBattle.findLast(({ kind }) => kind === 'setParty')?.members,
    members.map(({ role }) => role),
  )
  return {
    segments,
    battleBody,
    launchPathIndex: stage.body.findIndex(({ kind }) => kind === 'startBattle'),
  }
}

function readItemEntrance(data, commands, spec) {
  const { item, checkpoint } = spec.sceneRoute
  const original = data.diskItems.find(({ id }) => String(id) === item.id)
  assert.deepEqual(
    [original.scriptOnUse, original.flags.usable, original.flags.applyToAll],
    [spec.disk.entry, true, true],
  )
  assert.deepEqual(
    commands
      .slice(spec.disk.entry, spec.disk.entry + 4)
      .map(({ opcode, operands }) => [opcode, operands]),
    [
      [0x81, [Number(spec.owner.slice(1)) + 1, 0, 39663]],
      [0x49, [Number(spec.owner.slice(1)) + 1, 3, 0]],
      [0x16, [Number(spec.owner.slice(1)) + 1, 0, 5]],
      [0x20, [Number(item.id), 0, 0]],
    ],
  )
  const authored = data.rfItems.find(({ id }) => id === item.id)
  assert.equal(authored.use.target, 'scene')
  const [place] = authored.use.effects[0].script.body
  assert.deepEqual(place.cond, {
    kind: 'not',
    cond: { kind: 'facingEntity', target: { scene: checkpoint, entity: spec.owner } },
  })
  assert.equal(place.else.find(({ kind }) => kind === 'loseItem').itemId, item.id)
  return place.else
}

function readAutomaticBattle(commands, object, spec) {
  const { enableIp, turnStart, stop, members } = spec.automatic
  assert.equal(commands[enableIp].opcode, 0x8a)
  const branch = commands[object.scriptOnTurnStart]
  assert.deepEqual([branch.opcode, branch.operands[1]], [0x79, turnStart])
  assert(members.some(({ role }) => role === 'gai-luojiao'))
  return readTurnStartStop(commands, turnStart, stop)
}

function readTurnStartStop(commands, startAddress, stopAddress, readyAddress) {
  const terminal = commands[stopAddress]
  assert.deepEqual([terminal.opcode, terminal.operands], [0x89, [0, 0, 0]])
  const hook = commands.slice(startAddress, stopAddress + 1)
  const spells = []
  let spell = null
  for (const command of hook) {
    if (command.opcode === 0x67) {
      const [id] = command.operands
      spell = id > 0 && id < 65535 ? String(id) : null
    }
    if (command.advance) spells.push(spell)
  }
  assert(spells.length > 0, 'the scripted stop follows at least one complete turn')
  if (readyAddress !== undefined) {
    let round = 0
    for (let ip = readyAddress; round < spells.length; ip++) {
      const command = commands[ip]
      assert(command && ip < readyAddress + 64, 'each ready script resumes after a finite body')
      if (command.opcode === 0x67) {
        const [id] = command.operands
        spell = id > 0 && id < 65535 ? String(id) : null
      }
      if (command.advance) spells[round++] = spell
    }
  }
  return { turns: spells.length, spells }
}

function tianSource({ gameScene, rfScene }, commands, spec, body, object) {
  const target = gameScene.eventObjects.find(({ id }) => id === 2432)
  const jar = gameScene.eventObjects.find(({ id }) => id === 2433)
  const gate = gameScene.eventObjects.find(({ id }) => id === 2429)
  assert.deepEqual([commands[22377].opcode, commands[22377].operands], [0x75, [1, 3, 0]])
  assert.deepEqual(
    [jar.spriteNum, jar.nSpriteFrames, target.spriteNum, target.sState],
    [506, 0, 12, 0],
  )
  assert.deepEqual(commands[spec.disk.confirm].operands, [23511, 0, 0])
  assert.equal(commands[spec.disk.confirm].opcode, 0x0a)
  assert.equal(commands[23511].op, 'end')
  assert(
    body.find(({ kind }) => kind === 'confirm')?.onNo.some(({ kind }) => kind === 'finishStep'),
  )
  assert.deepEqual(spec.world.returned, gridFromDisk(commands[23522].operands))
  assert.equal(commands[23522].opcode, 0x46)
  assert.deepEqual([commands[23523].opcode, commands[23523].operands], [0x15, [1, 0, 0]])
  assert.deepEqual(
    body.find(({ kind }) => kind === 'teleportParty')?.pos,
    grid(spec.world.returned),
  )
  assert.deepEqual([commands[23540].opcode, commands[23540].operands], [0x22, [1, 5, 0]])
  assert.equal(body.find(({ kind }) => kind === 'revivePartyAll')?.tenths, 5)
  assert.deepEqual([commands[23616].opcode, commands[23616].operands], [0x49, [2433, 0, 0]])
  assert.deepEqual([commands[23617].opcode, commands[23617].operands], [0x25, [2430, 23297, 0]])
  assert.equal(gate.triggerLabel, 'L_23294')
  const selected = body.find(({ kind }) => kind === 'selectEntityBehavior')
  assert.deepEqual(selected.target, { scene: spec.scene, entity: 'e2429' })
  assert.equal(selected.channel, 'trigger')
  assert.equal(selected.selection.kind, 'use')
  const relocation = rfScene.entities.find(({ id }) => id === 'e2429')
  assert(
    Object.hasOwn(relocation.behaviors.trigger, selected.selection.value),
    'missing gate trigger',
  )
  const { turns, spells } = readTurnStartStop(
    commands,
    object.scriptOnTurnStart,
    spec.disk.termination,
  )
  assert.equal(turns, 9)
  const resumed = commands[spec.disk.last].resetTo
  assert.equal(commands[resumed]?.op, 'setDialogStyleCenter')
  return {
    turns,
    spells,
    revive: { ip: 23540, tenths: commands[23540].operands[1] },
    resume: { ip: resumed, stage: 'legacy-002' },
    hookIntro: commands.slice(object.scriptOnTurnStart, 42215),
    hookEnd: commands.slice(42232, spec.disk.termination),
    target: { asset: target.spriteNum, position: [target.x, target.y] },
    jar: { asset: jar.spriteNum, position: [jar.x, jar.y] },
    gateId: selected.target.entity,
    gateVariant: selected.selection.value,
  }
}

function tombSource(data, commands, spec, owner) {
  const beforeBattle = commands.slice(spec.disk.entry, spec.disk.battle)
  const isGeneral = spec.world.handoff !== undefined
  const reveal = beforeBattle.find(({ opcode, operands }) => opcode === 0x49 && operands[1] === 1)
  const actor = isGeneral
    ? owner
    : data.gameScene.eventObjects.find(({ id }) => id + 1 === reveal.operands[0])
  const autoStart = isGeneral ? null : Number(actor.autoLabel.slice(2))
  const flow = isGeneral
    ? beforeBattle
    : commands.slice(
        autoStart,
        commands.findIndex(({ op }, i) => i >= autoStart && op === 'end'),
      )
  const poses = [
    0,
    ...flow.filter(({ opcode }) => opcode === 0x14).map(({ operands }) => operands[0]),
  ]
  const steps = flow.filter(({ opcode }) => opcode === 0x09).slice(0, poses.length - 1)
  assert.equal(steps.length, poses.length - 1)
  const beforeTalkMs = isGeneral
    ? flow.filter(({ opcode }) => opcode === 0x09).at(-1).operands[0] * 100
    : beforeBattle.find(({ opcode }) => opcode === 0x09).operands[0] * 100
  let arrival
  const arrivalActors = {}
  if (isGeneral) {
    const address = Number(data.diskHandoffScene.onEnterLabel.slice(2))
    const [sprite, party, facing] = commands.slice(address + 1, address + 4)
    assert.deepEqual([sprite.opcode, party.opcode, facing.opcode], [0x65, 0x75, 0x15])
    assert.deepEqual(party.operands, [1, 0, 0])
    arrival = { sprite: sprite.operands[1], frame: facing.operands[0] * 3 + facing.operands[1] }
    const facings = ['down', 'left', 'up', 'right']
    for (const actor of data.diskHandoffScene.eventObjects) {
      const { id, spriteNum, x, y, direction, nSpriteFrames, currentFrameNum } = actor
      assert.equal(actor.sState, 1)
      assert.equal(nSpriteFrames, 1)
      // The first visible arrival precedes the first world update of the stand-ins.
      let ticks = 1
      const turns = []
      for (let ip = Number(actor.autoLabel.slice(2)); commands[ip].op !== 'end'; ip++) {
        const { opcode, operands } = commands[ip]
        if (opcode === 0x09) ticks += operands[0] || 1
        else {
          assert.equal(opcode, 0x0f)
          assert.equal(operands[1], 0)
          turns.push({ ms: ticks * 100, frame: operands[0], facing: facings[operands[0]] })
          ticks++
        }
      }
      arrivalActors[`e${id}`] = {
        asset: spriteNum,
        position: [x, y],
        frame: direction * nSpriteFrames + currentFrameNum,
        facing: facings[direction],
        turns,
      }
    }
  }
  const afterBattle = commands.slice(spec.disk.battle + 1, spec.disk.last + 1)
  const quakeAt = afterBattle.findIndex(({ opcode }) => opcode === 0x35)
  let quake
  if (!isGeneral) {
    assert(quakeAt >= 0)
    const [shake, blend] = afterBattle.slice(quakeAt, quakeAt + 2)
    assert.equal(blend.opcode, 0x73)
    quake = {
      frames: shake.operands[0],
      level: shake.operands[1] || 4,
      stepMs: (blend.operands[0] + 1) * 10,
      steps: 72,
    }
  }
  return {
    actor: `e${actor.id}`,
    asset: actor.spriteNum,
    position: [actor.x, actor.y],
    poses,
    intervals: steps.map(({ operands }) => (operands[0] + (isGeneral ? 0 : 1)) * 100),
    beforeTalkMs,
    arrival,
    arrivalActors,
    quake,
    reward: spec.disk.reward && commands[spec.disk.reward + 2].text,
  }
}

function ringSource(commands, turnStart, actors, successorTrack) {
  const [stop, sound, delay, music] = [0x77, 0x47, 0x85, 0x43].map((opcode) =>
    turnStart.find((command) => command.opcode === opcode),
  )
  assert.equal(commands[8029].opcode, 0x46)
  const [col, row, half] = commands[8029].operands
  const leader = [col * 32 + half * 16, row * 16 + half * 8]
  const signed = (word) => (word << 16) >> 16
  const anchor = commands
    .slice(7703, 8023)
    .filter(({ opcode, operands }) => opcode === 0x7f && operands[2] !== 0xffff)
    .map(({ operands }) => operands)
    .reduce(
      (point, [dx, dy, count]) =>
        point.map((value, i) => value - signed(i === 0 ? dx : dy) * Math.max(count, 1)),
      [160, 112],
    )
  // 8119/8122 alternate a step with a yielding reset. Each 7911 camera
  // step updates the world and runs 8125 once.
  const rightFrames = commands
    .slice(7862, 7882)
    .filter(({ opcode }) => opcode === 0x09)
    .reduce((sum, { operands }) => sum + operands[0], 0)
  const beats = [
    [commands[7829].operands[0] / 2, -4],
    [Math.ceil(rightFrames / 2), 4],
    [commands[7911].operands[2], -4],
  ]
  const yueru = actors.find(({ id }) => id === 548)
  const movements = [[yueru.x, yueru.y]]
  for (const [count, dx] of beats) {
    for (let n = 0; n < count; n++) {
      const [x, y] = movements.at(-1)
      movements.push([x + dx, y + dx / 2])
    }
  }
  const patriarch = actors.find(({ id }) => id === 551)
  const [, dx, dy] = commands[8028].operands
  return {
    opening: readRingOpening(commands, actors),
    leader,
    camera: leader.map((value, i) => value - anchor[i]),
    movements,
    movementBeats: beats.map(([count], i) => ({ count, intervalMs: i === 2 ? 100 : 200 })),
    yueruSprite: yueru.spriteNum,
    patriarch: [patriarch.x + dx, patriarch.y + dy],
    fadeMs: stop.operands[0] ? stop.operands[0] * 3000 : 2000,
    cue: sound.operands[0],
    waitMs: delay.operands[0] * 80,
    restartTrack: music.operands[0],
    successorTrack,
  }
}

function readMusicAndPrelude(data, commands, spec, mapMusic) {
  const musicOwner = mapMusic.trigger
    ? data.musicScene.eventObjects.find(({ id }) => `e${id}` === mapMusic.trigger)
    : null
  if (mapMusic.trigger) assert(musicOwner, `${spec.id} missing music trigger ${mapMusic.trigger}`)
  const initialScript = Number((musicOwner?.triggerLabel ?? data.musicScene.onEnterLabel).slice(2))
  const scene = data.canonicalMusicScene
  let musicFlow
  if (musicOwner) {
    const entity = scene.entities.find(({ id }) => id === mapMusic.trigger)
    const pages = entity.pages.filter(({ id }) => id === entity.initialPage)
    assert.equal(pages.length, 1, `${spec.id} music page ${entity.initialPage}`)
    musicFlow = entity.behaviors.trigger[pages[0].trigger]?.flow
  } else {
    const { initial, variants } = scene.hooks.onEnter
    musicFlow = variants[initial]?.flow
  }
  assert(musicFlow, `${spec.id} missing music flow`)
  const active = musicFlow.stages.filter(({ id }) => id === musicFlow.initial)
  assert.equal(active.length, 1, `${spec.id} music stage ${musicFlow.initial}`)
  const [stage] = active
  const musicBody = musicOwner ? stage.body : [...(stage.entry?.prepare ?? []), ...stage.body]
  assert(mapMusic.ip >= initialScript)
  assert(!commands.slice(initialScript, mapMusic.ip).some(({ op }) => op === 'end'))
  assert.deepEqual(
    [commands[mapMusic.ip].opcode, commands[mapMusic.ip].operands[mapMusic.cdFallback ? 1 : 0]],
    [mapMusic.cdFallback ? 0xa3 : 67, mapMusic.track],
  )
  // The two trigger routes change tracks before the checkpoint, including a reprise.
  const expected = []
  for (const { opcode, operands } of commands.slice(initialScript, mapMusic.ip + 1)) {
    if (opcode !== 0x43 && opcode !== 0x77 && opcode !== 0xa3) continue
    const track = opcode === 0x77 ? 0 : operands[opcode === 0xa3 ? 1 : 0]
    expected.push(
      track === 0 ? { kind: 'stopMusic' } : { kind: 'playMusic', asset: nativeMusic(track) },
    )
  }
  const cues = musicBody
    .filter(({ kind }) => kind === 'playMusic' || kind === 'stopMusic')
    .map(({ kind, asset }) => (kind === 'playMusic' ? { kind, asset } : { kind }))
  assert.deepEqual(cues, expected, `${spec.id} music sequence ${mapMusic.scene} L_${mapMusic.ip}`)
  const preludeStates = {}
  let preludeWave
  let preludePartyLayer
  if (spec.prelude) {
    const { night, visible, states, trigger, completedAt, resumeStage, choice, wave } = spec.prelude
    if (night !== undefined) {
      assert.equal(commands[night].opcode, 0x50)
      assert(musicBody.some(({ kind, ambience }) => kind === 'setAmbience' && ambience === 'night'))
    }
    let actions = musicBody
    if (choice) {
      const { initial, variants } = data.preludeScene.hooks.onEnter
      const flow = variants[initial]?.flow
      assert(flow, `${spec.id} prelude variant ${initial}`)
      const active = flow.stages.filter(({ id }) => id === flow.initial)
      assert.equal(active.length, 1, `${spec.id} prelude stage ${flow.initial}`)
      const options = active[0].body.filter(({ kind }) => kind === 'confirm')
      assert.equal(options.length, 1, `${spec.id} prelude choice`)
      actions = options[0][choice]
      assert(Array.isArray(actions), `${spec.id} prelude branch ${choice}`)
    } else if (trigger) {
      actions = data.rfScene.entities
        .find(({ id }) => id === trigger)
        .behaviors.trigger.default.flow.stages.flatMap(({ body }) => body)
    }
    for (const [entity, address] of Object.entries(states ?? visible ?? {})) {
      const command = commands[address]
      const entityId = Number(entity.slice(1))
      assert.equal(command.opcode, 0x49)
      assert.equal(command.operands[0], entity === trigger ? 0xffff : entityId + 1)
      const state = command.operands[1]
      assert(
        actions.some(
          (action) =>
            action.kind === 'setEntityState' &&
            action.target.scene === spec.scene &&
            action.target.entity === entity &&
            action.state === state,
        ),
      )
      preludeStates[entity] = state
    }
    if (completedAt !== undefined) {
      assert.deepEqual(commands[completedAt], { op: 'end', advance: true })
      const stages = data.rfScene.hooks.onEnter.variants.default.flow.stages
      if (resumeStage) {
        assert(stages.some(({ id }) => id === resumeStage))
        assert.equal(stages[0].next, resumeStage)
      } else assert.equal(stages.at(-1).next.kind, 'complete')
      const enter = Number(data.gameScene.onEnterLabel.slice(2))
      const placement = commands.slice(enter, completedAt).findLast(({ opcode }) => opcode === 0x6e)
      if (placement) {
        preludePartyLayer = placement.operands[2]
        assert(
          musicBody.some(({ kind, layer }) => kind === 'nudgeParty' && layer === preludePartyLayer),
        )
      }
    }
    if (wave !== undefined) {
      const [level, progression] = commands[wave].operands
      assert.equal(commands[wave].opcode, 0x71)
      assert(
        musicBody.some(
          (command) =>
            command.kind === 'setScreenWave' &&
            command.level === level &&
            command.progression === progression,
        ),
      )
      preludeWave = { level, progression }
    }
  }
  return { musicBody, preludeStates, preludePartyLayer, preludeWave }
}

function readSuccessorTrack(data, commands, spec, native, route) {
  if (!spec.world.handoff) return undefined
  let successorTrack
  const {
    scene,
    ip,
    position,
    positionIp,
    musicIp,
    inheritsMusic,
    start,
    select,
    variant = 'default',
  } = spec.world.handoff
  assert.equal(commands[ip].sceneId, gameScene({ scene }))
  assert.equal(native.at(-1).scene, scene)
  if (start !== undefined) {
    assert.deepEqual(
      [commands[select].opcode, commands[select].operands],
      [0x6d, [gameScene({ scene }), start, 0]],
    )
    const selected = native.findLast(({ kind }) => kind === 'selectSceneHooks')
    assert.deepEqual(
      [selected.scene, selected.selection.onEnter],
      [scene, { kind: 'use', value: variant }],
    )
  }
  const first = start ?? Number(data.diskHandoffScene.onEnterLabel.slice(2))
  assert.deepEqual(position, gridFromDisk(commands[positionIp ?? first].operands))
  const [landing] = data.handoffScene.hooks.onEnter.variants[variant].flow.stages
  const actions = [...(landing.entry?.prepare ?? []), ...landing.body]
  assert.deepEqual(actions.find(({ kind }) => kind === 'teleportParty')?.pos, grid(position))
  if (inheritsMusic || route) {
    successorTrack = returnTrack(spec)
  } else {
    const musicAddress = musicIp ?? first + 2
    successorTrack = commands[musicAddress].operands[0]
    assert.equal(commands[musicAddress].opcode, 0x43)
    if (musicIp === undefined) assert.equal(commands[musicAddress + 1].opcode, 0x05)
    assert(
      (musicIp === undefined ? landing.entry.prepare : actions).some(
        ({ kind, asset }) => kind === 'playMusic' && asset === nativeMusic(successorTrack),
      ),
      'successor music must be prepared before revealing the map',
    )
  }
  return successorTrack
}

function readEnding(data, commands, spec, musicBody, native) {
  const { finale } = spec.world
  if (!finale) return undefined
  const { battle } = spec.disk
  const activate = commands[finale.activateIp]
  assert.deepEqual([activate.opcode, activate.operands], [0x49, [4801, finale.state, 0]])
  assert(
    musicBody.some(
      ({ kind, target, state }) =>
        kind === 'setEntityState' &&
        target.scene === spec.scene &&
        target.entity === spec.owner &&
        state === finale.state,
    ),
  )
  assert.equal(commands[finale.ip].opcode, 0xa0)
  const handoffIndex = native.findIndex(({ kind }) => kind === 'quitToTitle')
  assert.equal(handoffIndex, native.length - 1)
  const films = commands
    .slice(battle + 1, finale.ip)
    .flatMap(({ opcode, operands }, index) =>
      opcode === 0x37 ? [{ ip: battle + 1 + index, start: operands[0], end: operands[1] }] : [],
    )
  const authored = native.flatMap(({ kind, asset, startFrame, endFrame }, index) =>
    kind === 'playFrameAnimation' ? [{ index, asset, start: startFrame, end: endFrame }] : [],
  )
  assert.deepEqual(
    authored.map(({ start, end, asset }) => [start, end, asset]),
    films.map(({ start, end }) => [start, end, 'frame-animation.pal.009']),
  )
  return {
    ...finale,
    handoffIndex,
    levelUpExp: data.levelUpExp,
    films: films.map((film, i) => ({ ...film, index: authored[i].index })),
    roster: data.gameScene.eventObjects.filter(({ spriteNum }) => spriteNum > 0),
  }
}
