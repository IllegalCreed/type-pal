import type { AuthorCommand } from '@type-pal/content'
import { expect, onTestFinished, vi } from 'vitest'
import { drain, key } from './driver.js'
import { shellScene } from './project.js'
import { bootScenario, installShellHost, state } from './scenarios.js'

export function dither(): { active: boolean; step: number; pr: number; prepareMs: number | null } {
  return Reflect.get(window, '__rfDither')
}
export function pauseWorld() {
  const label = [...document.querySelectorAll<HTMLLabelElement>('label')].find((candidate) =>
    candidate.textContent?.startsWith('帧步进（'),
  )
  const input = label?.querySelector<HTMLInputElement>('input[type="checkbox"]')
  if (!input) throw new Error('real debug world-step checkbox missing')
  input.click()
  expect(input.checked).toBe(true)
}

export async function runPresentation(
  body: AuthorCommand[],
  {
    query = '',
    trigger = 'interact',
  }: { query?: '' | '?debug'; trigger?: 'interact' | 'touch' } = {},
) {
  const h = await installShellHost(query)
  onTestFinished(async () => {
    await h.close()
    for (const property of ['__rfDither', '__rfSceneEntry'])
      Reflect.deleteProperty(window, property)
  })
  let wall = 0,
    raf = 0
  vi.spyOn(performance, 'now').mockImplementation(() => wall)
  const present = h.frame
  h.frame = (dt = 100) => {
    wall += dt
    const elapsed = wall - raf
    raf = wall
    return present(elapsed)
  }
  // External Canvas data adapter. Blank pixels cannot establish visual correctness; these
  // cases assert actual production step calls, dialogue phase and awaited script completion.
  vi.stubGlobal(
    'ImageData',
    class {
      readonly colorSpace = 'srgb'
      constructor(
        readonly data: Uint8ClampedArray,
        readonly width: number,
        readonly height: number,
      ) {}
    },
  )
  const first = shellScene('a')
  // Face the interaction target one step east of the entry.
  if (trigger === 'interact') first.entry.facing = 'right'
  first.entities = [
    {
      id: 'talker',
      zone: true,
      pos: { col: 3, row: 2, height: 0 },
      initialPage: 'normal',
      pages: [
        {
          id: 'normal',
          label: 'Normal',
          trigger: 'show',
          triggerActivation: { on: trigger, range: trigger === 'touch' ? 0 : 2 },
        },
      ],
      behaviors: {
        trigger: {
          show: {
            label: 'Presentation',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'once',
              stages: [{ id: 'once', body, next: { kind: 'complete' } }],
            },
          },
        },
      },
    },
  ]
  if (trigger === 'touch') {
    const screen = document.querySelector('canvas')
    if (!screen) throw new Error('missing game canvas')
    screen.width = 1280
    screen.height = 800
    first.entities.push({
      id: 'guest',
      sprite: 'walker',
      pos: { col: 4, row: 3, height: 0 },
      facing: 'down',
      collide: false,
    })
  }
  const fixture = await bootScenario(h, {
    first,
    ...(query === '?debug'
      ? { sharedScripts: { cancelFilm: { name: 'Cancelable presentation', self: 'none', body } } }
      : {}),
  })
  await drain()
  const transition = await import('../../dither-transition.js')
  const steps = vi.spyOn(transition, 'applyDitherPaletteTransition')
  return {
    h,
    fixture,
    steps,
    now: () => wall,
    cost: (ms: number) => {
      wall += ms
    },
    frame: async (dt: number) => {
      await h.frame(dt)
      await drain()
      await h.settleIO()
    },
    start: async () => {
      await key(h, 'Enter', 0)
      await h.settleIO()
      expect(state().script.running).toBe(true)
    },
  }
}
