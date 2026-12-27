import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { bossObserver } from './boss-entrances/observe.mjs'
import { verifyPassDeparture } from './mountain-patrol.mjs'

test('战后旁白只归属原胜利续体，下一名交互对象的搜身提示不占用战利品回执', () => {
  const gs = { wNumScene: 102, mode: 'event', eventCursor: { triggerOwnerId: 1858, ip: 41726 } }
  const host = vm.createContext({
    __tpgs: gs,
    performance,
    structuredClone,
    TextEncoder,
    addEventListener() {},
  })
  vm.runInContext(
    bossObserver({ engine: 'game', scene: 's101', gameScene: 102, owner: 'e1858', seed: 4 }),
    host,
  )
  const draw = (currentLineText) => host.__bossNarration({ currentLineText, shownLines: [] })
  const notes = () => structuredClone(host.__defeat.trace().events).map((e) => [e.kind, e.text])
  host.__battleGameTerminal(gs, 'won')
  gs.eventCursor = { triggerOwnerId: 1844, ip: 15792 }
  draw('搜得布包')
  assert.deepEqual(notes(), [])
  gs.battleState = { phase: 'won' }
  draw('战中击败提示')
  delete gs.battleState
  gs.eventCursor = { triggerOwnerId: 1858, ip: 41726 }
  host.__battleGameTerminal(gs, 'won')
  gs.eventCursor.ip = 41127
  draw('续体奖励')
  draw('续体奖励')
  assert.deepEqual(notes(), [
    ['defeated-note-drawn', '战中击败提示'],
    ['reward-note-drawn', '续体奖励'],
  ])
})

test('同样的四次遇敌不能掩盖古董商路段首键晚了一拍', () => {
  // Game 086. Loading the bridge has already advanced both patrols twice.
  const gs = {
    walkingFrame: { stepFrame: 0 },
    allEventObjects: { 1849: { autoCursor: { ip: 42411 } }, 1853: { autoCursor: { ip: 41124 } } },
  }
  const report = {
    engine: 'game',
    patrolDeparture: {
      start: 3618,
      at: 4382.5,
      previous: [42411, 0, 41125],
      next: [42412, 0, 41124],
    },
  }
  const view = { sceneVisit: 2, scene: 's101' }
  const step = {
    ...view,
    kind: 'actor',
    source: 'commit:tickSceneInput',
    id: 'party',
    before: { position: [1792, 1744] },
    state: { position: [1776, 1736] },
  }
  const check = (late, payload = gs) =>
    verifyPassDeparture(
      report,
      {
        gameRestores: [{ payload: { gs: payload } }],
        events: [
          { ...view, kind: 'control', order: 56, state: true },
          {
            ...step,
            tick: 69144 + Number(late),
            order: late ? 1543 : 1425,
            atMs: late ? 4584 : 4484,
          },
        ],
        causes: [3458, 3559, 3658, 3775, 3875, 3975, 4075, 4158, 4275, 4375, 4475, 4575]
          .slice(0, late ? 12 : 11)
          .map((atMs, i) => ({
            ...view,
            phase: 'auto-batch-start',
            order: 215 + i * 110,
            tick: 69134 + i,
            atMs,
          })),
        inputs: [
          {
            type: 'keydown',
            key: 'ArrowLeft',
            order: late ? 1418 : 1308,
            atMs: late ? 4519 : 4385,
          },
        ],
      },
      '086',
    )
  check(false)
  assert.throws(() => check(true), /late patrol departure/)
  const shifted = structuredClone(gs)
  shifted.allEventObjects[1853].autoCursor.ip++
  assert.throws(() => check(false, shifted), assert.AssertionError)
})
