import assert from 'node:assert/strict'
import { directStoryCommand } from './story-journey.mjs'
import { northRoad } from './yangzhou-north-road.mjs'
import { askKey, branch, playVisits, point } from './yangzhou-visits.mjs'

function hire(bargain) {
  const scene = 's102'
  const end = point(scene, 119, 50, 'up')
  const offer = (id, first, last, pages) => ({
    id,
    leg: 0,
    scene,
    owner: 1882,
    first,
    last,
    pages,
    face: 'up',
  })
  const visits = [
    offer('ask-scholar', 21184, 21207, 5),
    ...(bargain
      ? [
          offer('decline', 21220, 21225, 1),
          offer('reconsider', 21226, 21229, 1),
          offer('new-offer', 21230, 21264, 7),
        ]
      : [offer('take-deposit', 21208, 21219, 2)]),
  ]
  return {
    ...branch(northRoad, {
      fragment: bargain ? '083-bargain' : '083',
      name: bargain ? 'yangzhou-bargain' : 'yangzhou-scholar',
      endEvent: bargain ? 'scholar-hired-later' : 'scholar-hired',
      track: 35,
      end,
      ranges: [[102, 1879, 1903, 97]],
      legs: [['scholar', 'R6 U8 R9 U10', end.position, 1882]],
      visits,
      step: ['D1', [119, 51], 'down'],
    }),
    bargain,
    amount: bargain ? 1500 : 1000,
    follower: bargain ? 83 : 82,
  }
}

export const scholar = hire(false)
export const bargain = hire(true)

// Narrative acknowledgements must expire naturally. A manual Enter here
// can silently mask a missing hold and consume the first key of the next page.
export async function waitNotice(page, text) {
  await page.waitForFunction(
    (text) => {
      const { frames, dialogues } = window.__palacePresentation.read()
      return dialogues[frames.at(-1).dialogue]?.some(
        (s) => s.slot === 'narration' && s.lines.join('') === text,
      )
    },
    text,
    { timeout: 5000 },
  )
  await page.waitForFunction(
    () => {
      const { frames, dialogues } = window.__palacePresentation.read()
      return !dialogues[frames.at(-1).dialogue]?.some((s) => s.slot === 'narration')
    },
    undefined,
    { timeout: 4000 },
  )
}

async function negotiate(ctx, spec) {
  const { page, report, until, engine, control, advance, capture, press } = ctx
  const at = spec.end
  const key = askKey(engine)
  const now = () => page.evaluate(() => performance.now())
  const hold = async ({ atMs }, ms) => {
    if (capture) await page.waitForFunction((deadline) => performance.now() >= deadline, atMs + ms)
  }
  const ask = async () => {
    await control(at)
    await press(key, 'ask e1882')
  }
  const choice = () => page.evaluate(() => window.__sideStoryUi.readChoice())
  const prior = await choice()
  const prompt = { id: 'ask-scholar', startedAt: await now() }
  await ask()
  // No fifth page key. 0x000A immediately displays No over dlg.7826–7828.
  await advance('ask-scholar', 4)
  prompt.default = await until(
    choice,
    (v) => v.id === prior.id + 1 && v.selectedYes === false,
    'L21207 default No',
    12000,
  )
  await hold(prompt.default, 2200)
  prompt.selected = prompt.default
  if (!spec.bargain) {
    await press('ArrowRight', 'select Yes')
    prompt.selected = await until(
      choice,
      (v) => v.id === prompt.default.id && v.selectedYes,
      'L21207 selected Yes',
    )
    await hold(prompt.selected, 500)
  }
  prompt.atMs = await now()
  await press(key, 'answer scholar')
  await page.evaluate(() => window.__sideStoryUi.finishChoice())
  if (spec.bargain) {
    await advance('decline', 1)
    await ask()
    await advance('reconsider', 1)
    await ask()
    await advance('new-offer', 6)
  } else await advance('take-deposit', 1)
  await waitNotice(page, spec.bargain ? '得一千五百文钱' : '得一千文钱')
  await control(at)
  report.scholar = { ...prompt, endedAt: await now() }
  return true
}
function playHire(spec, args, live) {
  return playVisits(spec, args, live, {
    playLeg: (ctx) => negotiate(ctx, spec),
    check({ before, after }) {
      assert.deepEqual(before.party, ['li-xiaoyao', 'lin-yueru'])
      assert.deepEqual(after, { ...before, money: before.money + spec.amount })
    },
  })
}
export function runScholar(args = process.argv.slice(2), live) {
  return playHire(scholar, args, live)
}
export function runBargain(args = process.argv.slice(2), live) {
  return playHire(bargain, args, live)
}
if (directStoryCommand(import.meta.url)) await runScholar()
