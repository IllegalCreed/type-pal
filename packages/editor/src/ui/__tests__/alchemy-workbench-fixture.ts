/** Current project and subscribed workbench for recipe and resource-tier editing. */
import { type ItemData, type ItemRecipe, validateAuthorItems } from '@type-pal/content'
import { act, createElement, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { expect, vi } from 'vitest'
import { installNodeFilePorts } from '../../__tests__/node-file-ports.js'
import { unmountHost } from '../../__tests__/react-host-cleanup.js'
import type { Command } from '../../core/commands.js'
import { EditSession } from '../../core/edit-session.js'
import type { EditorDerivedStatus } from '../../core/editor-derived-contract.js'
import type { ItemAlchemySurface } from '../../core/item-alchemy.js'
import type { ProjectReferenceIndex } from '../../core/project-reference.js'
import { ItemAlchemyTab } from '../ItemAlchemyTab.js'
import { loadLegalUiProject } from './authoring-project-fixture.js'

export interface AlchemyWorkbenchHost {
  host: HTMLDivElement
  root: Root
}

/** jsdom 挂载环境 + Node 测试宿主桥；afterEach 必须配对 destroyBoundaryHost 释放。 */
export async function createAlchemyWorkbenchHost(): Promise<AlchemyWorkbenchHost> {
  installNodeFilePorts()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0)
    return 1
  })
  const host = document.createElement('div')
  document.body.append(host)
  return { host, root: createRoot(host) }
}

export async function destroyAlchemyWorkbenchHost(target: AlchemyWorkbenchHost): Promise<void> {
  try {
    await unmountHost(target)
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  }
}

export function plainItem(id: string, name = id): ItemData {
  return { id, name, desc: [], buyPrice: 0, sellPrice: 0, sellable: false }
}

export function craftVessel(
  id: string,
  name: string,
  recipes: ItemRecipe[],
  consuming = false,
): ItemData {
  return {
    ...plainItem(id, name),
    use: { target: 'scene', consuming, effects: [{ kind: 'craftRecipe', recipes }] },
  }
}

export interface RewardTier {
  itemId: string
  count: number
}

export function spiritGourd(
  id: string,
  name: string,
  maxRoll: number,
  rewards: RewardTier[],
): ItemData {
  return {
    ...plainItem(id, name),
    use: {
      target: 'scene',
      consuming: false,
      effects: [{ kind: 'drawFromResourcePool', resource: 'collectValue', maxRoll, rewards }],
    },
  }
}

/** Cases can use a structurally valid draft before testing its reference closure on save. */
export async function seedAlchemyProject(items: ItemData[]) {
  const base = await loadLegalUiProject('alchemy-workbench')
  validateAuthorItems(items)
  const session = new EditSession({ ...base.state, items: structuredClone(items) })
  return { session, source: base.source, assetBase: base.assetBase }
}

export interface AlchemySurfaceProps {
  session: EditSession
  surface: ItemAlchemySurface
  focus?: string
  onObjectFocus?: (id: string | undefined) => void
  onOpenItem?: (id: string) => void
  onStatusNotice?: (notice: { kind: 'info' | 'error'; message: string } | undefined) => void
  referenceIndex?: ProjectReferenceIndex
  referenceStatus?: EditorDerivedStatus
}

/** 机制页挂载壳：items 始终取 session 当前 canonical；订阅形态模拟真实 ConnectedDataMode 父级。 */
export function AlchemySurface(props: AlchemySurfaceProps) {
  useSyncExternalStore(
    (callback: () => void) => props.session.subscribe(callback),
    () => props.session.getVersion(),
  )
  return createElement(ItemAlchemyTab, {
    surface: props.surface,
    items: props.session.getState().items,
    session: props.session,
    focusObjectId: props.focus,
    onObjectFocus: props.onObjectFocus,
    onOpenItem: props.onOpenItem,
    onStatusNotice: props.onStatusNotice,
    referenceIndex: props.referenceIndex,
    referenceStatus: props.referenceStatus,
  })
}

export async function mountSurface(
  target: AlchemyWorkbenchHost,
  props: AlchemySurfaceProps,
): Promise<void> {
  await act(async () => target.root.render(createElement(AlchemySurface, props)))
}

/** 订阅形态下的公开命令派发：通知触发的组件更新不逃逸 act 域。 */
export async function dispatchInAct(session: EditSession, command: Command): Promise<boolean> {
  let applied = false
  await act(async () => {
    applied = session.dispatch(command)
  })
  return applied
}

export function undoInAct(session: EditSession): boolean {
  let result = false
  act(() => {
    result = session.undo()
  })
  return result
}

function setNativeValue(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const proto =
    input instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')!.set!
  setter.call(input, value)
}

/** focus → 输入 → blur 一次成型：与产品 DsDraft* 的 blur/commit 边界一致。 */
export async function fillAndBlur(
  input: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): Promise<void> {
  await act(async () => {
    input.focus()
    setNativeValue(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => {
    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  })
}

/** 在途输入（不 blur）：草稿生命周期用。 */
export async function typeDraft(
  input: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): Promise<void> {
  await act(async () => {
    input.focus()
    setNativeValue(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

export async function blurField(input: HTMLInputElement | HTMLTextAreaElement): Promise<void> {
  await act(async () => {
    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  })
}

/** DsField 协议：label 文本 → 关联控件。 */
export function controlByLabel<T extends HTMLElement>(scope: ParentNode, text: string): T {
  const label = [...scope.querySelectorAll<HTMLLabelElement>('label')].find(
    (candidate) => candidate.textContent?.trim() === text,
  )
  expect(label, `field label ${text} not found`).toBeDefined()
  const control = label!.htmlFor
    ? ((document.getElementById(label!.htmlFor) as T | null) ??
      (document.querySelector(`[data-ds-control-id="${label!.htmlFor}"]`) as T | null))
    : label!.querySelector<T>('button, input, textarea')
  expect(control, `field control ${text} not found`).toBeDefined()
  return control!
}

export function buttonByText(scope: ParentNode, text: string): HTMLButtonElement {
  const hit = [...scope.querySelectorAll<HTMLButtonElement>('button')].find(
    (candidate) => candidate.textContent?.trim() === text,
  )
  expect(hit, `button ${text} not found`).toBeDefined()
  return hit!
}
