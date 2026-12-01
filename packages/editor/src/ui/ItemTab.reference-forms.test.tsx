// @vitest-environment jsdom
import type { AuthorItemData, BattleFieldDef } from '@type-pal/content'
import { loadCurrentProjectFrom } from '@type-pal/reforge'
import { act } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { fixtureSource } from '../core/__tests__/battle-trial-project.js'
import { EditSession } from '../core/edit-session.js'
import { EditorHistoryCoordinator } from '../core/editor-history-coordinator.js'
import { serializeProjectWithMapCopies } from '../core/project-io.js'
import { ScriptEditSession } from '../core/script-editor.js'
import { projectEditorItemShells } from '../core/script-editor-projection.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  comboboxByAriaLabel,
  fieldControlByLabel,
} from './__tests__/dom-gestures.js'
import { validatedItemAuthorSnapshot } from './__tests__/item-authoring-project.js'
import { mountItemAuthoringWorkbench } from './__tests__/item-authoring-workbench.js'

let page: ReturnType<typeof mountItemAuthoringWorkbench>
beforeEach(() => {
  page = mountItemAuthoringWorkbench()
})
afterEach(async () => page.unmount())

async function showProject(configure: NonNullable<Parameters<typeof referenceProject>[0]>) {
  let inputFiles: Record<string, unknown> | undefined
  const { state, source, project, canonical } = await referenceProject((files) => {
    configure(files)
    inputFiles = files
  })
  if (!inputFiles) throw new Error('Missing project files')
  const session = new EditSession({ ...state, items: projectEditorItemShells(project) })
  const scriptSession = new ScriptEditSession(canonical)
  const author = {
    source,
    session,
    scriptSession,
    assetBase: project.assetBase,
    history: new EditorHistoryCoordinator(session, scriptSession),
  }
  validatedItemAuthorSnapshot(author)
  await page.render(author)
  const files = inputFiles
  return async () => {
    const saved = await serializeProjectWithMapCopies(validatedItemAuthorSnapshot(author), source)
    return loadCurrentProjectFrom(fixtureSource({ ...files, ...saved }))
  }
}

test('selects a registered battlefield for a private item script and reopens the saved command', async () => {
  const reopen = await showProject((files) => {
    const items = files['content/items.json']
    if (!Array.isArray(items)) throw new Error('Missing battle-trial items')
    const fields = files['content/battle-fields.json']
    if (!Array.isArray(fields)) throw new Error('Missing battle-trial fields')
    const field: BattleFieldDef = {
      id: 6,
      name: '云海',
      screenWave: 0,
      magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
    }
    files['content/battle-fields.json'] = [...fields, field]
    const use: AuthorItemData['use'] = {
      target: 'scene',
      consuming: false,
      effects: [
        {
          kind: 'itemPrivateScript',
          script: {
            id: 'use',
            body: [{ kind: 'startBattle', enemyTeamId: 'practice', fieldId: 0 }],
          },
        },
      ],
    }
    files['content/items.json'] = [{ ...items[0], use }, ...items.slice(1)]
  })
  const command = page.host.querySelector<HTMLElement>('.cmd-row')
  if (!command) throw new Error('expected current author battle command')
  await act(async () => command.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })))
  const field = comboboxByAriaLabel<HTMLButtonElement>(page.host, '开战指令战场')
  expect(field.textContent).toContain('练习场（黑底）')
  await chooseComboboxOption(field, '云海 · #006')
  await act(async () => buttonByLabel(page.host, '完成').click())
  const reopened = await reopen()
  expect(
    reopened.authorContent.items.find((item) => item.id === 'trial-herb')?.use?.effects,
  ).toEqual([
    {
      kind: 'itemPrivateScript',
      script: {
        id: 'use',
        body: [{ kind: 'startBattle', enemyTeamId: 'practice', fieldId: 6 }],
      },
    },
  ])
})

test('treats an absent equipment override as unset and reopens a real assignment for the same actor', async () => {
  const reopen = await showProject((files) => {
    const items = files['content/items.json']
    const actors = files['content/actors.json']
    if (!Array.isArray(items) || !Array.isArray(actors)) throw new Error('expected valid seed')
    files['content/actors.json'] = [...actors, { ...actors[0], id: 'constructor', name: '路人' }]
    files['content/items.json'] = [
      {
        ...items[0],
        equip: {
          slot: 'weapon',
          equipableBy: ['constructor'],
          effects: [{ kind: 'battleSprite', byActor: {} }],
        },
      },
      ...items.slice(1),
    ]
  })
  const field = comboboxByAriaLabel<HTMLButtonElement>(page.host, '路人的战斗形象覆写')
  expect(field.textContent).toBe('不覆写')
  await chooseComboboxOption(field, '占位主角战斗形象')
  expect(field.textContent).toContain('占位主角战斗形象')
  const reopened = await reopen()
  expect(
    reopened.authorContent.items.find((item) => item.id === 'trial-herb')?.equip?.effects,
  ).toEqual([{ kind: 'battleSprite', byActor: { constructor: 'starter-fighter' } }])
})

test('selects a registered enemy team for a private item script and reopens it', async () => {
  const reopen = await showProject((files) => {
    const items = files['content/items.json']
    const teams = files['content/enemy-teams.json']
    if (!Array.isArray(items) || !Array.isArray(teams))
      throw new Error('expected valid combat seed')
    files['content/enemy-teams.json'] = [...teams, { ...teams[0], id: 'rematch' }]
    const use: AuthorItemData['use'] = {
      target: 'scene',
      consuming: false,
      effects: [
        {
          kind: 'itemPrivateScript',
          script: {
            id: 'use',
            body: [{ kind: 'startBattle', enemyTeamId: 'practice', fieldId: 0 }],
          },
        },
      ],
    }
    files['content/items.json'] = [{ ...items[0], use }, ...items.slice(1)]
  })
  const command = page.host.querySelector<HTMLElement>('.cmd-row')
  if (!command) throw new Error('expected private battle command')
  await act(async () => command.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })))
  const team = fieldControlByLabel<HTMLButtonElement>(page.host, '敌队')
  expect(team.getAttribute('aria-invalid')).toBeNull()
  await chooseComboboxOption(team, 'rematch')
  await act(async () => buttonByLabel(page.host, '完成').click())
  const reopened = await reopen()
  expect(
    reopened.authorContent.items.find((item) => item.id === 'trial-herb')?.use?.effects,
  ).toEqual([
    {
      kind: 'itemPrivateScript',
      script: {
        id: 'use',
        body: [{ kind: 'startBattle', enemyTeamId: 'rematch', fieldId: 0 }],
      },
    },
  ])
})
