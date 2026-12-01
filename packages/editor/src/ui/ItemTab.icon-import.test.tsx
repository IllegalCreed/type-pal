// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { transparentPngFile } from '../__tests__/png-fixtures.js'
import { deferred } from '../__tests__/test-promises.js'
import { inputByAriaLabel, loadFilesIntoInput } from './__tests__/dom-gestures.js'
import { loadItemAuthoringProject } from './__tests__/item-authoring-project.js'
import { mountItemAuthoringWorkbench } from './__tests__/item-authoring-workbench.js'

let page: ReturnType<typeof mountItemAuthoringWorkbench>
beforeEach(() => {
  page = mountItemAuthoringWorkbench()
})
afterEach(async () => page.unmount())

function holdNextImageHash() {
  const hashed = deferred<void>()
  const finish = deferred<void>()
  const digest = crypto.subtle.digest.bind(crypto.subtle)
  vi.spyOn(crypto.subtle, 'digest').mockImplementationOnce(async (algorithm, bytes) => {
    const result = await digest(algorithm, bytes)
    hashed.resolve()
    await finish.promise
    return result
  })
  return { ready: hashed.promise, release: () => act(async () => finish.resolve()) }
}

async function showItem() {
  const author = await loadItemAuthoringProject('item-icons', {
    items: [{ id: 'herb', name: '药草', desc: [], buyPrice: 5, sellPrice: 0, sellable: false }],
  })
  await page.render(author)
  const input = inputByAriaLabel<HTMLInputElement>(page.host, '导入 PNG 并设置为物品图标')
  return { input, session: author.session }
}

test('a late PNG import leaves the newer icon binding and undo history intact', async () => {
  const { input, session } = await showItem()
  const previous = holdNextImageHash()

  try {
    await loadFilesIntoInput(input, [transparentPngFile('previous.png', 4, 4)])
    await previous.ready
    await loadFilesIntoInput(input, [transparentPngFile('latest.png', 8, 8)])
    await act(async () => vi.waitFor(() => expect(session.getState().items[0]?.icon).toBeDefined()))
    const currentState = session.getState()
    const icon = currentState.items[0]?.icon
    if (!icon) throw new Error('expected the second PNG to finish first')
    expect(currentState.assetCatalog.assets[icon]?.label).toBe('latest')
    const historyAfterLatest = session.getHistoryVersion()

    await previous.release()

    const completedState = session.getState()
    expect(completedState.items[0]?.icon).toBe(icon)
    expect(Object.keys(completedState.assetCatalog.assets)).toEqual(
      Object.keys(currentState.assetCatalog.assets),
    )
    expect(session.getHistoryVersion()).toBe(historyAfterLatest)
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().items[0]?.icon).toBeUndefined()
    expect(session.getState().assetCatalog.assets).not.toHaveProperty(icon)
  } finally {
    await previous.release()
  }
})

test('undoing the current icon invalidates an import started for that binding', async () => {
  const { input, session } = await showItem()
  const originalAssets = Object.keys(session.getState().assetCatalog.assets)
  await loadFilesIntoInput(input, [transparentPngFile('bound.png', 4, 4)])
  await act(async () => vi.waitFor(() => expect(session.getState().items[0]?.icon).toBeDefined()))
  const replacement = holdNextImageHash()
  try {
    await loadFilesIntoInput(input, [transparentPngFile('replacement.png', 8, 8)])
    await replacement.ready
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    const versionAfterUndo = session.getHistoryVersion()
    await replacement.release()
    expect(session.getState().items[0]?.icon).toBeUndefined()
    expect(Object.keys(session.getState().assetCatalog.assets)).toEqual(originalAssets)
    expect(session.getHistoryVersion()).toBe(versionAfterUndo)
    expect(session.canRedo()).toBe(true)
  } finally {
    await replacement.release()
  }
})
