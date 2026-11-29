import type { ReactNode } from 'react'

export type DsLocatorRowAction = (
  | {
      href: string
      ariaLabel?: string
      target?: string
      rel?: string
      onActivate?: never
    }
  | {
      onActivate: () => void
      ariaLabel?: string
      href?: never
      target?: never
      rel?: never
    }
) & { label?: ReactNode }

/** Reference 与 Diagnostic 共用的唯一定位行根节点；业务语义仍由各自公开配方持有。 */
export function DsLocatorRowFrame(props: {
  action?: DsLocatorRowAction
  className: string
  content: ReactNode
}) {
  if (typeof props.action?.href === 'string')
    return (
      <a
        className={props.className}
        data-actionable="true"
        href={props.action.href}
        target={props.action.target}
        rel={props.action.rel}
        aria-label={props.action.ariaLabel}
      >
        {props.content}
      </a>
    )
  if (props.action)
    return (
      <button
        type="button"
        className={props.className}
        data-actionable="true"
        aria-label={props.action.ariaLabel}
        onClick={props.action.onActivate}
      >
        {props.content}
      </button>
    )
  return <article className={props.className}>{props.content}</article>
}
