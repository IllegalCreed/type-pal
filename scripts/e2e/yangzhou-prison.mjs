import assert from 'node:assert/strict'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { decision, guardsMoved, verifyCell } from './yangzhou-fee.mjs'
import { fromCourt } from './yangzhou-street-route.mjs'
import { askKey, branch, playVisits, point } from './yangzhou-visits.mjs'

const street = 's084'
const hall = 's088'
const jail = 's091'
const outer = point(street, 102, 16, 'right')
const inner = point(jail, 112, 52, 'down')
const cell = point(jail, 98, 81, 'up')

// The first trial deposits the party in the street. The final verdict
// leaves both companions in court with the bounty still unclaimed.
// Start both from a parent that has never paid the outer or inner guard.
export function prisonBranch(previous, prisoner) {
  assert(['yueru', 'thief'].includes(prisoner))
  const thief = prisoner === 'thief'
  assert.equal(previous.fragment, thief ? '080' : '078')
  assert.deepEqual(
    previous.end,
    thief ? point('s081', 111, 15, 'down') : point(street, 74, 42, 'down'),
  )
  const gate = thief ? 2 : 0
  const outerFee = { at: outer, ip: 14583, scene: street, leg: gate, owner: 1583, pages: 1 }
  const entrance = {
    at: inner,
    ip: 15388,
    scene: jail,
    leg: gate + 4,
    owner: 1682,
    automatic: true,
    yes: thief,
    delta: thief ? -300 : 0,
    pages: thief ? 1 : 2,
    first: thief ? 15390 : 15398,
    last: thief ? 15393 : 15408,
    id: thief ? 'inner-paid' : 'inner-exempt',
  }
  const decline = {
    ...outerFee,
    id: 'outer-denied',
    yes: false,
    delta: 0,
    first: 14578,
    last: 14580,
  }
  const pay = { ...outerFee, id: 'outer-paid', yes: true, delta: -100, first: 14585, last: 14592 }
  const spec = branch(previous, {
    fragment: `${previous.fragment.slice(0, 3)}-${prisoner}`,
    name: `yangzhou-${prisoner}`,
    endEvent: `prison-${prisoner}`,
    end: cell,
    track: thief ? 31 : 54,
    ranges: [
      ...(thief ? [[81, 1517, 1544, 84]] : []),
      [84, 1573, 1617, 80],
      [88, 1646, 1647, 82],
      [91, 1665, 1687, 83],
    ],
    legs: [
      ...(thief
        ? [
            ['leave-court', 'D16 R2 D18 L2 D7', [74, 42], 1517, street],
            ['sealed-house', `${fromCourt} U28 L9 U3 L21 U8`, [63, 6]],
          ]
        : []),
      // After the trial e1605 and e1606 travel to (94,16), then west.
      // Turn north after the wall and return beyond both walking lanes.
      ['visit-permit', thief ? 'R12 D10 R13 U2 R11 D2 R3' : `${fromCourt} U29 R9`, outer.position],
      ['watch-patrol', 'R15', [117, 16]],
      ['enter-prison', 'U8', [128, 99], 1577, hall],
      ['cross-hall', 'U18 L11 D3 L5 D1', [112, 46], 1647, jail],
      ['inner-guard', 'D6', inner.position, 1682, jail, 'dialogue'],
      ['cell-stairs', 'R16 U24 R1', [135, 46], 1666],
      ['prison-bars', 'D21 L10 D5 L11 D10 L16 U1', cell.position],
    ],
    visits: [
      ...(thief
        ? [
            {
              id: 'house-sealed',
              scene: street,
              leg: 1,
              owner: 1615,
              face: 'up',
              first: 14976,
              last: 14979,
              pages: 1,
            },
          ]
        : [decline]),
      pay,
      {
        id: 'outer-again',
        scene: street,
        leg: gate,
        owner: 1583,
        first: 14593,
        last: 14595,
        pages: 1,
      },
      entrance,
      {
        id: 'inner-again',
        scene: jail,
        leg: gate + 4,
        owner: 1682,
        first: thief ? 15394 : 15409,
        last: thief ? 15397 : 15412,
        pages: 1,
      },
      {
        id: `visit-${prisoner}`,
        scene: jail,
        leg: gate + 6,
        owner: thief ? 1681 : 1680,
        face: 'up',
        first: thief ? 15448 : 14604,
        last: thief ? 15454 : 14625,
        pages: thief ? 2 : 4,
      },
    ],
    step: ['D1', [98, 82], 'down'],
  })
  const again = async ({ advance, control, press, engine }, at, owner, id) => {
    await control(at)
    await press(askKey(engine), `ask e${owner}`)
    await advance(id, 1, at.scene)
    await control(at)
  }
  const run = (args = process.argv.slice(2), live) => {
    let opened
    return playVisits(spec, args, live, {
      async beforeLeg({ page, engine }, i) {
        // Wait on the visible corner, off the patrol lane. e1585 walks
        // between columns 114 and 117. Enter on the far turn, without
        // changing the route or holding a direction into the guard.
        if (i === gate + 2) {
          await page.waitForFunction(
            (game) => {
              if (game) {
                const npc = window.__tpgs.npcs.find((n) => n.id === 1585)
                return npc?.x === 1664 && npc.y === 992
              }
              const pos = window.__rfScene.entities.find((n) => n.id === 'e1585')?.pos
              return pos?.col === 114 && pos.row === 10
            },
            engine === 'game',
            { timeout: 12000 },
          )
        }
        // The guard stops the party automatically on the sixth step.
        // Capture the uncharged kit before the walk, not after the modal appears.
        if (i !== gate + 4) return
        opened = {
          before: await readTravelKit(page, engine),
          startedAt: await page.evaluate(() => performance.now()),
        }
      },
      async playLeg(ctx, i) {
        if (i === gate) {
          if (!thief) {
            await decision(ctx, decline)
            // L35633 can resume on either side of the next input. Ask again
            // only after the on-duty guard has visibly turned back.
            await ctx.page.waitForFunction(
              (after) => {
                const { frames, worlds } = window.__palacePresentation.read()
                const f = frames.at(-1)
                const world = f?.painted && worlds[f.world]
                const guard = world?.cast?.find((a) => a.id === 'e1583')
                return (
                  f.atMs >= after &&
                  world?.scene === 's084' &&
                  guard?.facing === 'down' &&
                  guard.frame === 0
                )
              },
              ctx.report.choices[0].endedAt,
              { timeout: 5000 },
            )
          }
          await decision(ctx, pay)
          await guardsMoved(ctx)
          await again(ctx, outer, 1583, 'outer-again')
          return true
        }
        if (i === gate + 4) {
          await decision(ctx, entrance, opened)
          await again(ctx, inner, 1682, 'inner-again')
          return true
        }
        if (i === gate + 6) ctx.report.cellBefore = await verifyCell(ctx, thief, false)
        return false
      },
      async afterLeg(ctx, i) {
        if (i === gate + 6) ctx.report.cellAfter = await verifyCell(ctx, thief, true)
      },
      check(report) {
        const before = report.before
        assert.deepEqual(before.party, thief ? ['li-xiaoyao', 'lin-yueru'] : ['li-xiaoyao'])
        assert.deepEqual(report.after, { ...before, money: before.money - (thief ? 400 : 100) })
        assert.deepEqual(
          report.choices.map((q) => q.selected.selectedYes),
          thief ? [true, true] : [false, true, false],
        )
      },
    })
  }
  return { spec, run }
}
