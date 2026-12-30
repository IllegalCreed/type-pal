// @vitest-environment jsdom
import { type ActorDef, type AuthorCommand, validateAuthorScenes } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import s144 from '../../../projects/pal/content/scenes/s144.json' with { type: 'json' }
import s149 from '../../../projects/pal/content/scenes/s149.json' with { type: 'json' }
import s251 from '../../../projects/pal/content/scenes/s251.json' with { type: 'json' }
import s252 from '../../../projects/pal/content/scenes/s252.json' with { type: 'json' }
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { installShellHost } from './__tests__/runtime-shell/dom-host.js'
import {
  projectData,
  sceneWithCommands,
  shellActor,
  shellProject,
} from './__tests__/runtime-shell/project.js'
import {
  bootForQuickRestore,
  quickRestoreAfterStep,
} from './__tests__/runtime-shell/quick-restore.js'
import { state } from './__tests__/runtime-shell/scenarios.js'

const actors = ['li-xiaoyao', 'zhao-linger', 'lin-yueru', 'wu-hou'].map((id): ActorDef => {
  const actor = shellActor(id)
  actor.spriteId = id
  return actor
})

function canonicalMutations(json: unknown): AuthorCommand[] {
  const definition = validateAuthorScenes([json])[0]
  const flow = definition?.hooks?.onEnter?.variants.default?.flow
  const stage = flow?.stages.find((step) => step.id === flow.initial)
  if (!stage) throw new Error('missing canonical swim hook')
  // s144 reorders the party before reveal and persists the sprites in the body.
  return [...(stage.entry?.prepare ?? []), ...stage.body].filter(
    (command) =>
      command.kind === 'setActorSprite' ||
      command.kind === 'setActorAppearance' ||
      command.kind === 'setParty',
  )
}

const spriteIds = [
  'sprite-193',
  'sprite-232',
  'sprite-512',
  'sprite-531',
  'sprite-532',
  'sprite-533',
  'sprite-534',
  'sprite-576',
  'li-xiaoyao',
  'lin-yueru',
  'zhao-linger',
  'wu-hou',
]

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})

async function boot(body: AuthorCommand[], party: string[]) {
  host = await installShellHost()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const render = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const fixture = await shellProject({ first: sceneWithCommands('a', body) })
  const manifest = structuredClone(fixture.project.manifest)
  for (const entry of manifest.entryPoints) entry.startWorld.party = [...party]
  fixture.files['manifest.json'] = manifest
  fixture.files['content/actors.json'] = actors
  fixture.files['content/sprites.json'] = [
    { id: 'walker', label: 'Walker', asset: 'sprite', layout: { kind: 'static' } },
    ...spriteIds.map((id) => ({
      id,
      label: id,
      asset: 'sprite',
      layout: { kind: 'static' as const },
    })),
  ]
  const fighters = fixture.files['content/battle-sprites.json']
  if (!Array.isArray(fighters) || fighters.length !== 1) throw new Error('missing shell fighter')
  fighters.push({ ...fighters[0], id: 'player-fighter-5', label: 'Player fighter 5' })
  const { project, pristine } = await bootForQuickRestore(host, fixture.source)
  return { project, pristine, render, host }
}

function renderedParty(render: ReturnType<typeof vi.spyOn>): Record<string, string | undefined> {
  const input = render.mock.calls.at(-1)?.[0]
  if (!input) throw new Error('party renderer has not run')
  return Object.fromEntries(
    state().world.party.map((member) => [member.template, input.partyVisual(member)?.def.id]),
  )
}

test('s252水中入口：李逍遥不在初始队伍仍在setParty后持久化sprite531，切到空场景并读档仍保留', async () => {
  const body: AuthorCommand[] = [...canonicalMutations(s252), { kind: 'loadScene', scene: 'b' }]
  const { pristine, project, render, host } = await boot(body, ['wu-hou'])
  expect(state().sceneId).toBe('b')
  const li = state().world.party.find((member) => member.template === 'li-xiaoyao')
  expect(li?.appearance?.spriteId).toBe('sprite-531')
  expect(renderedParty(render)).toEqual({ 'li-xiaoyao': 'sprite-531', 'wu-hou': 'sprite-576' })
  await quickRestoreAfterStep(host)
  expect(
    state().world.party.find((member) => member.template === 'li-xiaoyao')?.appearance?.spriteId,
  ).toBe('sprite-531')
  expect(renderedParty(render)).toEqual({ 'li-xiaoyao': 'sprite-531', 'wu-hou': 'sprite-576' })
  expect(projectData(project)).toEqual(pristine)
})

test('s251离开水域：吴侯进reserve仍恢复本体，李逍遥恢复本体', async () => {
  const body = canonicalMutations(s251)
  const { pristine, project, render, host } = await boot(body, ['li-xiaoyao', 'wu-hou'])
  const wu = state().world.reserve?.find((member) => member.template === 'wu-hou')
  expect(wu?.appearance?.spriteId).toBe('wu-hou')
  expect(state().world.party[0]?.appearance?.spriteId).toBe('li-xiaoyao')
  expect(renderedParty(render)['li-xiaoyao']).toBe('li-xiaoyao')
  await quickRestoreAfterStep(host)
  expect(
    state().world.reserve?.find((member) => member.template === 'wu-hou')?.appearance?.spriteId,
  ).toBe('wu-hou')
  expect(renderedParty(render)).toEqual({ 'li-xiaoyao': 'li-xiaoyao' })
  expect(projectData(project)).toEqual(pristine)
})

test('s149上岸演出：李逍遥的sprite232只存于当前演出，灵儿reserve保留sprite512/portrait91/battleSprite5', async () => {
  const body: AuthorCommand[] = [
    // These three leaves are the prior s145 water-entry persistence (source 1389–1399).
    { actor: 'zhao-linger', kind: 'setActorAppearance', portrait: 'portrait.pal.091' },
    { actor: 'zhao-linger', kind: 'setActorAppearance', battleSprite: 'player-fighter-5' },
    { actor: 'zhao-linger', kind: 'setActorAppearance', spriteId: 'sprite-512' },
    ...canonicalMutations(s149),
  ]
  const { pristine, project, render, host } = await boot(body, [
    'li-xiaoyao',
    'zhao-linger',
    'lin-yueru',
  ])
  expect(renderedParty(render)['li-xiaoyao']).toBe('sprite-232')
  const linger = state().world.reserve?.find((member) => member.template === 'zhao-linger')
  expect(linger?.appearance).toEqual({
    spriteId: 'sprite-512',
    portrait: 'portrait.pal.091',
    battleSprite: 'player-fighter-5',
  })
  await quickRestoreAfterStep(host)
  expect(renderedParty(render)['li-xiaoyao']).toBe('li-xiaoyao')
  expect(
    state().world.reserve?.find((member) => member.template === 'zhao-linger')?.appearance,
  ).toEqual({
    spriteId: 'sprite-512',
    portrait: 'portrait.pal.091',
    battleSprite: 'player-fighter-5',
  })
  expect(state().world.reserve?.find((m) => m.template === 'lin-yueru')?.appearance?.spriteId).toBe(
    'lin-yueru',
  )
  expect(projectData(project)).toEqual(pristine)
})

test('s144水中队伍：三名队员的持久泳装形象随SAVE12恢复', async () => {
  const body = canonicalMutations(s144)
  const { pristine, project, render, host } = await boot(body, [
    'li-xiaoyao',
    'zhao-linger',
    'lin-yueru',
  ])
  expect(state().world.party.map((m) => m.template)).toEqual([
    'zhao-linger',
    'li-xiaoyao',
    'lin-yueru',
  ])
  expect(renderedParty(render)).toEqual({
    'li-xiaoyao': 'sprite-532',
    'zhao-linger': 'sprite-534',
    'lin-yueru': 'sprite-533',
  })
  await quickRestoreAfterStep(host)
  expect(state().world.party.map((m) => m.template)).toEqual([
    'zhao-linger',
    'li-xiaoyao',
    'lin-yueru',
  ])
  expect(renderedParty(render)).toEqual({
    'li-xiaoyao': 'sprite-532',
    'zhao-linger': 'sprite-534',
    'lin-yueru': 'sprite-533',
  })
  expect(projectData(project)).toEqual(pristine)
})
