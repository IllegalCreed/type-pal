// @vitest-environment jsdom
import { type AuthorCommand, gridToPixel, spriteScreenY, validateSprites } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import authorSprites from '../../../projects/pal/content/sprites.json' with { type: 'json' }
import { innEntity } from './__tests__/inn-script.js'
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { projectData, shellProject, shellScene } from './__tests__/runtime-shell/project.js'
import { quickRestoreAfterStep } from './__tests__/runtime-shell/quick-restore.js'
import { advance, installShellHost, state } from './__tests__/runtime-shell/scenarios.js'
import { loadCurrentProjectFrom } from './project-loader.js'

const doors = ['e73', 'e74']
let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})

function door(id: string) {
  const entity = innEntity('s003', id)
  if (!('sprite' in entity)) throw new Error(`canonical door ${id} has no sprite`)
  // 缩小地图时会重写位置和触发方案，不能改动其他用例共用的作者对象。
  return structuredClone(entity)
}

function opening(caller: string): AuthorCommand[] {
  const owner = innEntity('s003', caller)
  const flow =
    caller === 'e60'
      ? owner.behaviors?.auto?.['legacy-003']?.flow
      : owner.behaviors?.trigger?.default?.flow
  if (!flow || flow.kind !== 'stages') throw new Error(`canonical opening ${caller} missing`)
  const stage = flow.stages.find((candidate) => candidate.id === flow.initial)
  if (!stage) throw new Error('canonical opening stage missing')
  return stage.body.filter(
    (command) =>
      'target' in command &&
      typeof command.target === 'object' &&
      'scene' in command.target &&
      command.target.scene === 's003' &&
      doors.includes(command.target.entity),
  )
}

function fixtureOpening(caller: string): AuthorCommand[] {
  // 只把门的指令地址映射到小地图。随从的开门片段也由门触发，行走与转身时机另测。
  return opening(caller).map((command) => {
    switch (command.kind) {
      case 'setEntityState':
      case 'setEntityFacing':
      case 'selectEntityPage':
        if (command.target === 'self') throw new Error('door command requires a concrete address')
        return { ...command, target: { scene: 'a', entity: command.target.entity } }
      default:
        throw new Error(`unexpected door command ${command.kind}`)
    }
  })
}

async function bootDoors(caller: string, afterOpening: AuthorCommand[] = []) {
  const shell = await installShellHost()
  host = shell
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  // 读取 sprites 提交的实体帧。画布像素另由实机演出验收。
  const render = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const first = shellScene('a')
  const interactingDoor = caller === 'e60' ? 'e73' : caller
  first.entities = doors.map((id) => {
    const entity = door(id)
    if (!entity.behaviors?.trigger?.default) throw new Error('canonical door trigger missing')
    entity.pos = {
      col: id === interactingDoor ? 2 : 4,
      row: id === interactingDoor ? 3 : 4,
      height: 0,
    }
    entity.behaviors.trigger.default.flow = {
      kind: 'stages',
      initial: 'initial',
      stages: [
        {
          id: 'initial',
          body: [
            ...fixtureOpening(id === interactingDoor ? caller : id),
            ...(id === interactingDoor ? afterOpening : []),
          ],
        },
      ],
    }
    return entity
  })
  first.entities.push({ id: 'temporary', sprite: 'walker', pos: { col: 5, row: 5, height: 0 } })
  first.hooks = {
    onEnter: {
      initial: 'setup',
      variants: {
        setup: {
          label: 'One-time shell setup',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'once',
            stages: [
              {
                id: 'once',
                body: [
                  { kind: 'giveMoney', delta: 7 },
                  { kind: 'setEntityFrame', target: { scene: 'a', entity: 'temporary' }, frame: 1 },
                ],
                next: { kind: 'complete' },
              },
            ],
          },
        },
      },
    },
  }
  const fixture = await shellProject({ first })
  const definitions = validateSprites(authorSprites).filter((sprite) =>
    ['sprite-53', 'sprite-54'].includes(sprite.id),
  )
  fixture.files['content/sprites.json'] = [
    ...Object.values(fixture.project.spritesById),
    ...definitions.map((sprite) => ({ ...sprite, asset: 'sprite' })),
  ]
  const project = await loadCurrentProjectFrom(fixture.source)
  const pristine = structuredClone(projectData(project))
  await (await import('./main.js')).bootGame(project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await advance(
    shell,
    () => state().world.script?.behaviors.scenes?.a?.onEnter?.cursor?.at?.kind === 'completed',
  )
  await shell.frame(100)
  await drain()
  const frame = (id: string): number | undefined => {
    const input = render.mock.calls.at(-1)?.[0]
    const result = render.mock.results.at(-1)
    if (!input || result?.type !== 'return') throw new Error('actual world renderer has not run')
    const entity = input.entities.find((candidate) => candidate.id === id)
    if (!entity) throw new Error(`rendered entity ${id} missing`)
    const definition = input.entitySprite(id)
    const loaded = definition && input.loadedSprite(definition)
    if (!loaded) throw new Error('actual door sprite not loaded')
    const pixel = gridToPixel(entity.pos)
    const draw = result.value.find(
      (sprite) =>
        sprite.eventObject &&
        sprite.worldX === pixel.x &&
        sprite.worldY === spriteScreenY(entity.pos),
    )
    return draw ? loaded.frames.indexOf(draw.frame) : undefined
  }
  return {
    host: shell,
    interactingDoor,
    frame,
    assertPristine: () => expect(projectData(project)).toEqual(pristine),
  }
}

async function saveAndRestore(h: ShellHost) {
  const payload = await quickRestoreAfterStep(h)
  expect(state().player.pos).toEqual(payload.position.pos)
  expect(state().world.money).toBe(57)
}

test('untouched doors remain closed after real F5/F9 while the saved explicit NPC pose is retained', async () => {
  const booted = await bootDoors('e73')
  const { host } = booted
  for (const id of doors) expect(booted.frame(id)).toBe(0)
  expect(booted.frame('temporary')).toBe(1)
  await saveAndRestore(host)
  for (const id of doors) {
    expect(booted.frame(id)).toBe(0)
    expect(state().world.script?.behaviors.entities?.a?.[id]?.page).toBeUndefined()
  }
  expect(booted.frame('temporary')).toBe(1)
  booted.assertPristine()
})

test.each([
  'e73',
  'e74',
  'e60',
])('%s 的开门指令经 F5、移动和 F9 后保留门页和旁人姿势，不重复发钱', async (caller) => {
  const booted = await bootDoors(caller)
  const { host, interactingDoor: target } = booted
  await key(host, 'Enter')
  await advance(host, () => !state().script.running && doors.every((id) => booted.frame(id) === 1))
  expect(booted.frame('temporary')).toBe(1)
  await saveAndRestore(host)
  for (const id of doors) {
    expect(booted.frame(id), `${caller}/${id} actual rendered frame after restore`).toBe(1)
    expect(state().world.script?.entityState.a?.[id]).toBe(1)
    expect(state().world.script?.behaviors.entities?.a?.[id]?.page).toBe('open')
    expect(state().world.script?.behaviors.entities?.a?.[id]?.trigger?.cursor).toEqual(
      id === target ? { behavior: 'default', at: { kind: 'stage', stage: 'initial' } } : undefined,
    )
  }
  expect(booted.frame('temporary')).toBe(1)
  // 打开页仍由同一扇门响应输入，不能只凭画面未变判断二次交互成功。
  const { ScriptRunnerCore } = await import('./script-runner-core.js')
  const invocations = vi.spyOn(ScriptRunnerCore.prototype, 'runFlow')
  await key(host, 'Enter')
  await advance(host, () => !state().script.running)
  expect(invocations).toHaveBeenCalledOnce()
  const call = invocations.mock.calls[0]
  expect(call?.[1].self).toEqual({ scene: 'a', entity: target })
  expect(call?.[0].timing).toBe('interactive')
  for (const id of doors) expect(booted.frame(id)).toBe(1)
  expect(state().world.money).toBe(57)
  booted.assertPristine()
})

test.each([
  'hidden',
  'closed',
] as const)('existing page/state model restores %s doors without inventing a canonical close storyline', async (mode) => {
  // 人工追加隐藏或继承页，仅验证已有的状态模型。
  const controls: AuthorCommand[] = doors.flatMap((entity) => [
    ...(mode === 'closed'
      ? [
          {
            kind: 'selectEntityPage' as const,
            target: { scene: 'a', entity },
            selection: { kind: 'inherit' as const },
          },
        ]
      : []),
    { kind: 'setEntityState', target: { scene: 'a', entity }, state: mode === 'hidden' ? 0 : 2 },
  ])
  const booted = await bootDoors('e73', controls)
  const { host } = booted
  await key(host, 'Enter')
  await advance(host, () => !state().script.running)
  await host.frame(100)
  await drain()
  for (const id of doors) expect(booted.frame(id)).toBe(mode === 'hidden' ? undefined : 0)
  await saveAndRestore(host)
  for (const id of doors) {
    expect(booted.frame(id)).toBe(mode === 'hidden' ? undefined : 0)
    expect(state().world.script?.entityState.a?.[id]).toBe(mode === 'hidden' ? 0 : 2)
    expect(state().world.script?.behaviors.entities?.a?.[id]?.page).toBe(
      mode === 'hidden' ? 'open' : undefined,
    )
  }
  booted.assertPristine()
})

test('all three canonical opening chains select pages at the original frame leaves, with stable one-frame base actions', () => {
  for (const caller of ['e60', ...doors]) {
    expect(opening(caller)).toEqual(
      doors.flatMap((entity) => [
        { kind: 'setEntityState', target: { scene: 's003', entity }, state: 1 },
        { kind: 'setEntityFacing', target: { scene: 's003', entity }, facing: 'down' },
        {
          kind: 'selectEntityPage',
          target: { scene: 's003', entity },
          selection: { kind: 'use', value: 'open' },
        },
      ]),
    )
  }
  const sprites = validateSprites(authorSprites)
  for (const id of doors) {
    const entity = door(id)
    expect(entity.initialPage).toBe('default')
    expect(entity.collide).toBe(true)
    const closed = entity.pages?.find((page) => page.id === 'default')
    const open = entity.pages?.find((page) => page.id === 'open')
    expect(closed?.animation).toBeUndefined()
    expect(open).toEqual({
      id: 'open',
      label: '已打开',
      trigger: 'default',
      triggerActivation: { on: 'interact', range: 1 },
      animation: { sprite: entity.sprite, action: 'open', loop: false },
    })
    const sprite = sprites.find((definition) => definition.id === entity.sprite)
    expect(sprite?.poses?.open).toEqual({ label: '已打开', steps: [{ frame: 1, durationMs: 100 }] })
  }
})
