import assert from 'node:assert/strict'
import { defend } from './capital-butterfly.mjs'
import { encounterFiles, encounterObserver } from './capital-encounter.mjs'
import { acceptErrand } from './capital-parcel.mjs'
import { watchTrail } from './guiyin-hike.mjs'
import { farewell } from './shushan-halls.mjs'
import { observeSideStoryUi } from './side-stories/choices.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { rewardObserver, winRewardBattle } from './story-reward-battle.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { battles, bossRows, fightsFor, spriteFiles } from './tower-fights.mjs'
import { main, next, ranges } from './tower-routes.mjs'
import { askKey, branch, point } from './yangzhou-visits.mjs'

export const formation = ['li-xiaoyao', 'lin-yueru']
export const swordFight = {
  party: formation,
  roster: bossRows[0][4],
  contact: ['s147', 'e2407', [118, 25, 0]],
  entry: 23340,
  team: 163,
  field: 40,
  music: 48,
  won: 23386,
  hooks: [[0, 42565, 42420]],
  rewardItem: '216',
}

export const tracks = {
  158: 69,
  161: 69,
  162: 69,
  163: 69,
  146: 80,
  165: 80,
  166: 80,
  147: 80,
  167: 80,
  148: 79,
  154: 79,
  156: 78,
  168: 78,
  145: 81,
}

// Exclude timers and the choice from the number of manual confirmations.
// At L23538, the last world cue remains visible over battle entry. It
// receives its single confirmation inside battle, before the two taunts.
const dialogue = {
  125: [22647, 22650, 1],
  129: [23623, 23693, 15],
  133: [23340, 23498, 26],
  137: [23512, 23618, 18, 4],
  138: [23297, 23339, 2],
  140: [23694, 23782, 18],
  141: [23827, 23913, 19],
  142: [23786, 23807, 5],
}

export const switches = {
  2533: {
    planks: [2527, 2528, 2529, 2530],
    blocks: [2531, 2532],
    next: [
      [37, 2531],
      [40, 2532],
    ],
  },
  2526: {
    planks: [2522, 2523],
    blocks: [2525, 2524],
    next: [
      [16, 2525],
      [17, 2524],
    ],
  },
  2540: {
    planks: [2534, 2535, 2536, 2537],
    blocks: [2538, 2539],
    next: [
      [76, 2538],
      [79, 2539],
    ],
  },
}

const fresh = [
  ['U1', [123, 93], 'up'],
  ['R1', [25, -3], 'right'],
  ['R1', [66, 23], 'right'],
  ['U1', [72, -3], 'up'],
  ['D1', [72, -5], 'down'],
  ['D1', [63, -26], 'down'],
  ['D1', [77, 14], 'down'],
  ['L1', [119, 25], 'left'],
  ['D1', [120, 27], 'down'],
  ['R1', [72, 18], 'right'],
  ['D1', [58, -21], 'down'],
  ['D1', [117, 62], 'down'],
  ['L1', [120, 62], 'left'],
  ['L1', [52, 26], 'left'],
  ['U1', [132, 40], 'up'],
  ['L1', [99, 34], 'left'],
  ['L1', [89, 5], 'left'],
  ['R1', [101, 34], 'right'],
  ['U1', [117, 96], 'up'],
  ['L1', [82, 54], 'left'],
  ['D1', [64, 22], 'down'],
  ['R1', [68, -30], 'right'],
  ['D1', [68, 40], 'down'],
  ['R1', [88, 58], 'right'],
]

function partition() {
  const urn = main.find((r) => r.owner === 2433)
  const last = main.at(-1)
  const before = point('s148', 117, 61, 'down')
  const id = 'reach-urn'
  const stop = {
    id,
    start: urn.start,
    end: before,
    foot: before,
    how: 'stop',
    leg: [id, urn.moves.replace(/D35$/u, 'D34'), before.position],
  }
  const free = { ...urn, start: before, leg: [urn.id, 'D1', ...urn.leg.slice(2)] }
  const exit = {
    ...next,
    start: last.start,
    leg: [next.id, last.moves.replace(/L4$/u, 'L5'), ...next.leg.slice(2)],
  }
  return main.flatMap((r) => (r === urn ? [stop, free] : r === last ? [exit] : [r]))
}

function buildTower() {
  let previous = farewell
  return partition().map(({ id, leg, start, end, foot, how, owner, ip }, i) => {
    assert.deepEqual(previous.end, start)
    const fragment = String(125 + i)
    const s = Number(start.scene.slice(1))
    const dest = Number(end.scene.slice(1))
    const [first, last, pages = 0, battlePages = 0] = dialogue[fragment] ?? []
    const isBoss = owner === 2407 || owner === 2433
    const row = branch(previous, {
      fragment,
      name: `shushan-${id}`,
      endEvent: `after-${id}`,
      end,
      track: tracks[s],
      ranges: ranges.filter(
        ([scene]) => scene === s || scene === dest || (owner === 2705 && scene === 164),
      ),
      legs: [leg],
      standing: owner === 2645 ? { [id]: 0 } : {},
      visits: [],
      step: fresh[i],
    })
    // L22667 ends the first ascent after 100 world beats. The next two
    // pans and the long fade still have their own landing deadline.
    if (owner === 2705) row.walks[0].cameraCheckpoint = { scene: 's164', x: 896, y: 192 }
    if (switches[owner]) row.walks[0].pressurePlate = true
    // The observer must see every actual first-menu contact. Do not predict
    // which pursuers move into range from their starting positions.
    const possible = Object.values(battles)
      .filter((q) => q.row[0] === s)
      .map((q) => q.row[1])
    const fights =
      possible.length && !isBoss
        ? fightsFor([s], possible)
        : {
            roles: formation,
            gameParty: [0, 2],
            encounters: [],
            field: {},
          }
    const spec = {
      ...row,
      entry: 'shushan-tower',
      foot,
      how,
      owner,
      ip,
      pages,
      battlePages,
      fights,
      scenePages: first ? [[first, last, start.scene]] : [],
      ...(owner && { actor: `e${owner}` }),
      ...(isBoss && { battleScene: start.scene }),
      ...(owner === 2407 && { quickVictory: (ctx) => winRewardBattle(ctx, swordFight) }),
      extraSources: [
        ...encounterFiles,
        ...spriteFiles(isBoss ? bossRows.filter(([, id]) => id === owner) : fights.encounters),
      ],
    }
    previous = spec
    return spec
  })
}
const order = buildTower()
export const tower = Object.fromEntries(order.map((spec) => [spec.fragment, spec]))
export const towerExit = tower['148']
export const towerMain = order.map((spec) => ({
  spec,
  run: (args, live) => runTower(spec, args, live),
}))

export function observeTower(spec, engine) {
  if (spec.owner === 2407)
    return [encounterObserver(spec, engine), rewardObserver(engine, swordFight)].join(';')
  if (spec.owner === 2433)
    return [encounterObserver(spec, engine), `(${observeSideStoryUi})()`].join(';')
  return watchTrail(
    { ...spec, ranges: spec.ranges.map(([s, lo, hi]) => [`s${s}`, lo, hi]) },
    engine,
  )
}

export function endure(live) {
  assert(live.turn >= 1 && live.turn <= 9)
  // The jar encounter ends by script at the start of turn ten. On this
  // route guarding every round can wipe both heroes one spell too early.
  const { turn, selectingPlayerId: actorId } = live
  if (turn === 4 || turn === 6 || turn === 8) {
    return { turn, actorId, kind: 'cast', skillId: '299', targetId: actorId, targetSide: 'player' }
  }
  return defend(live)
}

// On the first question, the ghost's idle two-beat cycle is allowed
// to advance for one beat between the replies. Game updates the ghost
// once after Search goes down and before the conversation starts. Let
// that update set its rest pose so the reply uses the loop return.
export async function askThinkingGhost({ engine, page, press }) {
  if (engine === 'game') {
    for (const next of [35634, 35633]) {
      await page.waitForFunction(
        (ip) => window.__tpgs.allEventObjects[2495].autoCursor?.ip === ip,
        next,
        { timeout: 2000 },
      )
    }
  }
  await press(askKey(engine), 'ask e2495')
}

async function perform(ctx, spec) {
  const { engine, advance, control, battle, press, page } = ctx
  const { owner, foot, how, pages, walks } = spec
  if (spec.fights.encounters.length) await crossEncounters(ctx, walks)
  else await ctx.walk(walks[0])
  if (how === 'ask') {
    await control(foot)
    if (spec.ip === 23694) await askThinkingGhost(ctx)
    else await press(askKey(engine), `ask e${owner}`)
  }
  if (owner === 2407) {
    await advance('discovered-sword', 7)
    await battle()
    await advance('meet-waner', 19)
  } else if (owner === 2433) {
    const prior = await page.evaluate(() => window.__sideStoryUi.readChoice().id)
    await advance('voice-in-urn', 1)
    await acceptErrand(ctx, 'free-king', 23518, prior)
    await advance('ghost-king-offer', 2)
    await battle(endure, 'terminated')
    await advance('ghost-king-debt', 15)
  } else if (pages) await advance(walks[0].id, pages, foot.scene)
  await control(spec.end)
  const plate = switches[owner]
  if (plate) {
    // The automatic jobs outlive the switch interaction. Save only after
    // the four native retractions have finished, including off-screen planks.
    await page.waitForFunction(
      ({ game, planks }) =>
        planks.every((id) =>
          game
            ? window.__tpgs.allEventObjects[id].autoCursor?.ip === 36517
            : window.__rfWorld.script.behaviors.entities.s156?.[`e${id}`]?.auto?.cursor?.at
                ?.kind === 'completed',
        ),
      { game: engine === 'game', planks: plate.planks },
      { timeout: 5000 },
    )
  }
}

export function checkTowerKit(spec, r) {
  const { before, after, outcome, encounters = [], pages, battlePages } = r
  assert.deepEqual([pages.length, battlePages.length], [spec.pages, spec.battlePages])
  const expected = structuredClone(before)
  assert.deepEqual(expected.party, formation)
  const give = (id) => {
    expected.inventory[id] = (expected.inventory[id] ?? 0) + 1
  }
  if (spec.owner === 2407) {
    assert.equal(outcome, 'victory')
    give(186)
    give(216)
    expected.money += bossRows[0][5]
  } else if (spec.owner === 2433) assert.equal(outcome, 'terminated')
  else if (spec.owner === 2493) give(290)
  for (const { id } of encounters) expected.money += battles[Number(id.slice(1))].row[5]
  if (encounters.length || spec.owner === 2407) {
    for (const id of before.skills) assert(after.skills.includes(id))
    expected.skills = after.skills
  }
  assert.deepEqual(after, expected)
}

export function runTower(spec, args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((id) => Number(id.slice(4))),
    beats: Array(spec.pages + spec.battlePages).fill(0),
    observation: (engine) => observeTower(spec, engine),
    async story(ctx) {
      const { engine, page, report } = ctx
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      await perform(ctx, spec)
      report.after = await readTravelKit(page, engine)
      checkTowerKit(spec, report)
    },
  })
}

if (directStoryCommand(import.meta.url)) {
  const [fragment, ...args] = process.argv.slice(2)
  assert(Object.hasOwn(tower, fragment))
  await runTower(tower[fragment], args)
}
