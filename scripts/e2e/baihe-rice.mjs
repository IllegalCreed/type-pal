import { observe, visit } from './baihe-services.mjs'
import { serviceSources, serviceSpec } from './baihe-services-route.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

const counter = (id, start, holds, position) => ({
  id,
  scene: 's050',
  start,
  holds,
  completion: { scene: 's050', position, mode: 'ready' },
})
const first = { scene: 's050', position: [80, 24], facing: 'up' }
const next = { scene: 's050', position: [84, 21], facing: 'down' }
const desk = counter(
  'rice-front',
  [76, 26],
  [
    ['ArrowRight', 4],
    ['ArrowUp', 2],
  ],
  first.position,
)
const around = counter(
  'rice-back',
  first.position,
  [
    ['ArrowLeft', 4],
    ['ArrowUp', 4],
    ['ArrowRight', 8],
    ['ArrowDown', 1],
  ],
  next.position,
)
const questions = [
  { id: 'decline', owner: 845, at: first, no: true },
  { id: 'pay', owner: 845, at: first },
  { id: 'short', owner: 846, at: next },
]
export function riceSpec() {
  const base = serviceSpec('arms')
  return {
    ...base,
    name: 'baihe-rice',
    entry: 'baihe-rice',
    fragment: '038-rice',
    visits: base.visits.slice(0, 2).map((v) => ({ ...v, select: '228' })),
    contacts: [
      ['s049', 829],
      ['s050', 844, 845, 846],
    ],
    walks: [...base.walks.slice(0, 2), desk, around],
    questions,
    end: next,
    freshStep: counter('rice-return', next.position, [['ArrowUp', 1]], [84, 20]),
    freshFacing: 'up',
    startEvent: 'rice-start',
    endEvent: 'rice-control',
  }
}
async function answer(ctx, question) {
  const { engine, report, advance, page, control, until, capture, press } = ctx
  const { id, at, owner, no } = question
  const now = () => page.evaluate(() => performance.now())
  const kit = () => readTravelKit(page, engine)
  const read = () => page.evaluate(() => window.__sideStoryUi.readChoice())
  const show = async (t) => {
    if (capture) await page.waitForFunction((v) => performance.now() >= v + 460, t)
  }
  await advance(id, 0, at.scene)
  await control(at)
  const phase = { id, startedAt: await now(), before: await kit() }
  report.choices.push(phase)
  console.log('ask', owner, id, phase.before.money)
  await press('Enter', `ask e${owner}`)
  const first = await until(
    read,
    (v) => v.id === report.choices.length && !v.selectedYes,
    `show No for ${id}`,
    4600,
  )
  phase.default = first
  await show(first.atMs)
  phase.selected = first
  if (!no) {
    await press('ArrowRight', 'select Yes')
    phase.selected = await until(
      read,
      (v) => v.id === first.id && v.selectedYes,
      `select Yes for ${id}`,
    )
    await show(phase.selected.atMs)
  }
  phase.atMs = await now()
  await press('Enter', `answer ${id}`)
  if (id !== 'pay') await advance(id, 1)
  await control(at)
  phase.endedAt = await now()
  phase.after = await kit()
  await page.evaluate(() => window.__sideStoryUi.finishChoice())
  console.log('finish', owner, id, phase.after.money)
}
export async function runRice(args = process.argv.slice(2)) {
  const spec = riceSpec()
  return runSuzhouStory({
    ...spec,
    args,
    end: () => spec.end,
    fresh: spec.freshStep,
    observation: (engine) => observe(engine, spec),
    scenes: Object.keys(spec.maps),
    maps: Object.values(spec.maps).map((m) => Number(m.slice(4))),
    beats: Array(13).fill(0),
    extraSources: serviceSources,
    async story(ctx) {
      const { engine, page, walk, report } = ctx
      await unlockCaveAudio(page, engine, 12)
      report.shops = []
      report.choices = []
      await walk(spec.walks[0])
      await walk(spec.walks[1])
      for (const turn of spec.visits) await visit(ctx, turn)
      await walk(desk)
      for (const question of questions) {
        if (question.at === next) await walk(around)
        await answer(ctx, question)
      }
    },
  })
}
if (directStoryCommand(import.meta.url)) await runRice()
