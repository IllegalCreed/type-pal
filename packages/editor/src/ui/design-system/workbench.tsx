import {
  createContext,
  forwardRef,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
} from 'react'
import { createPortal } from 'react-dom'
import { type DsControlSize, type DsTabItem, DsTabs, dsClasses } from './controls.js'

export type DsWorkbenchKind = 'object' | 'media' | 'script' | 'table'

const DsInspectorContext = createContext(false)

function useHostRef(ref: Ref<HTMLElement> | undefined) {
  return useCallback(
    (node: HTMLElement | null) => {
      if (typeof ref === 'function') return ref(node)
      if (ref) ref.current = node
    },
    [ref],
  )
}

/** 真实 Inspector 外壳；业务页面不得自行写 data-ds-inspector-host。 */
export function DsInspectorHost(props: {
  as?: 'div' | 'aside' | 'section'
  className?: string
  children: ReactNode
  hostRef?: Ref<HTMLElement>
  'aria-label'?: string
}) {
  const Element = props.as ?? 'div'
  const attachHost = useHostRef(props.hostRef)
  return (
    <DsInspectorContext.Provider value>
      <Element
        ref={attachHost}
        className={props.className}
        aria-label={props['aria-label']}
        data-ds-inspector-host=""
      >
        {props.children}
      </Element>
    </DsInspectorContext.Provider>
  )
}

/** 把 Inspector 属性内容安全桥接到真实 Inspector DOM host。 */
export function DsInspectorPortal(props: { host: HTMLElement; children: ReactNode }) {
  if (!props.host.closest('[data-ds-inspector-host]'))
    throw new Error('DsInspectorPortal target must be inside a DsInspector host')
  return createPortal(
    <DsInspectorContext.Provider value>{props.children}</DsInspectorContext.Provider>,
    props.host,
  )
}

export function DsWorkbench(props: {
  kind: DsWorkbenchKind
  list?: ReactNode
  main: ReactNode
  inspector?: ReactNode
  label: string
}) {
  return (
    <section className={`ds-workbench ds-workbench--${props.kind}`} aria-label={props.label}>
      {props.list ? <aside className="ds-workbench__list">{props.list}</aside> : null}
      <main className="ds-workbench__main">{props.main}</main>
      {props.inspector ? (
        <DsInspectorHost as="aside" className="ds-workbench__inspector">
          {props.inspector}
        </DsInspectorHost>
      ) : null}
    </section>
  )
}

/**
 * 对象型工作台的唯一标题配方。领域页面只提供内容槽位，不得覆写结构或字号。
 */
export function DsObjectHero(props: {
  eyebrow: ReactNode
  title: ReactNode
  objectId?: ReactNode
  summary?: ReactNode
  media?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <header
      className={dsClasses('ds-object-hero', props.className)}
      data-has-media={props.media ? 'true' : 'false'}
    >
      {props.media ? <div className="ds-object-hero__media">{props.media}</div> : null}
      <div className="ds-object-hero__body">
        <p className="ds-object-hero__eyebrow">{props.eyebrow}</p>
        <h1 className="ds-object-hero__title">{props.title}</h1>
        {props.objectId ? <code className="ds-object-hero__id">{props.objectId}</code> : null}
        {props.summary ? <p className="ds-object-hero__summary">{props.summary}</p> : null}
      </div>
      {props.meta || props.actions ? (
        <div className="ds-object-hero__aside">
          {props.meta ? <div className="ds-object-hero__meta">{props.meta}</div> : null}
          {props.actions ? <div className="ds-object-hero__actions">{props.actions}</div> : null}
        </div>
      ) : null}
    </header>
  )
}

/**
 * 对象工作区的固定滚动壳。Hero 固定在中央列顶部，长内容只能由内部 content 持有滚动。
 * 领域页面可追加 className 做背景或宽度布局，但不得另建并列的 overflow owner。
 */
export const DsObjectWorkspaceContent = forwardRef<
  HTMLDivElement,
  {
    children: ReactNode
    className?: string
  }
>(function DsObjectWorkspaceContent(props, ref) {
  return (
    <div
      ref={ref}
      className={dsClasses('ds-object-workspace__content', props.className)}
      data-ds-scroll-owner="main"
      data-ds-scroll-axis="y"
    >
      {props.children}
    </div>
  )
})

export const DsObjectWorkspace = forwardRef<
  HTMLElement,
  {
    as?: 'div' | 'section' | 'main'
    label: string
    hero?: ReactNode
    children: ReactNode
    className?: string
    contentClassName?: string
    contentMode?: 'wrapped' | 'manual'
  }
>(function DsObjectWorkspace(props, ref) {
  const Element = props.as ?? 'section'
  const attachWorkspace = useHostRef(ref)
  return (
    <Element
      ref={attachWorkspace}
      className={dsClasses('ds-object-workspace', props.className)}
      aria-label={props.label}
      data-ds-scroll-scope="main"
    >
      {props.hero}
      {props.contentMode === 'manual' ? (
        props.children
      ) : (
        <DsObjectWorkspaceContent className={props.contentClassName}>
          {props.children}
        </DsObjectWorkspaceContent>
      )}
    </Element>
  )
})

/** 中央编辑区的结构化任务分组。 */
export function DsWorkbenchSection(props: {
  title: ReactNode
  eyebrow?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  contentClassName?: string
  contentLayout?: 'form' | 'list'
}) {
  const contentLayout = props.contentLayout ?? 'form'
  return (
    <section className={dsClasses('ds-workbench-section', props.className)}>
      <header className="ds-workbench-section__header">
        <div className="ds-workbench-section__heading">
          {props.eyebrow ? <p className="ds-workbench-section__eyebrow">{props.eyebrow}</p> : null}
          <h2 className="ds-workbench-section__title">{props.title}</h2>
          {props.description ? (
            <p className="ds-workbench-section__description">{props.description}</p>
          ) : null}
        </div>
        {props.actions ? (
          <div className="ds-workbench-section__actions">{props.actions}</div>
        ) : null}
      </header>
      <div
        className={dsClasses('ds-workbench-section__content', props.contentClassName)}
        data-content-layout={contentLayout}
      >
        {props.children}
      </div>
    </section>
  )
}

/** Inspector 的唯一带 padding 分区，避免说明和操作贴边。 */
export function DsInspectorSection(props: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={dsClasses('ds-inspector-section', props.className)}>
      <header className="ds-inspector-section__header">
        <h2 className="ds-inspector-section__title">{props.title}</h2>
        {props.actions}
      </header>
      {props.description ? (
        <p className="ds-inspector-section__description">{props.description}</p>
      ) : null}
      <div className="ds-inspector-section__content">{props.children}</div>
    </section>
  )
}

/**
 * Inspector 基本信息的统一双列属性表。领域页面只提供值或控件，不再自行拼接标签列与信息卡。
 */
export function DsPropertyGrid(props: { children: ReactNode; className?: string }) {
  const inInspector = useContext(DsInspectorContext)
  const elementRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (
      import.meta.env.DEV &&
      elementRef.current &&
      !elementRef.current.closest('[data-ds-inspector-host]')
    )
      throw new Error('DsPropertyGrid must render under a real Inspector DOM host')
  }, [])
  if (import.meta.env.DEV && !inInspector)
    throw new Error('DsPropertyGrid must render inside a real DsInspector host')
  return (
    <div ref={elementRef} className={dsClasses('ds-property-grid', props.className)}>
      {props.children}
    </div>
  )
}

/** Inspector 属性表中的单行；帮助文字跟随对应值，不另起一套表单布局。 */
export function DsPropertyRow(props: {
  label: ReactNode
  children: ReactNode
  help?: ReactNode
  labelFor?: string
  className?: string
}) {
  const label = props.labelFor ? (
    <label className="ds-property-row__label" htmlFor={props.labelFor}>
      {props.label}
    </label>
  ) : (
    <span className="ds-property-row__label">{props.label}</span>
  )
  return (
    <div
      className={dsClasses('ds-property-row', props.className)}
      data-property-label={typeof props.label === 'string' ? props.label : undefined}
    >
      {label}
      <div className="ds-property-row__value">
        {props.children}
        {props.help ? <p className="ds-property-row__help">{props.help}</p> : null}
      </div>
    </div>
  )
}

/** 主工作区和对话框的只读信息列表；不借用 Inspector 的 60px 属性轨。 */
export function DsReadoutList(props: { children: ReactNode; className?: string }) {
  return (
    <dl className={dsClasses('ds-readout-list', props.className)} data-ds-readout-list="">
      {props.children}
    </dl>
  )
}

/** 只读信息行；宽容器共享 96px 名称轨，窄于 480px 整行上下排列。 */
export function DsReadoutRow(props: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={dsClasses('ds-readout-row', props.className)}>
      <dt className="ds-readout-row__label">{props.label}</dt>
      <dd className="ds-readout-row__value">{props.children}</dd>
    </div>
  )
}

export interface DsInspectorTabItem extends DsTabItem {
  panel: ReactNode
}

/**
 * 长 Inspector 的固定分区骨架：标题由页面外壳持有，Tabs 固定，只有当前面板滚动。
 */
export function DsInspectorTabs(props: {
  id: string
  label: string
  items: readonly DsInspectorTabItem[]
  activeId: string
  onChange: (id: string) => void
  size?: DsControlSize
  className?: string
}) {
  return (
    <DsInspectorContext.Provider value>
      <section
        className={dsClasses('ds-inspector-tabs', props.className)}
        data-ds-inspector-host=""
        data-ds-scroll-scope="inspector"
      >
        <DsTabs
          label={props.label}
          items={props.items}
          activeId={props.activeId}
          onChange={props.onChange}
          size={props.size}
          variant="inspector"
          idPrefix={props.id}
        />
        <div className="ds-inspector-tabs__panels">
          {props.items.map((item) => (
            <div
              key={item.id}
              id={`${props.id}-panel-${item.id}`}
              className="ds-inspector-tabs__panel"
              role="tabpanel"
              aria-labelledby={`${props.id}-tab-${item.id}`}
              // biome-ignore lint/a11y/noNoninteractiveTabindex: APG tab panels are keyboard entry points; hidden panels are excluded by the hidden attribute.
              tabIndex={0}
              hidden={item.id !== props.activeId}
              data-ds-scroll-owner={item.id === props.activeId ? 'inspector' : undefined}
              data-ds-scroll-axis={item.id === props.activeId ? 'y' : undefined}
            >
              {item.panel}
            </div>
          ))}
        </div>
      </section>
    </DsInspectorContext.Provider>
  )
}
