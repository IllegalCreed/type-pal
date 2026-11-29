import {
  type ButtonHTMLAttributes,
  Children,
  type ComponentPropsWithoutRef,
  forwardRef,
  type ReactNode,
} from 'react'
import { DsListHeader, DsTextInput, dsClasses } from './controls.js'

/**
 * 普通对象目录的固定滚动壳。标题与筛选固定在顶部，只有内部 nav 持有目录纵向滚动。
 * 虚拟目录继续直接使用 DsVirtualList，不得嵌套本配方。
 */
export const DsCatalogWorkspace = forwardRef<
  HTMLDivElement,
  {
    label: string
    header: ReactNode
    children: ReactNode
    className?: string
    contentClassName?: string
  }
>(function DsCatalogWorkspace(props, ref) {
  return (
    <div
      ref={ref}
      className={dsClasses('ds-catalog-workspace', props.className)}
      data-ds-scroll-scope="catalog"
    >
      {props.header}
      <nav
        className={dsClasses('ds-catalog-workspace__content', props.contentClassName)}
        aria-label={props.label}
        data-ds-scroll-owner="catalog"
        data-ds-scroll-axis="y"
      >
        {props.children}
      </nav>
    </div>
  )
})

/** 目录中的完整宽度对象行；选中态固定为方角面 + 左侧强调线。 */
export const DsCatalogRow = forwardRef<
  HTMLButtonElement,
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'> & {
    selected?: boolean
    level?: 'primary' | 'secondary'
    density?: 'compact' | 'standard'
    leading?: ReactNode
    title: ReactNode
    meta?: ReactNode
    trailing?: ReactNode
  }
>(function DsCatalogRow(props, ref) {
  const {
    selected = false,
    level = 'primary',
    density = 'standard',
    leading,
    title,
    meta,
    trailing,
    className,
    ...buttonProps
  } = props
  const selectionSemantics =
    buttonProps.role === 'option'
      ? { 'aria-selected': selected, 'aria-pressed': undefined }
      : { 'aria-pressed': selected, 'aria-selected': undefined }
  return (
    <button
      type="button"
      {...buttonProps}
      ref={ref}
      className={dsClasses('ds-catalog-row', `ds-catalog-row--${level}`, className)}
      {...selectionSemantics}
      data-selected={selected || undefined}
      data-level={level}
      data-density={density}
      data-leading={leading ? 'present' : 'none'}
    >
      {leading ? <span className="ds-catalog-row__leading">{leading}</span> : null}
      <span className="ds-catalog-row__body">
        <strong className="ds-catalog-row__title">{title}</strong>
        {meta ? <span className="ds-catalog-row__meta">{meta}</span> : null}
      </span>
      {trailing ? <span className="ds-catalog-row__trailing">{trailing}</span> : null}
    </button>
  )
})

/**
 * 目录中的分组标题。一级分组可承载新增等集合动作，二级分组只负责给同类对象建立清晰层级。
 */
export function DsCatalogGroupHeader(props: {
  title: ReactNode
  count?: number
  level?: 'primary' | 'secondary'
  actions?: ReactNode
  className?: string
}) {
  const level = props.level ?? 'primary'
  return (
    <div
      className={dsClasses(
        'ds-catalog-group-header',
        `ds-catalog-group-header--${level}`,
        props.className,
      )}
      data-level={level}
    >
      {level === 'primary' ? (
        <h3 className="ds-catalog-group-header__title">{props.title}</h3>
      ) : (
        <h4 className="ds-catalog-group-header__title">{props.title}</h4>
      )}
      {props.count === undefined ? null : (
        <span className="ds-catalog-group-header__count">{props.count}</span>
      )}
      <span className="ds-catalog-group-header__spacer" />
      {props.actions ? (
        <span className="ds-catalog-group-header__actions">{props.actions}</span>
      ) : null}
    </div>
  )
}

/**
 * 目录中的分组列表。负责滚动收缩、分组间节奏和空分组文案，业务页只提供分类语义。
 */
export function DsCatalogGroupList(props: { label: string; children: ReactNode }) {
  return (
    <nav className="ds-catalog-group-list" aria-label={props.label}>
      {props.children}
    </nav>
  )
}

export function DsCatalogGroupEmpty(props: { children: ReactNode }) {
  return <p className="ds-catalog-group-list__empty">{props.children}</p>
}

/**
 * 目录栏的统一搜索入口。外层配方负责为焦点环预留安全边距，并保证控件能随窄侧栏收缩。
 */
export const DsCatalogFilter = forwardRef<
  HTMLInputElement,
  Omit<ComponentPropsWithoutRef<typeof DsTextInput>, 'size'>
>(function DsCatalogFilter(props, ref) {
  return (
    <div className="ds-catalog-filter">
      <DsTextInput {...props} ref={ref} size="compact" />
    </div>
  )
})

export interface DsCatalogControlsProps extends ComponentPropsWithoutRef<typeof DsListHeader> {
  search?: ComponentPropsWithoutRef<typeof DsCatalogFilter>
  scope?: ReactNode
  filters?: ReactNode
  className?: string
}

/**
 * 左侧目录标题与筛选区的唯一组合配方。领域页面保留筛选状态，只提供共享控件槽位。
 */
export function DsCatalogControls(props: DsCatalogControlsProps) {
  const { search, scope, filters, className, ...headerProps } = props
  const filterItems = Children.toArray(filters)
  const hasBody = Boolean(scope || search || filterItems.length > 0)

  return (
    <div className={dsClasses('ds-catalog-controls', className)}>
      <DsListHeader {...headerProps} />
      {hasBody ? (
        <div className="ds-catalog-controls__body">
          {scope ? <div className="ds-catalog-controls__scope">{scope}</div> : null}
          {search ? (
            <div className="ds-catalog-controls__search">
              <DsCatalogFilter {...search} />
            </div>
          ) : null}
          {filterItems.length > 0 ? (
            <div className="ds-catalog-controls__filters" data-filter-count={filterItems.length}>
              {Children.map(filterItems, (filter) => (
                <div className="ds-catalog-controls__filter">{filter}</div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
