import assert from 'node:assert/strict'
import { sideSource } from './baihe-side-evidence.mjs'
import { checkHolds } from './miao-holds.mjs'
import { runOrder } from './mountain-dialogue.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { executable } from './script-execution-contract.mjs'
import { actorStage, checkProgram, extraCommands, originalRun } from './shushan-pillar-script.mjs'
import { timedGroup } from './shushan-pillar-source.mjs'
import { compact } from './suzhou-world-draws.mjs'

// Selection after the boss lasts only until the next cave entrance.
// Ordinary combat verifies actual audio. A return without contact must
// still prove that the native selection state was reset before saving.
export function verifyCaveMusic(save, src, afterBattle) {
  const expected = afterBattle ? 37 : 38
  const ip = afterBattle ? 29973 : 28865
  const cue = src.commands[ip]
  assert.deepEqual([cue.opcode, cue.operands], [0x45, [expected, 0, 0]])
  if (save.gs) {
    assert.equal(save.gs.wNumBattleMusic, expected)
    return
  }
  const scene = src.definitions.s201
  const gate = scene.battleMusicStage
  assert.deepEqual(
    [scene.battleMusic, gate],
    [
      'music.pal.037',
      { entity: 'e3353', behavior: 'default', stage: 'initial', otherwise: 'music.pal.038' },
    ],
  )
  const cursor = save.world.script.behaviors.entities.s201?.e3353?.trigger?.cursor
  if (afterBattle)
    assert.deepEqual(
      [cursor?.behavior, cursor?.at?.kind, cursor?.at?.stage],
      ['default', 'stage', 'initial'],
    )
  else assert.equal(cursor, undefined)
}

// L29937 replaces the usual entrance after the council. It happens once.
// Later entrances still dispatch an empty original program at L29952.
const hooks = {
  s186: 27679,
  s202: 28853,
  s206: 28855,
  s211: 28858,
  s212: 28862,
  s201: 28862,
  s214: 30648,
}
const ids = (group) => group.rows.map((r) => r.id)
const serial = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
function path(src, entry) {
  const [scene, , first] = entry
  if (first === 29047) {
    assert.deepEqual(src.commands[first].operands, [39, 29058, 0])
    return [first, ...serial(29058, 29090)]
  }
  if (first === 28862) assert(['s201', 's212'].includes(scene))
  return originalRun(src, first)
}
function operations(src, entry) {
  const stage = actorStage(src, entry)
  if (entry[2] === 29047) {
    const gate = stage.body[0]
    assert.deepEqual(gate.cond, { kind: 'inParty', actorId: 'anu' })
    assert.deepEqual(gate.then.at(-1), {
      kind: 'finishStep',
      next: { kind: 'stage', stage: 'welcomed' },
    })
    return [
      { path: [stage.id, 0], control: gate },
      ...extraCommands({ ...stage, body: gate.then }).map((c) => ({
        ...c,
        path: [stage.id, 0, 'branch', ...c.path.slice(1)],
      })),
    ]
  }
  if (entry[0] === 's201' && entry[2] === 28862) {
    const branch = stage.body.at(-1)
    assert.deepEqual(branch.cond, {
      kind: 'entityState',
      target: { scene: 's201', entity: 'e3353' },
      is: 0,
    })
    const prefix = [stage.id, stage.body.length - 1]
    const again = src.spec.fragment.startsWith('241-second-visit')
    return [
      ...extraCommands({ ...stage, body: stage.body.slice(0, -1) }),
      { path: prefix, control: branch },
      ...(again ? [{ path: [...prefix, 'branch', 0], leaf: branch.then[0] }] : []),
    ]
  }
  return extraCommands(stage)
}
function groups(src, run) {
  const {
    ips,
    entry: [scene],
    leaves,
  } = run
  const pages = sourceDialogueGroups(src.commands, [
    { scene, first: ips[0] === 29047 ? 29058 : ips[0], last: ips.at(-1), initialSlot: 'top' },
  ])
  const text = leaves
    .filter((c) => c.kind === 'dialog')
    .flatMap(({ cue }) =>
      Array.from({ length: Math.ceil(cue.rows.length / 4) }, (_, i) =>
        cue.rows.slice(i * 4, i * 4 + 4).map((q) => q.text),
      ),
    )
  assert.deepEqual(pages.map(ids), text, `original pages L${ips[0]}`)
  for (const q of pages) {
    for (const row of q.rows) assert.equal(src.locale[row.id], row.text, `original text ${row.id}`)
    timedGroup(q, src.commands, {})
  }
  return pages
}
function record(src, entry, program) {
  const first = entry[2],
    step = { entry, ips: path(src, entry) }
  const resume = src.spec.encounter?.start
  if (first === src.spec.encounter?.ip) {
    step.pre = step.ips
    step.post = originalRun(src, resume + 1)
    step.ips = [...step.pre, ...step.post]
  }
  step.authored = first === 29952 ? [] : operations(src, entry)
  // The council stair is three authored cycles, including the short revisit.
  // Bind the exact repeat tree instead of using the two/four-cycle city helper.
  if (first === 29504 || first === 29698) {
    const repeats = step.authored.filter((q) => q.control?.kind === 'repeat')
    assert.deepEqual(
      repeats.map((q) => q.control.count),
      [3],
    )
  }
  step.leaves = step.authored.filter((q) => q.leaf).map((q) => q.leaf)
  step.waits = step.ips.flatMap((ip) => {
    const { opcode, operands } = src.commands[ip]
    if (![5, 9].includes(opcode)) return []
    const redraw = opcode === 5
    return [{ ip, redraw, ms: (operands[redraw ? 1 : 0] || 1) * (redraw ? 60 : 100) }]
  })
  if ([25931, 25937, 25943, 25949].includes(first)) {
    assert.deepEqual(
      step.ips.map((ip) => src.commands[ip].opcode ?? src.commands[ip].op),
      [122, 127, 70, 127, 122, 'end'],
    )
    const [dx, dy, frames] = src.commands[first + 1].operands
    assert.deepEqual(
      step.leaves.map((c) => c.kind),
      ['moveParty', 'cameraPan', 'wait', 'teleportParty', 'cameraSnap', 'nudgeParty', 'moveParty'],
    )
    assert.deepEqual(step.leaves[1], {
      kind: 'cameraPan',
      dx,
      dy: (dy << 16) >> 16,
      frames,
      startImmediately: true,
      carryParty: true,
    })
    // Game holds the last pan image within 0x7f. The authored camera
    // starts on the landing and needs one final beat before the snap.
    step.pan = { ip: first + 1, frames }
    step.waits.push({ ip: first + 1, redraw: false, ms: 100 })
  }
  assert.deepEqual(
    step.leaves.filter((c) => c.kind === 'wait').map((c) => c.ms),
    step.waits.map((q) => q.ms),
    `clock L${first}`,
  )
  let ink = false
  for (const c of step.leaves) {
    if (c.kind === 'dialog') ink = true
    if (c.kind === 'clearDialog') ink = false
    if (['wait', 'moveParty', 'nudgeParty'].includes(c.kind))
      assert(!ink, `uncleared movement or hold L${first}`)
  }
  const box = groups(src, step)
  program.push(step)
  return box
}
export function daliPlan(src) {
  const { spec } = src
  const program = [],
    all = [],
    fields = [],
    contacts = [],
    transfers = []
  const scenes = [spec.start.scene],
    tracks = [spec.track]
  const after = Number.parseInt(spec.fragment, 10) >= 227
  let ended = after && spec.fragment !== '227'
  for (const e of spec.dali) {
    if (!e.owner) continue
    const { scene, at, owner, first, scheme, stage } = e
    const def = src.scenes[scene].eventObjects.find((a) => a.id === owner)
    if (scheme === 'default' && stage === 'initial') assert.equal(def.triggerLabel, `L_${first}`)
    const entry = [scene, owner, first, scheme, stage]
    contacts.push([scene, `e${owner}`, [...at.position, 0]])
    const pages = record(src, entry, program)
    // Each new field contact has returned control and cleared the previous
    // exchange, even if the two scripts are adjacent in the original data.
    for (const page of pages) page.visit = fields.length
    assert.equal(pages.filter((g) => !g.pause).length, e.pages + (e.service?.farewellPages ?? 0))
    if (e.service || e.reward) {
      const { ips, leaves } = program.at(-1)
      const commands = ips.map((ip) => src.commands[ip])
      const calls = commands.flatMap((c) =>
        c.op === 'giveItem'
          ? [[31, c.itemId, c.count, 0]]
          : [30, 38, 39].includes(c.opcode)
            ? [[c.opcode, ...c.operands]]
            : [],
      )
      const prizes = leaves.filter((c) => ['giveItem', 'giveMoney', 'openShop'].includes(c.kind))
      if (e.service) {
        const { shop, mode } = e.service
        assert.deepEqual(calls, [[shop ? 38 : 39, shop, 0, 0]])
        assert.deepEqual(prizes, [{ kind: 'openShop', shop, mode }])
      } else {
        const { item, count } = e.reward
        assert.deepEqual(calls, [item ? [31, item, 0, 0] : [30, count, 0, 0]])
        if (item) assert.equal(count, 1)
        assert.deepEqual(prizes, [
          item ? { kind: 'giveItem', itemId: String(item) } : { kind: 'giveMoney', delta: count },
        ])
        assert.deepEqual(
          leaves.filter((c) => c.kind === 'setEntityState'),
          [{ kind: 'setEntityState', target: { scene, entity: `e${owner}` }, state: 0 }],
        )
      }
    }
    if (e.reward) {
      assert.equal(pages.length, 1)
      assert.deepEqual([pages[0].pause, pages[0].rows[0].text], [1400, e.reward.text])
    }
    all.push(...pages)
    fields.push({ e, pages })
    const target = e.after?.scene
    if (!target || target === scene) continue
    const ip = first === 29703 ? 29748 : first
    assert.equal(`s${src.commands[ip].sceneId - 1}`, target)
    transfers.push({ leg: e.leg, ip, target })
    scenes.push(target)
    const prior = tracks.at(-1)
    const initial =
      target === 's206' ? (first === 29703 ? 29937 : ended ? 29952 : 28855) : hooks[target]
    const music =
      initial === 28862
        ? 83
        : initial === 28855 || initial === 28858
          ? 55
          : initial === 30648 || initial === 27679
            ? 70
            : prior
    tracks.push(music)
    if (!initial) continue
    if (initial === 29937) ended = true
    const box = record(
      src,
      [target, null, initial, initial === 29937 ? 'legacy-001' : 'default', 'initial'],
      program,
    )
    assert.equal(box.length, e.arrival)
    all.push(...box)
  }
  assert.equal(all.filter((g) => !g.pause).length, spec.pages)
  return {
    program,
    all,
    groups: all.filter((g) => !g.pause),
    fields,
    contacts,
    transfers,
    routeScenes: scenes,
    tracks,
  }
}
export async function daliSource(spec) {
  const src = await sideSource(spec, [])
  return { ...src, ...daliPlan(src), battleGroups: [] }
}
function specialProgram(ctx, run, step) {
  const calls = ctx.story.causes.filter((c) => c.runId === run.runId)
  const cmds = calls.filter((c) => c.phase === 'command')
  assert.equal(cmds.length, step.authored.length)
  for (const [i, { path, leaf, control }] of step.authored.entries()) {
    const actual = cmds[i].occurrence
    assert.deepEqual(actual.path, path)
    if (control) assert.deepEqual(actual.command, executable(control))
    else assert.deepEqual(actual.command.command, leaf)
  }
  assert.deepEqual(
    calls.filter((c) => c.phase === 'run-ended').map((c) => [c.resolved, c.aborted]),
    [[true, false]],
  )
}
export function daliRuns(ctx, src) {
  const game = ctx.r.engine === 'game'
  const ledger = src.program.flatMap((q) => {
    if (!game) return q.entry[2] === 29952 ? [] : [q]
    if (!q.pre) return [q]
    return [q.pre, q.post].map((ips) => ({
      ...q,
      entry: [q.entry[0], q.entry[1], ips[0]],
      ips,
      waits: q.waits.filter((w) => ips.includes(w.ip)),
    }))
  })
  const runs = runOrder(
    ctx,
    ledger.map((q) => q.entry),
  )
  const holds = []
  for (const [i, step] of ledger.entries()) {
    const run = runs[i]
    if (game) {
      const actual = ctx.story.causes.filter((c) => c.runId === run.runId && c.phase === 'command')
      assert.deepEqual(
        compact(actual, (c) => c.ip),
        step.ips,
        `L${step.entry[2]}`,
      )
      for (const q of actual) assert.deepEqual(q.command, src.commands[q.ip])
    } else if (
      [29047, 29504, 29698].includes(step.entry[2]) ||
      (step.entry[0] === 's201' && step.entry[2] === 28862)
    )
      specialProgram(ctx, run, step)
    else checkProgram(ctx, src, [run], [step.entry])
    if (step.pan) {
      const { ip, frames } = step.pan
      if (game) {
        holds.push(...checkHolds(ctx, run, [{ ip, redraw: false, ms: frames * 100 }]))
        continue
      }
      const calls = ctx.story.causes.filter((c) => c.runId === run.runId && c.phase === 'command')
      assert.equal(calls[2].tick - calls[1].tick, frames - 1, `pan L${ip}`)
      assert.deepEqual(
        calls.slice(3).map((c) => c.tick - calls[1].tick),
        Array(4).fill(frames),
      )
    }
    if (step.waits.length) holds.push(...checkHolds(ctx, run, step.waits))
  }
  return holds
}
