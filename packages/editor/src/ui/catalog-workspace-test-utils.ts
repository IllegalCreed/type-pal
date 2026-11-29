import { expect } from 'vitest'

export function verifyCatalogWorkspace(host: HTMLElement, label: string): HTMLElement {
  const owners = [
    ...host.querySelectorAll<HTMLElement>('nav.ds-catalog-workspace__content'),
  ].filter((candidate) => candidate.getAttribute('aria-label') === label)
  const [owner, duplicate] = owners
  if (!owner || duplicate)
    throw new Error(`${label} 目录滚动容器应有 1 个，实际 ${owners.length} 个`)
  const workspace = owner.parentElement
  expect(workspace?.classList.contains('ds-catalog-workspace')).toBe(true)
  expect(workspace?.dataset.dsScrollScope).toBe('catalog')
  expect(owner.dataset.dsScrollOwner).toBe('catalog')
  expect(owner.dataset.dsScrollAxis).toBe('y')
  expect(owner.hasAttribute('tabindex')).toBe(false)
  expect(workspace?.querySelectorAll(':scope > [data-ds-scroll-owner="catalog"]')).toHaveLength(1)
  expect(workspace?.querySelector(':scope > .ds-catalog-controls')).not.toBeNull()

  let ancestor = workspace?.parentElement
  while (ancestor && ancestor !== host) {
    expect(ancestor.dataset.dsScrollOwner, `${label} ancestor scroll owner`).toBeUndefined()
    ancestor = ancestor.parentElement
  }
  return owner
}
