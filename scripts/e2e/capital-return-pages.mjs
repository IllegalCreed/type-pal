import assert from 'node:assert/strict'
import { sideSource } from './baihe-side-evidence.mjs'
import { actingRun } from './capital-acting.mjs'
import { exchangePages } from './capital-exchange-pages.mjs'
import { confirm, runOrder } from './mountain-dialogue.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { reforgeRun } from './yangzhou-command-path.mjs'
import { askKey } from './yangzhou-visits.mjs'
export async function requestSource(spec, stage) {
  const source = await sideSource(spec, stage.scripts)
  const ordered = source.groups
  const notices = ordered.filter((g) => g.slot === 'narration')
  const questions = {}
  for (const ip of stage.prompts ?? []) {
    const q = ordered.find((g) => g.rows.at(-1).ip === ip - 1)
    assert(q)
    questions[ip] = q
  }
  const groups = ordered.filter(
    (g) => !notices.includes(g) && !Object.values(questions).includes(g),
  )
  assert.equal(groups.length, spec.pages)
  return { ...source, stage, ordered, groups, notices, questions }
}
export async function requestPages(ctx, source) {
  const { stage } = source,
    { r, steps } = ctx
  const game = r.engine === 'game'
  const actions = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  const key = askKey(r.engine)
  const expected = [],
    phases = []
  for (const [phase, n, scene, owner, answer] of stage.input) {
    const add = (key, reason) => expected.push([phase, scene, key, reason, key])
    if (owner) add(key, `ask e${owner}`)
    for (let i = 0; i < n; i++) {
      add(key, confirm)
      phases.push(phase)
    }
    if (answer) {
      add('ArrowRight', 'select Yes')
      add('Enter', `answer ${answer}`)
    }
  }
  assert.deepEqual(
    actions.map(([a, d]) => [a.phase, a.scene, a.key, a.reason, d.key]),
    expected,
  )
  assert.deepEqual(
    r.pages.map((p) => p.id),
    phases,
  )
  const commands = stage.calls.filter(
    ([, owner, ip]) => game || owner !== null || source.commands[ip].op !== 'end',
  )
  const runs = runOrder(ctx, commands)
  verifyRequestPath(ctx, source, commands, runs)
  const sounds = bindBattleSounds(ctx.recording.events)
  const expectedSound = stage.sounds ?? []
  for (const channel of [sounds.requests, sounds.sounds]) {
    assert.deepEqual(
      channel.map((e) => e.asset),
      expectedSound,
    )
  }
  return { runs, ...(await exchangePages(ctx, source)) }
}
// All accepted answers on these routes fall through. The staircase and
// the two ritual chests each call one shared subroutine before returning.
function sequence(commands, first, called = false) {
  const ips = []
  for (let ip = first; ip < commands.length; ip++) {
    const q = commands[ip]
    ips.push(ip)
    if (q.opcode === 4) {
      assert(!called)
      if (q.operands[0] === 36505) {
        assert(ip === first && [20874, 20881].includes(ip))
        assert.deepEqual(q.operands, [36505, 0, 0])
        assert.deepEqual(commands[36507], { op: 'raw', opcode: 71, operands: [78, 0, 0] })
      } else if (first === 20564) {
        const dance = { 20618: 20713, 20619: 20750, 20620: 20713 }
        assert(Object.hasOwn(dance, ip))
        assert.deepEqual(q.operands, [dance[ip], 0, 0])
      } else assert([36365, 36393, 36411].includes(q.operands[0]))
      ips.push(...sequence(commands, q.operands[0], true))
    }
    if (q.op === 'end') return ips
  }
  assert.fail('unterminated original interaction')
}
export function verifyRequestPath(ctx, source, rows, runs) {
  const { story, r } = ctx,
    game = r.engine === 'game'
  for (const [i, run] of runs.entries()) {
    const [scene, owner, ip, behavior = 'default', stage = 'initial'] = rows[i]
    const chain = story.causes.filter((c) => c.runId === run.runId)
    const issued = chain.filter((c) => c.phase === 'command')
    if (game) {
      for (const cmd of issued)
        assert.deepEqual(
          [cmd.actor, cmd.channel, cmd.command],
          [owner, 'trigger', source.commands[cmd.ip]],
        )
      assert.deepEqual(
        compact(issued, (c) => c.ip),
        sequence(source.commands, ip),
        `L${ip}`,
      )
    } else if ([19054, 20360, 20564].includes(ip)) {
      const entity = source.definitions[scene].entities.find((e) => e.id === `e${owner}`)
      const script = entity.behaviors.trigger[behavior].flow.stages.find((s) => s.id === stage)
      actingRun(chain, script, stage, source.stage.answers?.[ip], story)
    } else if (owner) {
      const answer = source.stage.answers?.[ip]
      reforgeRun(
        chain,
        source,
        scene,
        `e${owner}`,
        behavior,
        stage,
        answer,
        source.stage.repeats?.[ip],
      )
    } else {
      const hook = source.definitions[scene].hooks.onEnter.variants[behavior].flow.stages.find(
        (s) => s.id === stage,
      )
      if (hook.body.some((c) => ['sceneTimeline', 'dialog'].includes(c.kind))) {
        actingRun(chain, hook, stage, undefined, story)
        continue
      }
      const end = chain.at(-1)
      assert.deepEqual(
        issued.map((c) => c.occurrence.command.command ?? c.occurrence.command),
        [...(hook.entry?.prepare ?? []), ...hook.body],
      )
      assert.deepEqual([end.phase, end.resolved, end.aborted], ['run-ended', true, false])
    }
  }
}
