import { vi } from 'vitest'

import playMarkup from '../../play.html?raw'

export function mountPlayPage(): void {
  const page = new DOMParser().parseFromString(playMarkup, 'text/html')
  page.querySelector('script[src="/src/play.ts"]')?.remove()
  document.body.replaceChildren(...page.body.children)
}

export function observePlayError(expected: string) {
  const report = console.error
  return vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    const [tag, message] = args
    if (
      args.length === 2 &&
      tag === '[play]' &&
      typeof message === 'string' &&
      message.includes(expected)
    )
      return
    report(...args)
  })
}
