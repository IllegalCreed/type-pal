import { expect } from 'vitest'

/** 跨页面冻结真实对象工作区与唯一中央纵向 owner。 */
export function verifyCanonicalObjectWorkspace(
  host: ParentNode,
  label: string,
  options: { hero?: boolean; noticeSelector?: string; tagName?: 'DIV' | 'MAIN' | 'SECTION' } = {},
): { workspace: HTMLElement; content: HTMLElement } {
  const matches = [...host.querySelectorAll<HTMLElement>('[data-ds-scroll-scope="main"]')].filter(
    (element) => element.getAttribute('aria-label') === label,
  )
  const [workspace, duplicate] = matches
  if (!workspace || duplicate)
    throw new Error(`${label} 工作区应有 1 个，实际 ${matches.length} 个`)
  expect(workspace.tagName).toBe(options.tagName ?? 'MAIN')

  const directOwners = workspace.querySelectorAll<HTMLElement>(
    ':scope > [data-ds-scroll-owner="main"][data-ds-scroll-axis="y"]',
  )
  const content = directOwners[0]
  if (directOwners.length !== 1 || !content)
    throw new Error(`${label} 工作区应有且只有一个直接纵向滚动容器`)
  expect(workspace.querySelectorAll('[data-ds-scroll-owner="main"]')).toHaveLength(1)

  const hero = workspace.querySelector<HTMLElement>(':scope > .ds-object-hero')
  expect(Boolean(hero)).toBe(options.hero ?? true)
  if (hero) expect(content.contains(hero)).toBe(false)

  if (options.noticeSelector) {
    const notice = workspace.querySelector<HTMLElement>(`:scope > ${options.noticeSelector}`)
    expect(notice).not.toBeNull()
    expect(content.contains(notice)).toBe(false)
  }

  return { workspace, content }
}
