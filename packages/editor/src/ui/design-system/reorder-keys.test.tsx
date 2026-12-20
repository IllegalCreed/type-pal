// @vitest-environment jsdom

import { act, StrictMode, useState } from 'react'
import type { Root } from 'react-dom/client'
import { beforeEach, describe, expect, test } from 'vitest'
import { mountReorderHost } from '../../__tests__/reorder-host.js'
import {
  DsReorderCollection,
  DsReorderItem,
  DsReorderMoveButton,
  reorderDsItems,
  sameDsSerializableValue,
  useDsReorderKeys,
} from './reorder.js'

describe('reorderDsItems', () => {
  test('insert moves preserve the other items in order', () => {
    expect(reorderDsItems(['a', 'b', 'c'], { fromIndex: 0, toIndex: 1 })).toEqual(['b', 'a', 'c'])
    expect(reorderDsItems(['a', 'b', 'c'], { fromIndex: 0, toIndex: 2 })).toEqual(['b', 'c', 'a'])
    expect(reorderDsItems(['a', 'b', 'c'], { fromIndex: 2, toIndex: 0 })).toEqual(['c', 'a', 'b'])
  })

  test('swap exchanges exactly the two endpoints', () => {
    expect(reorderDsItems(['a', 'b', 'c'], { fromIndex: 0, toIndex: 2 }, 'swap')).toEqual([
      'c',
      'b',
      'a',
    ])
  })

  test('degenerate and out-of-range intents return the original array reference', () => {
    const items = ['a', 'b', 'c']
    expect(reorderDsItems(items, { fromIndex: 1, toIndex: 1 })).toBe(items)
    expect(reorderDsItems(items, { fromIndex: 1, toIndex: 1 }, 'swap')).toBe(items)
    expect(reorderDsItems(items, { fromIndex: -1, toIndex: 1 })).toBe(items)
    expect(reorderDsItems(items, { fromIndex: 0, toIndex: -2 })).toBe(items)
    expect(reorderDsItems(items, { fromIndex: 3, toIndex: 0 })).toBe(items)
    expect(reorderDsItems(items, { fromIndex: 0, toIndex: 7 })).toBe(items)
  })

  test('no-op moves with a custom equal collapse back to the original reference', () => {
    const items = [
      { id: 1, weight: 2 },
      { id: 2, weight: 2 },
    ]
    const equal = (left: { id: number; weight: number }, right: { id: number; weight: number }) =>
      left.weight === right.weight
    expect(reorderDsItems(items, { fromIndex: 0, toIndex: 1 }, 'insert', equal)).toBe(items)
    expect(reorderDsItems(items, { fromIndex: 0, toIndex: 1 }, 'swap', equal)).toBe(items)
    expect(reorderDsItems(items, { fromIndex: 0, toIndex: 1 }, 'insert')).not.toBe(items)
  })
})

describe('sameDsSerializableValue', () => {
  test('compares serialized values in key and array order, skipping omitted fields', () => {
    expect(sameDsSerializableValue({ a: [1, { b: 'x' }] }, { a: [1, { b: 'x' }] })).toBe(true)
    expect(sameDsSerializableValue({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(false)
    expect(sameDsSerializableValue([1, 2], [2, 1])).toBe(false)
    expect(sameDsSerializableValue({ a: undefined }, {})).toBe(true)
    const records = [{ value: 'same' }, { value: 'same' }]
    expect(
      reorderDsItems(records, { fromIndex: 0, toIndex: 1 }, 'insert', sameDsSerializableValue),
    ).toBe(records)
    const repeated = ['same', 'same']
    expect(reorderDsItems(repeated, { fromIndex: 0, toIndex: 1 })).toBe(repeated)
  })
})

interface TokenItem {
  occurrence: string
  value: string
}

function TokenHarness() {
  const [items, setItems] = useState<TokenItem[]>([
    { occurrence: 'first-a', value: 'a' },
    { occurrence: 'second-a', value: 'a' },
    { occurrence: 'b', value: 'b' },
  ])
  const tokens = useDsReorderKeys(items, (item) => item.value)
  return (
    <>
      <button
        type="button"
        data-clone="true"
        onClick={() => setItems((current) => current.map((item) => ({ ...item })))}
      >
        clone
      </button>
      <button
        type="button"
        data-insert="true"
        onClick={() =>
          setItems((current) => [{ occurrence: 'inserted', value: 'inserted' }, ...current])
        }
      >
        insert
      </button>
      <button
        type="button"
        data-remove-inserted="true"
        onClick={() =>
          setItems((current) => current.filter((item) => item.occurrence !== 'inserted'))
        }
      >
        remove inserted
      </button>
      <button
        type="button"
        data-edit-first="true"
        onClick={() =>
          setItems((current) =>
            current.map((item, index) => ({
              ...item,
              value: index === 0 ? 'edited' : item.value,
            })),
          )
        }
      >
        edit first
      </button>
      <button
        type="button"
        data-remove-first="true"
        onClick={() => {
          tokens.remove(0)
          setItems((current) => current.slice(1))
        }}
      >
        remove first
      </button>
      <button
        type="button"
        data-retain-second="true"
        onClick={() => {
          tokens.retain(1)
          setItems((current) => (current[1] ? [{ ...current[1] }] : []))
        }}
      >
        retain second
      </button>
      <button type="button" data-reset="true" onClick={tokens.reset}>
        reset tokens
      </button>
      <DsReorderCollection
        adoptionId="test/repeated-token"
        scopeKey="repeat"
        entries={items.map((item, index) => ({ key: tokens.keys[index]!, label: item.occurrence }))}
        revision={items.map((item) => item.occurrence).join('|')}
        onReorder={(intent) => {
          tokens.move(intent)
          setItems((current) => reorderDsItems(current, intent).map((item) => ({ ...item })))
        }}
      >
        {items.map((item, index) => (
          <DsReorderItem itemKey={tokens.keys[index]!} key={tokens.keys[index]!}>
            <span data-occurrence={item.occurrence}>{item.value}</span>
            <DsReorderMoveButton itemKey={tokens.keys[index]!} direction="last" />
          </DsReorderItem>
        ))}
      </DsReorderCollection>
    </>
  )
}

describe('useDsReorderKeys', () => {
  let root: Root
  let host: HTMLDivElement
  beforeEach(() => {
    ;({ host, root } = mountReorderHost())
  })
  test('editor-local tokens survive StrictMode clones and follow a repeated occurrence after move', async () => {
    await act(async () =>
      root.render(
        <StrictMode>
          <TokenHarness />
        </StrictMode>,
      ),
    )
    const firstHandle = host.querySelector<HTMLButtonElement>('[data-reorder-key]')!
    const firstToken = firstHandle.dataset.reorderKey
    await act(async () => host.querySelector<HTMLButtonElement>('[data-clone="true"]')!.click())
    expect(host.querySelector<HTMLButtonElement>('[data-reorder-key]')?.dataset.reorderKey).toBe(
      firstToken,
    )
    const moveLast = firstHandle
      .closest('[data-ds-reorder-item]')!
      .querySelector<HTMLButtonElement>('[aria-label^="将first-a移到最后"]')!
    await act(async () => moveLast.click())
    const rows = [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')]
    expect(rows.at(-1)?.dataset.itemKey).toBe(firstToken)
    expect(rows.at(-1)?.querySelector('[data-occurrence]')?.getAttribute('data-occurrence')).toBe(
      'first-a',
    )
  })

  test('insertion and deletion do not steal tokens from surviving object identities', async () => {
    await act(async () => root.render(<TokenHarness />))
    const before = new Map(
      [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')].map((row) => [
        row.querySelector('[data-occurrence]')?.getAttribute('data-occurrence'),
        row.dataset.itemKey,
      ]),
    )
    await act(async () => host.querySelector<HTMLButtonElement>('[data-insert="true"]')!.click())
    let rows = [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')]
    expect(rows[1]?.dataset.itemKey).toBe(before.get('first-a'))
    expect(rows[2]?.dataset.itemKey).toBe(before.get('second-a'))
    expect(rows[3]?.dataset.itemKey).toBe(before.get('b'))
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[data-remove-inserted="true"]')!.click(),
    )
    rows = [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')]
    expect(rows.map((row) => row.dataset.itemKey)).toEqual([
      before.get('first-a'),
      before.get('second-a'),
      before.get('b'),
    ])
  })

  test('editing one cloned duplicate keeps every occurrence token at its logical position', async () => {
    await act(async () => root.render(<TokenHarness />))
    const before = [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')].map(
      (row) => row.dataset.itemKey,
    )
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[data-edit-first="true"]')!.click(),
    )
    const after = [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')]
    expect(after.map((row) => row.dataset.itemKey)).toEqual(before)
    expect(after[0]?.querySelector('[data-occurrence]')?.textContent).toBe('edited')
    expect(after[1]?.querySelector('[data-occurrence]')?.textContent).toBe('a')
  })

  test('explicit duplicate removal preserves the surviving occurrence token', async () => {
    await act(async () => root.render(<TokenHarness />))
    const before = [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')]
    const secondToken = before[1]?.dataset.itemKey
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[data-remove-first="true"]')!.click(),
    )
    const after = [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')]
    expect(after[0]?.dataset.itemKey).toBe(secondToken)
    expect(after[0]?.querySelector('[data-occurrence]')?.getAttribute('data-occurrence')).toBe(
      'second-a',
    )
  })

  test('retaining one occurrence preserves that card token across a cloned chain replacement', async () => {
    await act(async () => root.render(<TokenHarness />))
    const before = [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')]
    const secondToken = before[1]?.dataset.itemKey
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[data-retain-second="true"]')!.click(),
    )
    const after = [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')]
    expect(after).toHaveLength(1)
    expect(after[0]?.dataset.itemKey).toBe(secondToken)
    expect(after[0]?.querySelector('[data-occurrence]')?.getAttribute('data-occurrence')).toBe(
      'second-a',
    )
  })

  test('reset drops every occurrence on external replacement', async () => {
    await act(async () => root.render(<TokenHarness />))
    const keys = () =>
      [...host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')].map(
        (item) => item.dataset.itemKey,
      )
    const before = keys()
    expect(new Set(before).size).toBe(3)
    await act(async () => host.querySelector<HTMLButtonElement>('[data-reset="true"]')!.click())
    const after = keys()
    expect(after).toHaveLength(3)
    expect(new Set([...before, ...after]).size).toBe(6)
  })

  test('immutable reordering follows unique IDs and reserves the position of a cloned duplicate', async () => {
    function List({ ids }: { ids: string[] }) {
      const items = ids.map((id) => ({ id }))
      const tokens = useDsReorderKeys(items, (item) => item.id)
      return <output>{tokens.keys.join(' ')}</output>
    }
    const keys = () => host.querySelector('output')!.textContent!.split(' ')
    await act(async () => root.render(<List ids={['x', 'x', 'y', 'z']} />))
    const before = keys()
    expect(new Set(before).size).toBe(4)
    await act(async () => root.render(<List ids={['z', 'x', 'y']} />))
    expect(keys()).toEqual([before[3], before[1], before[2]])
  })

  test('without an explicit removal the first matching value keeps its token', async () => {
    function Rows({ items }: { items: string[] }) {
      const { keys } = useDsReorderKeys(items)
      return <output>{keys.join(' ')}</output>
    }
    const keys = () => host.querySelector('output')!.textContent!.split(' ')
    await act(async () => root.render(<Rows items={['same', 'same', 'solo']} />))
    const before = keys()
    expect(new Set(before).size).toBe(3)
    await act(async () => root.render(<Rows items={['same', 'solo']} />))
    expect(keys()).toEqual([before[0], before[2]])
  })

  test('explicit slot swap carries both identical values to the opposite slots', async () => {
    function Slots() {
      const items = ['same', 'same']
      const tokens = useDsReorderKeys(items)
      const [, refresh] = useState(0)
      return (
        <button
          type="button"
          onClick={() => {
            tokens.move({ fromIndex: 0, toIndex: 1 }, 'swap')
            refresh(1)
          }}
        >
          {tokens.keys.join(' ')}
        </button>
      )
    }
    await act(async () => root.render(<Slots />))
    const button = host.querySelector('button')!
    const keys = () => button.textContent!.split(' ')
    const [a, b] = keys()
    expect(a).not.toBe(b)
    await act(async () => button.click())
    expect(keys()).toEqual([b, a])
  })
})
