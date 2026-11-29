// @vitest-environment jsdom

import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { ProjectSaveDialog } from './ProjectSaveDialog.js'

let host: HTMLDivElement
let root: Root
let restoreAct: () => void

beforeEach(() => {
  restoreAct = installReactActEnvironment()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await unmountHost({ root, host })
  } finally {
    restoreAct()
  }
})

async function show(activity: ComponentProps<typeof ProjectSaveDialog>['activity']) {
  await act(async () => root.render(<ProjectSaveDialog activity={activity} />))
  const dialog = host.querySelector<HTMLDialogElement>('dialog')
  const progress = dialog?.querySelector<HTMLElement>('[role="progressbar"]')
  const label = dialog?.querySelector('output')
  if (!dialog || !progress || !label) throw new Error('Missing project save dialog or progress')
  return { dialog, progress, label }
}

function expectIndeterminate(progress: HTMLElement) {
  expect(progress.getAttribute('aria-valuenow')).toBeNull()
  expect(progress.getAttribute('aria-valuemin')).toBeNull()
  expect(progress.getAttribute('aria-valuemax')).toBeNull()
  expect(progress.querySelector('span')).toBeNull()
}

describe('项目保存等待窗口', () => {
  test('准备阶段不可取消，浏览器取消事件不能解除遮罩', async () => {
    const { dialog, progress, label } = await show({ phase: 'preparing' })
    expect(dialog.open).toBe(true)
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.getAttribute('aria-busy')).toBe('true')
    expect(dialog.textContent).toContain('正在保存项目')
    expect(dialog.textContent).toContain('正在整理并校验项目内容')
    expect(dialog.querySelector('button')).toBeNull()
    expectIndeterminate(progress)
    expect(label.textContent).toBe('正在准备项目文件…')

    const cancel = new Event('cancel', { cancelable: true })
    expect(dialog.dispatchEvent(cancel)).toBe(false)
    expect(dialog.open).toBe(true)
  })

  test('当前工程写入报告实际字节，转入恢复时清除旧进度', async () => {
    const writing = await show({ phase: 'writing', completed: 512, total: 1024 })
    expect(writing.progress.getAttribute('aria-valuenow')).toBe('50')
    expect(writing.label.textContent).toBe('写入并核验文件 50% · 512 B / 1 KB')

    const recovering = await show({ phase: 'recovering' })
    expect(recovering.label.textContent).toBe('正在恢复上次保存…')
    expect(recovering.dialog.getAttribute('aria-label')).toBe('正在完成上次保存…')
    expectIndeterminate(recovering.progress)
  })

  test('另存按阶段报告文件或字节，校验和重新打开没有旧百分比', async () => {
    const preparing = await show({ phase: 'saving-as' })
    expect(preparing.dialog.textContent).toContain('正在另存项目')
    expect(preparing.dialog.textContent).toContain('正在复制素材并写入新目录')
    expectIndeterminate(preparing.progress)

    const staging = await show({
      phase: 'saving-as',
      progress: { phase: 'staging', completed: 37, total: 100 },
    })
    expect(staging.progress.getAttribute('aria-valuenow')).toBe('37')
    expect(staging.progress.querySelector('span')?.style.width).toBe('37%')
    expect(staging.label.textContent).toBe('复制与暂存文件 37% · 37 / 100 个文件')

    const validating = await show({ phase: 'saving-as', progress: { phase: 'validating' } })
    expect(validating.label.textContent).toBe('正在校验暂存内容与来源…')
    expectIndeterminate(validating.progress)

    const writing = await show({
      phase: 'saving-as',
      progress: { phase: 'writing', completed: 2048, total: 4096 },
    })
    expect(writing.progress.getAttribute('aria-valuenow')).toBe('50')
    expect(writing.label.textContent).toBe('写入并核验文件 50% · 2 KB / 4 KB')

    const reopening = await show({ phase: 'saving-as', progress: { phase: 'reopening' } })
    expect(reopening.label.textContent).toBe('正在重新打开已保存项目…')
    expectIndeterminate(reopening.progress)
  })
})
