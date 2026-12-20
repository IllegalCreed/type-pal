// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, onTestFinished, test, vi } from 'vitest'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { entityAddressReferenceEdges } from '../core/project-reference-adapters.js'
import { useActEnvironment } from './__tests__/dom-gestures.js'
import { SceneReferenceList } from './SceneReferenceList.js'

test('运行态来源说明只读原因，只有同一实体的共享脚本引用能打开', async () => {
  useActEnvironment()
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  onTestFinished(() => unmountHost({ host, root }))
  const target = { sceneId: 's', entityId: 'gate' }
  const references = entityAddressReferenceEdges([
    { ...target, path: 'world', locator: { kind: 'world' } },
    { ...target, path: 'shared.greet[0]', locator: { kind: 'shared-script', scriptId: 'greet' } },
  ]).map((edge, id) => ({ ...edge, id }))
  const open = vi.fn()
  await act(async () =>
    root.render(<SceneReferenceList label="实体引用" references={references} onOpen={open} />),
  )
  const readOnly = host.querySelector('article')
  expect(readOnly?.textContent).toContain('运行态/存档')
  expect(readOnly?.textContent).toContain('只读')
  expect(readOnly?.textContent).toContain('世界配置当前没有可编辑的精确内容页。')
  const buttons = host.querySelectorAll('button')
  expect(buttons).toHaveLength(1)
  expect(buttons[0]!.textContent).toContain('共享脚本 greet')
  await act(async () => buttons[0]!.click())
  expect(open.mock.calls).toEqual([[references[1]]])
})
