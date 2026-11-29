import { useRef, useState } from 'react'
import { DsFloatingLayer } from './floating-layer.js'
import { DsIcon, type DsIconName } from './icons.js'

export interface DsMenuItem {
  id: string
  label: string
  section?: string
  href?: string
  current?: boolean
  checked?: boolean
  disabled?: boolean
  shortcut?: string
  icon?: DsIconName
  onSelect?: () => void
}

export interface DsMenuDefinition {
  id: string
  label: string
  items: readonly DsMenuItem[]
  visibility?: 'all' | 'wide-medium' | 'narrow'
  layout?: 'list' | 'section-grid'
}

function groupMenuItems(items: readonly DsMenuItem[]) {
  const groups: { section?: string; items: { item: DsMenuItem; itemIndex: number }[] }[] = []
  items.forEach((item, itemIndex) => {
    const previous = groups.at(-1)
    if (!previous || previous.section !== item.section) {
      groups.push({ section: item.section, items: [{ item, itemIndex }] })
    } else {
      previous.items.push({ item, itemIndex })
    }
  })
  return groups
}

function enabledMenuItems(menu: HTMLElement | null): HTMLElement[] {
  return Array.from(
    menu?.querySelectorAll<HTMLElement>('.ds-menu-item:not([aria-disabled="true"])') ?? [],
  )
}

export function DsMenuBar(props: {
  label: string
  menus: readonly DsMenuDefinition[]
  popupAlign?: 'start' | 'end'
  onNavigate?: (event: React.MouseEvent<HTMLAnchorElement>, item: DsMenuItem) => void
}) {
  const [openId, setOpenId] = useState<string>()
  const triggerRefs = useRef(new Map<string, HTMLButtonElement>())
  const activeTriggerRef = useRef<HTMLButtonElement>(null)
  const menuLayerRef = useRef<HTMLDivElement>(null)

  function openMenu(id: string): void {
    activeTriggerRef.current = triggerRefs.current.get(id) ?? null
    setOpenId(id)
  }

  function focusMenu(fromId: string, direction: -1 | 1 | 'first' | 'last'): void {
    // The layout CSS owns breakpoint visibility. Use the rendered entries for keyboard order.
    const visible = props.menus.flatMap(({ id }) => {
      const trigger = triggerRefs.current.get(id)
      const menu = trigger?.parentElement
      return trigger && menu && getComputedStyle(menu).display !== 'none' ? [{ id, trigger }] : []
    })
    if (visible.length === 0) return
    const current = visible.findIndex(({ id }) => id === fromId)
    const index =
      direction === 'first'
        ? 0
        : direction === 'last'
          ? visible.length - 1
          : (current + direction + visible.length) % visible.length
    const target = visible[index]
    if (!target) return
    target.trigger.focus()
    if (openId) openMenu(target.id)
  }

  function focusFirstItem(menuId: string): void {
    if (triggerRefs.current.get(menuId)?.getAttribute('aria-expanded') === 'true') {
      enabledMenuItems(menuLayerRef.current)[0]?.focus()
    }
  }

  return (
    <div className="ds-menubar" role="menubar" aria-label={props.label}>
      {props.menus.map((menu) => (
        <div key={menu.id} className="ds-menu" data-menu-visibility={menu.visibility ?? 'all'}>
          <button
            ref={(node) => {
              if (node) triggerRefs.current.set(menu.id, node)
              else triggerRefs.current.delete(menu.id)
              if (openId === menu.id) activeTriggerRef.current = node
            }}
            type="button"
            role="menuitem"
            className="ds-menu-trigger"
            aria-haspopup="menu"
            aria-expanded={openId === menu.id}
            onClick={() => {
              const next = openId === menu.id ? undefined : menu.id
              if (next) openMenu(next)
              else setOpenId(undefined)
              if (next) requestAnimationFrame(() => focusFirstItem(menu.id))
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft') focusMenu(menu.id, -1)
              else if (event.key === 'ArrowRight') focusMenu(menu.id, 1)
              else if (event.key === 'Home') focusMenu(menu.id, 'first')
              else if (event.key === 'End') focusMenu(menu.id, 'last')
              else if (['ArrowDown', 'Enter', ' '].includes(event.key)) {
                openMenu(menu.id)
                requestAnimationFrame(() => focusFirstItem(menu.id))
              } else return
              event.preventDefault()
            }}
          >
            {menu.label}
          </button>
          <DsFloatingLayer
            open={openId === menu.id}
            anchorRef={activeTriggerRef}
            layerRef={menuLayerRef}
            className="ds-menu-floating-layer"
            width="content"
            align={menu.visibility === 'narrow' ? 'center' : (props.popupAlign ?? 'start')}
            maxHeight={720}
            gap={8}
            onDismiss={() => {
              setOpenId(undefined)
              activeTriggerRef.current?.focus()
            }}
          >
            <div
              className="ds-menu-popover"
              data-layout={menu.layout ?? 'list'}
              data-menu-visibility={menu.visibility ?? 'all'}
              role="menu"
              aria-label={menu.label}
              onKeyDown={(event) => {
                const items = enabledMenuItems(event.currentTarget)
                const activeElement = document.activeElement
                const current =
                  activeElement instanceof HTMLElement ? items.indexOf(activeElement) : -1
                if (event.key === 'Escape') {
                  setOpenId(undefined)
                  triggerRefs.current.get(menu.id)?.focus()
                } else if (event.key === 'ArrowDown') {
                  items[(current + 1 + items.length) % items.length]?.focus()
                } else if (event.key === 'ArrowUp') {
                  items[(current - 1 + items.length) % items.length]?.focus()
                } else if (event.key === 'Home') items[0]?.focus()
                else if (event.key === 'End') items[items.length - 1]?.focus()
                else if (event.key === 'ArrowLeft') focusMenu(menu.id, -1)
                else if (event.key === 'ArrowRight') focusMenu(menu.id, 1)
                else {
                  if (
                    event.ctrlKey ||
                    event.metaKey ||
                    event.altKey ||
                    event.nativeEvent.isComposing ||
                    event.key === ' ' ||
                    [...event.key].length !== 1
                  )
                    return
                  const prefix = event.key.toLocaleLowerCase()
                  const from = current + 1
                  const target = [...items.slice(from), ...items.slice(0, from)].find((item) =>
                    item
                      .querySelector('.ds-menu-item__label')
                      ?.textContent?.toLocaleLowerCase()
                      .startsWith(prefix),
                  )
                  if (!target) return
                  target.focus()
                }
                event.preventDefault()
              }}
            >
              <div className="ds-menu-group-flow" role="presentation">
                {groupMenuItems(menu.items).map((group) => (
                  // biome-ignore lint/a11y/useSemanticElements: Named command/menu group, not a form fieldset.
                  <div
                    className="ds-menu-group"
                    role="group"
                    aria-label={group.section}
                    key={`${group.section ?? 'items'}:${group.items[0]?.item.id ?? 'empty'}`}
                  >
                    {group.section ? (
                      <div className="ds-menu-section-title" role="presentation">
                        {group.section}
                      </div>
                    ) : null}
                    {group.items.map(({ item, itemIndex }) => {
                      const common = {
                        className: 'ds-menu-item',
                        role: item.checked === undefined ? 'menuitem' : 'menuitemcheckbox',
                        tabIndex: itemIndex === 0 ? 0 : -1,
                        'aria-disabled': item.disabled || undefined,
                        'aria-current': item.current ? ('page' as const) : undefined,
                        'aria-checked': item.checked,
                      }
                      const content = (
                        <>
                          {item.icon ? <DsIcon name={item.icon} /> : null}
                          <span className="ds-menu-item__label">{item.label}</span>
                          <span className="ds-spacer" />
                          {item.shortcut ? (
                            <span className="ds-field__help">{item.shortcut}</span>
                          ) : null}
                          {item.checked ? (
                            <DsIcon className="ds-menu-item__check" name="check" />
                          ) : null}
                        </>
                      )
                      return item.href ? (
                        <a
                          key={item.id}
                          {...common}
                          href={item.disabled ? undefined : item.href}
                          onClick={(event) => {
                            if (item.disabled) {
                              event.preventDefault()
                              return
                            }
                            props.onNavigate?.(event, item)
                            setOpenId(undefined)
                          }}
                        >
                          {content}
                        </a>
                      ) : (
                        <button
                          key={item.id}
                          {...common}
                          type="button"
                          disabled={item.disabled}
                          onClick={() => {
                            item.onSelect?.()
                            setOpenId(undefined)
                          }}
                        >
                          {content}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          </DsFloatingLayer>
        </div>
      ))}
    </div>
  )
}
