// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  catalogTestAssetCatalog,
  createCatalogTestReader,
  createCatalogTestState,
} from '../__tests__/catalog-project-fixture.js'
import { installReactActEnvironment, waitForReact } from '../__tests__/react-io-wait.js'
import { claimEditorAudioPreview, stopEditorAudioPreview } from '../core/audio-preview-session.js'
import { UpdateManifestAssetRolesCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import type { AudioTimeline, AudioWorkbenchTransport } from './AudioAssetPlayer.js'
import { AudioAssetWorkbench, type AudioAssetWorkbenchStrategy } from './AudioAssetWorkbench.js'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (cause: unknown) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

function activity(duration: number, value: number): AudioTimeline {
  return {
    kind: 'note-activity',
    duration,
    buckets: [value],
    noteCount: 1,
  }
}

let host: HTMLDivElement
let root: Root
let restoreAct: () => void

beforeEach(() => {
  stopEditorAudioPreview()
  restoreAct = installReactActEnvironment()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await act(async () => {
      stopEditorAudioPreview()
      root.unmount()
    })
  } finally {
    host.remove()
    restoreAct()
  }
})

describe('AudioAssetWorkbench async selection lifecycle', () => {
  test('recovers when A→B→A reuses an inflight A that is then canceled', async () => {
    const requests: Array<{
      asset: string
      pending: ReturnType<typeof deferred<AudioTimeline>>
    }> = []
    const transport: AudioWorkbenchTransport = {
      load: vi.fn(async (asset) => {
        const pending = deferred<AudioTimeline>()
        requests.push({ asset, pending })
        return pending.promise
      }),
      play: vi.fn(async () => {}),
      pause: vi.fn(),
      stop: vi.fn(),
      seek: vi.fn(),
      snapshot: vi.fn(() => ({ currentTime: 0, duration: 0, paused: true })),
      dispose: vi.fn(),
    }
    const strategy: AudioAssetWorkbenchStrategy = {
      kind: 'music',
      title: '音乐',
      unit: '首',
      formatLabel: 'MIDI',
      importLabel: '导入 MIDI',
      accept: '.mid,audio/midi',
      emptyLabel: '没有音乐。',
      prepareImport: vi.fn(),
      allocateId: () => 'music.authored.test',
      createTransport: () => transport,
    }
    const session = new EditSession(createCatalogTestState())

    await act(async () => {
      root.render(
        <AudioAssetWorkbench
          assetDiagnostics={[]}
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          getCurrentReferenceIndex={collectCurrentProjectReferenceIndex}
          catalog={catalogTestAssetCatalog}
          reader={createCatalogTestReader(session)}
          session={session}
          strategy={strategy}
          focusObjectId="music.opening"
        />,
      )
    })
    const workspace = host.querySelector('.audio-workspace.ds-object-workspace')!
    expect(workspace.getAttribute('aria-label')).toBe('音乐工作区')
    expect(workspace.querySelectorAll(':scope > .ds-object-hero')).toHaveLength(1)
    expect(
      workspace.querySelectorAll(':scope > .audio-workspace__scroll.ds-object-workspace__content'),
    ).toHaveLength(1)
    const musicRows = [...host.querySelectorAll<HTMLElement>('.ds-catalog-row')]
    expect(musicRows.length).toBeGreaterThan(0)
    expect(musicRows.every((row) => row.dataset.leading === 'none')).toBe(true)
    expect(host.querySelector('.ds-catalog-row__leading')).toBeNull()
    await waitForReact(() => expect(requests).toHaveLength(1))
    expect(requests[0]?.asset).toBe('music.opening')
    expect(host.querySelector('.audio-player__state')?.textContent).toBe('正在读取…')

    const row = (title: string): HTMLButtonElement => {
      const match = [...host.querySelectorAll<HTMLButtonElement>('.ds-catalog-row')].find(
        (candidate) => candidate.querySelector('.ds-catalog-row__title')?.textContent === title,
      )
      if (!match) throw new Error(`找不到目录行：${title}`)
      return match
    }

    await act(async () => row('终章音乐').click())
    await waitForReact(() => expect(requests).toHaveLength(2))
    expect(requests[1]?.asset).toBe('music.ending')

    await act(async () => row('开场音乐').click())
    expect(requests).toHaveLength(2)

    await act(async () => requests[0]!.pending.reject(new DOMException('选择已变化', 'AbortError')))
    await waitForReact(() => expect(requests).toHaveLength(3))
    expect(requests[2]?.asset).toBe('music.opening')

    await act(async () => requests[2]!.pending.resolve(activity(9, 1)))
    await waitForReact(() =>
      expect(host.querySelector('.audio-player__state')?.textContent).toBe('就绪'),
    )
    expect(host.querySelector('.audio-player__time')?.textContent).toContain('0:00 / 0:09')

    await act(async () => requests[1]!.pending.resolve(activity(4, 0.25)))
    expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('开场音乐')
    expect(host.querySelector('.audio-player__time')?.textContent).toContain('0:00 / 0:09')
  })
})

describe('AudioAssetWorkbench timeline completion', () => {
  test('renders a fractional short sound at the exact visual and slider endpoint', async () => {
    const duration = 0.534
    const transport: AudioWorkbenchTransport = {
      load: vi.fn(
        async (): Promise<AudioTimeline> => ({
          kind: 'pcm-peaks',
          duration,
          minimums: [-0.5],
          maximums: [0.5],
        }),
      ),
      play: vi.fn(async () => {}),
      pause: vi.fn(),
      stop: vi.fn(),
      seek: vi.fn(),
      snapshot: vi.fn(() => ({ currentTime: duration, duration, paused: true })),
      dispose: vi.fn(),
    }
    const strategy: AudioAssetWorkbenchStrategy = {
      kind: 'sound',
      title: '音效',
      unit: '项',
      formatLabel: 'WAV',
      importLabel: '导入 WAV',
      accept: '.wav,audio/wav',
      emptyLabel: '没有音效。',
      prepareImport: vi.fn(),
      allocateId: () => 'sound.authored.test',
      createTransport: () => transport,
    }
    const catalog = structuredClone(catalogTestAssetCatalog)
    delete catalog.assets['sound.heal']!.label
    const session = new EditSession(createCatalogTestState(catalog))

    await act(async () => {
      root.render(
        <AudioAssetWorkbench
          assetDiagnostics={[]}
          referenceIndex={collectCurrentProjectReferenceIndex(session.getState())}
          referenceStatus="current"
          getCurrentReferenceIndex={collectCurrentProjectReferenceIndex}
          catalog={catalog}
          reader={createCatalogTestReader(session)}
          session={session}
          strategy={strategy}
          focusObjectId="sound.hit"
        />,
      )
    })
    await waitForReact(() =>
      expect(host.querySelector('.audio-player__state')?.textContent).toBe('就绪'),
    )
    const soundRows = [...host.querySelectorAll<HTMLElement>('.ds-catalog-row')]
    expect(soundRows.length).toBeGreaterThan(0)
    expect(soundRows.every((row) => row.dataset.leading === 'none')).toBe(true)
    expect(host.querySelector('.ds-catalog-row__leading')).toBeNull()
    const unnamed = soundRows.find(
      (row) => row.querySelector('.ds-catalog-row__meta')?.textContent === 'sound.heal',
    )!
    expect(unnamed.querySelector('.ds-catalog-row__title')?.textContent).toBe('未命名音效')
    expect(unnamed.querySelector('.ds-catalog-row__title')?.textContent).not.toBe(
      unnamed.querySelector('.ds-catalog-row__meta')?.textContent,
    )

    const range = host.querySelector<HTMLInputElement>('.audio-timeline__range')!
    expect(range.valueAsNumber).toBe(1)
    expect(range.max).toBe('1')
    expect(host.querySelector('.audio-player__time')?.textContent).toContain('0:00.53 / 0:00.53')
    expect(host.querySelector('.audio-timeline__progress')?.getAttribute('x1')).toBe('160')

    const previousOwner = { stop: vi.fn() }
    await act(async () => claimEditorAudioPreview(previousOwner))
    await act(async () => {
      host.querySelector<HTMLButtonElement>('[aria-label="播放"]')!.click()
      await Promise.resolve()
    })
    expect(previousOwner.stop).toHaveBeenCalledOnce()
    expect(transport.play).toHaveBeenCalledOnce()
    expect(session.getHistoryVersion()).toBe(0)

    const stopsBeforeReplacement = vi.mocked(transport.stop).mock.calls.length
    await act(async () => claimEditorAudioPreview({ stop: vi.fn() }))
    expect(transport.stop).toHaveBeenCalledTimes(stopsBeforeReplacement + 1)
  })

  test('rechecks live references after the asynchronous delete byte read', async () => {
    const pendingBytes = deferred<ArrayBuffer>()
    const session = new EditSession(createCatalogTestState())
    const reader = {
      ...createCatalogTestReader(session),
      readBytes: vi.fn(() => pendingBytes.promise),
    }
    const transport: AudioWorkbenchTransport = {
      load: vi.fn(async () => activity(1, 1)),
      play: vi.fn(async () => {}),
      pause: vi.fn(),
      stop: vi.fn(),
      seek: vi.fn(),
      snapshot: vi.fn(() => ({ currentTime: 0, duration: 1, paused: true })),
      dispose: vi.fn(),
    }
    const strategy: AudioAssetWorkbenchStrategy = {
      kind: 'sound',
      title: '音效',
      unit: '项',
      formatLabel: 'WAV',
      importLabel: '导入 WAV',
      accept: '.wav,audio/wav',
      emptyLabel: '没有音效。',
      prepareImport: vi.fn(),
      allocateId: () => 'sound.authored.test',
      createTransport: () => transport,
    }
    const staleIndex = collectCurrentProjectReferenceIndex(session.getState())

    await act(async () =>
      root.render(
        <AudioAssetWorkbench
          assetDiagnostics={[]}
          referenceIndex={staleIndex}
          referenceStatus="current"
          getCurrentReferenceIndex={collectCurrentProjectReferenceIndex}
          catalog={catalogTestAssetCatalog}
          reader={reader}
          session={session}
          strategy={strategy}
          focusObjectId="sound.hit"
        />,
      ),
    )
    const deleteButton = [
      ...host.querySelectorAll<HTMLButtonElement>('.ds-object-hero button'),
    ].find((candidate) => candidate.textContent?.trim() === '删除')!
    await act(async () => deleteButton.click())
    const dialog = host.querySelector<HTMLDialogElement>('dialog[aria-label="删除音效"]')!
    const confirm = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(
      (candidate) => candidate.textContent?.trim() === '删除音效',
    )!
    await act(async () => confirm.click())
    expect(reader.readBytes).toHaveBeenCalledWith('sound.hit', 'sound')

    session.dispatch(
      new UpdateManifestAssetRolesCommand({ 'audio.battleItemUseSound': 'sound.hit' }),
    )
    const historyAfterReference = session.getHistoryVersion()
    await act(async () => pendingBytes.resolve(new ArrayBuffer(4)))
    await waitForReact(() =>
      expect(host.textContent).toContain('资源 sound.hit 仍被 1 处引用，不能删除'),
    )

    expect(session.getState().assetCatalog.assets['sound.hit']).toBeDefined()
    expect(session.getHistoryVersion()).toBe(historyAfterReference)
    expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('命中音效')
  })
})
