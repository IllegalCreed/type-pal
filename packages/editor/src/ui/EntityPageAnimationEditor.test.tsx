// @vitest-environment jsdom

import type { EntityPage, SpriteActionBinding, SpriteDef } from '@type-pal/content'
import { act, type ComponentProps, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { DsInspectorHost, DsPropertyGrid } from './design-system/index.js'
import { EntityPageAnimationFields } from './EntityPageAnimationEditor.js'

const sprite: SpriteDef = {
  id: 'sprite-77',
  asset: 'sprite.pal.077',
  label: '甩鞭人',
  layout: { kind: 'static' },
  poses: {
    late: { label: '后动作', order: 2, steps: [{ frame: 2, durationMs: 100 }] },
    loop: {
      label: '甩鞭循环',
      order: 1,
      steps: [
        { frame: 0, durationMs: 240 },
        { frame: 1, durationMs: 240 },
      ],
      loopFrom: 0,
    },
  },
}

function TestEditor(
  props: ComponentProps<typeof EntityPageAnimationFields> & { pageIndex: number },
) {
  return (
    <DsInspectorHost
      as="section"
      className="inspector entity-page-animation-test-inspector"
      aria-label={`第 ${props.pageIndex + 1} 页默认动作`}
    >
      <DsPropertyGrid>
        <EntityPageAnimationFields
          {...props}
          draftScope={props.draftScope ?? `entity-page-animation:${props.pageIndex}`}
        />
      </DsPropertyGrid>
    </DsInspectorHost>
  )
}

describe('EntityPageAnimationFields', () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    host.remove()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  test('从实体页启用复合动作并编辑循环、相位与反跳', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    const changes: Array<SpriteActionBinding | undefined> = []
    const open = vi.fn()
    function Harness() {
      const [page, setPage] = useState<EntityPage>({})
      return (
        <TestEditor
          page={page}
          pageIndex={1}
          sprite={sprite}
          onChange={(binding) => {
            changes.push(binding)
            setPage(binding ? { animation: binding } : {})
          }}
          onOpenAction={open}
        />
      )
    }
    await act(async () => root.render(<Harness />))

    const presetRow = host.querySelector<HTMLElement>('[data-property-label="预制动作"]')!
    expect(presetRow.querySelector('.ds-check-label')).not.toBeNull()

    const enabled = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    await act(async () => enabled.click())
    expect(changes.at(-1)).toEqual({ sprite: 'sprite-77', action: 'loop', loop: true })

    const select = host.querySelector<HTMLButtonElement>('[aria-label="页面默认动作"]')!
    await act(async () => select.click())
    const late = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) =>
      option.textContent?.includes('后动作'),
    )!
    await act(async () => late.click())
    expect(changes.at(-1)).toEqual({ sprite: 'sprite-77', action: 'late', loop: false })
    // Complete the select's deferred focus restoration before starting another interaction.
    await act(async () => vi.advanceTimersToNextFrame())
    expect(document.activeElement).toBe(select)

    const loop = host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[1]!
    await act(async () => loop.click())
    expect(changes.at(-1)).toMatchObject({ action: 'late', loop: true })

    const phase = host.querySelector<HTMLInputElement>('[aria-label="动作起始相位（毫秒）"]')!
    const changeCountBeforeDraft = changes.length
    await act(async () => {
      phase.focus()
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(phase, '240')
      phase.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => vi.advanceTimersToNextFrame())
    expect(document.activeElement).toBe(phase)
    expect(changes).toHaveLength(changeCountBeforeDraft)
    await act(async () => phase.blur())
    expect(changes).toHaveLength(changeCountBeforeDraft + 1)
    expect(changes.at(-1)).toMatchObject({ action: 'late', loop: true, startAtMs: 240 })

    await act(async () =>
      Array.from(host.querySelectorAll('button'))
        .find((button) => button.textContent?.includes('打开动作'))
        ?.click(),
    )
    expect(open).toHaveBeenCalledExactlyOnceWith('sprite-77', 'late')

    await act(async () => {
      phase.focus()
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(phase, '0')
      phase.dispatchEvent(new Event('input', { bubbles: true }))
      phase.blur()
    })
    expect(changes).toHaveLength(changeCountBeforeDraft + 2)
    expect(changes.at(-1)).toEqual({ sprite: 'sprite-77', action: 'late', loop: true })

    await act(async () => enabled.click())
    expect(changes.at(-1)).toBeUndefined()
    expect(select.isConnected).toBe(false)
  })

  test('switching sprites requires a new action and keeps the old binding until selection', async () => {
    const previous = {
      sprite: 'former-sprite',
      action: 'loop',
      loop: true,
    } satisfies SpriteActionBinding
    const changed = vi.fn()
    const openAction = vi.fn()
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    await act(async () =>
      root.render(
        <TestEditor
          page={{ animation: previous }}
          pageIndex={0}
          sprite={sprite}
          onChange={changed}
          onOpenAction={openAction}
        />,
      ),
    )
    expect(host.textContent).toContain('former-sprite/loop（引用失效）')
    expect(host.textContent).toContain('不匹配')
    const open = [...host.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent?.includes('打开动作'),
    )!
    expect(open.disabled).toBe(true)
    expect(changed).not.toHaveBeenCalled()
    expect(openAction).not.toHaveBeenCalled()
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="页面默认动作"]')!.click(),
    )
    const choice = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) =>
      option.textContent?.includes('甩鞭循环'),
    )!
    await act(async () => choice.click())
    expect(changed).toHaveBeenCalledExactlyOnceWith({
      sprite: 'sprite-77',
      action: 'loop',
      loop: true,
    })
  })

  test('a new page shows its committed phase without taking ownership of the previous draft', async () => {
    const changed = vi.fn()
    const phaseInput = () =>
      host.querySelector<HTMLInputElement>('[aria-label="动作起始相位（毫秒）"]')!
    const show = async (pageIndex: number, startAtMs: number) => {
      await act(async () =>
        root.render(
          <TestEditor
            page={{ animation: { sprite: sprite.id, action: 'loop', loop: true, startAtMs } }}
            pageIndex={pageIndex}
            sprite={sprite}
            onChange={changed}
          />,
        ),
      )
    }
    await show(0, 120)
    expect(phaseInput().value).toBe('120')
    await act(async () => {
      const phase = phaseInput()
      phase.focus()
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(phase, '840')
      phase.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(phaseInput().value).toBe('840')
    expect(changed).not.toHaveBeenCalled()

    await show(1, 300)
    expect(phaseInput().value).toBe('300')
    expect(changed).not.toHaveBeenCalled()
  })

  test('无可解析精灵时开关与说明仍归入统一属性值列', async () => {
    await act(async () =>
      root.render(<TestEditor page={{}} pageIndex={0} sprite={undefined} onChange={() => {}} />),
    )

    const presetRow = host.querySelector<HTMLElement>('[data-property-label="预制动作"]')!
    expect(presetRow).not.toBeNull()
    expect(presetRow.querySelector('.ds-property-row__help')?.textContent).toBe(
      '当前实体没有可解析精灵。',
    )
    expect(presetRow.querySelector<HTMLInputElement>('.ds-check-control')?.disabled).toBe(true)
  })

  test('a sprite without actions retains its explanation and never emits a binding', async () => {
    const changed = vi.fn()
    await act(async () =>
      root.render(
        <TestEditor page={{}} pageIndex={0} sprite={{ ...sprite, poses: {} }} onChange={changed} />,
      ),
    )
    const check = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    expect(check.disabled).toBe(true)
    expect(host.textContent).toContain('尚未定义动作')
    await act(async () => check.click())
    expect(changed).not.toHaveBeenCalled()
  })
})
