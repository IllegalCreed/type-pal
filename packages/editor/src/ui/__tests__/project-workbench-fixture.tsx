import type { ActorDef, ItemData } from '@type-pal/content'
import { act, useEffect, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, vi } from 'vitest'
import { installNodeFilePorts } from '../../__tests__/node-file-ports.js'
import { unmountHost } from '../../__tests__/react-host-cleanup.js'
import { mp4SilentBytes } from '../../__tests__/video-fixtures.js'
import { stopEditorAudioPreview } from '../../core/audio-preview-session.js'
import type { EditorState, EditSession } from '../../core/edit-session.js'
import { createEditorAssetReader, type EditorAssetReader } from '../../core/editor-asset-reader.js'
import { collectProjectIssues } from '../../core/project-diagnostics.js'
import {
  type ProjectWorkbenchPage,
  ProjectWorkbenchTab,
  type ProjectWorkbenchTabProps,
} from '../ProjectWorkbenchTab.js'
import { loadLegalUiProject } from './authoring-project-fixture.js'
import { createAssetSeedCommand, dispatchFixtureCommands } from './authoring-session-fixture.js'
import { useActEnvironment } from './dom-gestures.js'

type View = Partial<
  Pick<
    ProjectWorkbenchTabProps,
    'issues' | 'diagnosticsStatus' | 'focusObjectId' | 'onObjectFocus' | 'onOpenLocation'
  >
>

/** Follow the route selected by the page. The connector tests drive the worker snapshot separately. */
function ProjectView(
  props: View & {
    session: EditSession
    reader: EditorAssetReader
    page: ProjectWorkbenchPage
  },
) {
  const { session, focusObjectId } = props
  const [focus, setFocus] = useState(focusObjectId)
  useEffect(() => setFocus(focusObjectId), [focusObjectId])
  useSyncExternalStore(
    (notify) => session.subscribe(notify),
    () => session.getVersion(),
  )
  const state = session.getState()
  return (
    <ProjectWorkbenchTab
      session={session}
      page={props.page}
      assetReader={props.reader}
      manifest={state.manifest}
      sceneIndex={state.sceneIndex}
      scenes={state.scenes}
      actors={state.actors}
      items={state.items}
      poisons={state.poisons ?? []}
      locale={state.locale}
      assetCatalog={state.assetCatalog}
      issues={props.issues ?? collectProjectIssues(state)}
      diagnosticsStatus={props.diagnosticsStatus ?? 'current'}
      focusObjectId={focus}
      onObjectFocus={(id) => {
        setFocus(id)
        props.onObjectFocus?.(id)
      }}
      onOpenLocation={props.onOpenLocation}
    />
  )
}

export function installProjectWorkbench() {
  let host: HTMLDivElement
  let root: ReturnType<typeof createRoot>
  let project: Awaited<ReturnType<typeof loadLegalUiProject>>

  beforeEach(async () => {
    useActEnvironment()
    installNodeFilePorts()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    project = await loadLegalUiProject('测试项目')
  })

  afterEach(async () => {
    try {
      await unmountHost({ host, root })
    } finally {
      stopEditorAudioPreview()
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
    }
  })

  async function render(page: ProjectWorkbenchPage, session: EditSession, options: View = {}) {
    const reader = createEditorAssetReader(project.source, () => session.getState())
    await act(async () =>
      root.render(<ProjectView page={page} session={session} reader={reader} {...options} />),
    )
  }

  return {
    get host() {
      return host
    },
    get source() {
      return project.source
    },
    get root() {
      return root
    },
    state: () => structuredClone(project.state),
    render,
  }
}

export const introVideoId = 'video.intro.trademark'

/** A silent MP4 header is sufficient for catalog and navigation checks. No samples are played. */
export async function seedVideoAsset(session: EditSession) {
  const video = await createAssetSeedCommand({
    id: introVideoId,
    kind: 'video',
    directory: 'video',
    extension: 'mp4',
    mediaType: 'video/mp4',
    label: '开场商标',
    ref: 'intro.mp4',
    bytes: mp4SilentBytes(),
  })
  await dispatchFixtureCommands(session, [video.command])
  return video.record
}

export function addPartner(state: EditorState, id = 'friend', label = '伙伴'): ActorDef {
  const hero = state.actors.find((actor) => actor.id === 'hero')
  if (!hero?.battler) throw new Error('Blank project is missing the playable lead')
  const actor = structuredClone(hero)
  actor.id = id
  actor.name = `name.${id}`
  state.locale[actor.name] = label
  state.actors.push(actor)
  return actor
}

export function resourceItem(id: string, name: string, resources: string[]): ItemData {
  return {
    id,
    name,
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    use: {
      target: 'scene',
      consuming: false,
      effects: resources.map((resource) => ({
        kind: 'drawFromResourcePool',
        resource,
        maxRoll: 1,
        rewards: [{ itemId: id, count: 1 }],
      })),
    },
  }
}

export async function nextAnimationFrame() {
  await act(async () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
}

export async function chooseAddPickerOption(trigger: HTMLButtonElement, label: string) {
  await act(async () => {
    trigger.focus()
    trigger.click()
  })
  await nextAnimationFrame()
  const dialog = trigger.ownerDocument.querySelector<HTMLDialogElement>('dialog[open]')
  if (!dialog) throw new Error('Missing entry picker dialog')
  const matches = [...dialog.querySelectorAll<HTMLElement>('[role="option"]')].filter((option) =>
    option.textContent?.includes(label),
  )
  if (matches.length !== 1)
    throw new Error(`Expected one option for ${label}, found ${matches.length}`)
  await act(async () => matches[0]!.click())
  return dialog
}

export function conditionCheckbox(host: HTMLElement, text: string): HTMLInputElement {
  const label = [...host.querySelectorAll<HTMLLabelElement>('label')].find((candidate) =>
    candidate.textContent?.includes(text),
  )
  const input = label?.control
  if (!(input instanceof HTMLInputElement) || input.type !== 'checkbox' || !host.contains(input))
    throw new Error(`缺少复选项 ${text}`)
  return input
}

export function liveAnnouncement(host: HTMLElement) {
  const current = host.querySelector<HTMLElement>('.ds-visually-hidden[role="status"]')
  if (!current) throw new Error('Missing entry announcement')
  return current
}

export function heroMeta(host: HTMLElement) {
  const meta = host.querySelector<HTMLElement>('.ds-object-hero__meta')
  if (!meta) throw new Error('Missing project status')
  return meta
}

export function summaryCard(host: HTMLElement, title: string) {
  const card = [...host.querySelectorAll<HTMLElement>('.project-startup-summary-card')].find(
    (node) => node.querySelector('h2')?.textContent === title,
  )
  if (!card) throw new Error(`Missing summary card: ${title}`)
  return card
}
