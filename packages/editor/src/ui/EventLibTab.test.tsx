// @vitest-environment jsdom

import { authorCommandValidationOptions } from '@type-pal/content'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { COMMAND_CATALOG } from '../core/command-catalog.js'
import { setCatalogSearch } from './catalog-controls-test-utils.js'
import { EventLibTab } from './EventLibTab.js'

let root: Root
let host: HTMLDivElement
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

describe('EventLibTab catalog controls', () => {
  test('handbook exactly covers the canonical author command vocabulary', () => {
    const expected = Object.entries(authorCommandValidationOptions().commandKinds ?? {})
      .filter(([, available]) => available)
      .map(([kind]) => kind)
      .sort()
    const actual = COMMAND_CATALOG.map(({ kind }) => kind).sort()

    expect(new Set(actual).size).toBe(actual.length)
    expect(actual).toEqual(expected)
  })

  test('filters the command handbook without changing its total catalog count', async () => {
    await act(async () => root.render(<EventLibTab />))
    expect(host.querySelector('.ds-list-header__count')?.textContent).toBe(
      `${COMMAND_CATALOG.length} 条`,
    )
    const search = host.querySelector<HTMLInputElement>('input[aria-label="搜索指令手册"]')!
    const listedKinds = () =>
      [...host.querySelectorAll('.cat-head .mono')].map((element) => element.textContent)
    await setCatalogSearch(search, 'DITHERSCREEN')
    expect(listedKinds()).toEqual(['ditherScreen'])

    await setCatalogSearch(search, 'cue.identity')
    expect(listedKinds()).toEqual(['dialog'])
    await setCatalogSearch(search, 'speaker')
    expect(listedKinds()).toContain('dialog')

    await setCatalogSearch(search, 'grantReward')
    expect(listedKinds()).toEqual(['grantReward'])
    expect(host.querySelector('.cat-params')?.textContent).toContain('rewards')
    expect(host.querySelector('.cat-params')?.textContent).toContain('notice')
    expect(host.querySelector('.ds-list-header__count')?.textContent).toBe(
      `${COMMAND_CATALOG.length} 条`,
    )
    await setCatalogSearch(search, '不存在的指令')
    expect(host.querySelectorAll('.cat-row')).toHaveLength(0)
    await setCatalogSearch(search, '')
    expect(host.querySelectorAll('.cat-row')).toHaveLength(COMMAND_CATALOG.length)
  })

  test.each([
    ['0x07', 'startBattle'],
    ['0x1E', 'giveMoney'],
    ['0x1F', 'giveItem'],
    ['0x20', 'loseItem'],
    ['0x26', 'openShop'],
    ['0x27', 'openShop'],
  ] as const)('searching for %s finds the corresponding %s operation', async (opcode, kind) => {
    await act(async () => root.render(<EventLibTab />))
    const search = host.querySelector<HTMLInputElement>('input[aria-label="搜索指令手册"]')!
    await setCatalogSearch(search, opcode)
    expect(
      [...host.querySelectorAll('.cat-head .mono')].map((item) => item.textContent),
      opcode,
    ).toEqual([kind])
  })
})
