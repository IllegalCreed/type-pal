import {
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useId,
} from 'react'
import type { DsControlSize } from './control-types.js'
import { classes } from './control-utils.js'
import { DsHelpTip } from './help-tips.js'

/**
 * 主工作区相关字段的共享标签轨。字段自身继续持有 label/help/error 与输入事务语义；
 * 本组只负责统一轨道和基于自身容器宽度的 responsive / stacked 布局。
 */
export function DsFieldGroup(props: {
  children: ReactNode
  className?: string
  layout?: 'responsive' | 'stacked'
  labelTrack?: 'default' | 'wide'
}) {
  return (
    <div
      className={classes('ds-field-group', props.className)}
      data-ds-field-group=""
      data-layout={props.layout ?? 'responsive'}
      data-label-track={props.labelTrack ?? 'default'}
    >
      {props.children}
    </div>
  )
}

export type DsFieldHelp = string | { label: string; content: ReactNode }

export function DsField(props: {
  id?: string
  label: string
  layout?: 'stacked' | 'inline'
  required?: boolean
  help?: DsFieldHelp
  error?: string
  children: ReactNode | ((control: DsFieldControlProps) => ReactNode)
  className?: string
}) {
  const generatedId = useId()
  const id = props.id ?? generatedId
  const inlineHelp = typeof props.help === 'string' ? props.help : undefined
  const helpTip = typeof props.help === 'object' ? props.help : undefined
  const descriptionId = props.error || inlineHelp ? `${id}-description` : undefined
  const label = (
    <label className="ds-field__label" htmlFor={id}>
      {props.label}
      {props.required ? (
        <span className="ds-field__required" aria-hidden="true">
          *
        </span>
      ) : null}
    </label>
  )
  return (
    <div
      className={classes(
        'ds-field',
        props.layout === 'inline' && 'ds-field--inline',
        props.className,
      )}
      data-field-id={id}
      data-support={Boolean(props.error || inlineHelp) || undefined}
    >
      {helpTip ? (
        <span className="ds-field__label-group">
          {label}
          <DsHelpTip label={helpTip.label}>{helpTip.content}</DsHelpTip>
        </span>
      ) : (
        label
      )}
      <div data-ds-control-id={id} data-ds-description-id={descriptionId}>
        {typeof props.children === 'function'
          ? props.children({
              id,
              'aria-describedby': descriptionId,
              'aria-invalid': props.error ? true : undefined,
            })
          : props.children}
      </div>
      {props.error ? (
        <div id={descriptionId} className="ds-field__error" role="alert">
          {props.error}
        </div>
      ) : inlineHelp ? (
        <div id={descriptionId} className="ds-field__help">
          {inlineHelp}
        </div>
      ) : null}
    </div>
  )
}

export interface DsFieldControlProps {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: true
}

export type DsFieldChromeProps = {
  id?: string
  label: string
  layout?: 'stacked' | 'inline'
  required?: boolean
  help?: DsFieldHelp
  error?: string
  fieldClassName?: string
}

/** One canonical form shell: a fluid control with optional leading content and trailing actions. */
export function DsControlGroup(props: {
  control: ReactNode
  leading?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <span className={classes('ds-control-group', props.className)}>
      {props.leading ? <span className="ds-control-group__leading">{props.leading}</span> : null}
      <span className="ds-control-group__control">{props.control}</span>
      {props.actions ? <span className="ds-control-group__actions">{props.actions}</span> : null}
    </span>
  )
}

type DsSizedRecipeElement = ReactElement<{ size?: DsControlSize }>

function assertRecipeOwnsDensity(children: ReactNode, owner: string): void {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return
    const childProps = child.props as { children?: ReactNode; size?: DsControlSize }
    if (Object.hasOwn(childProps, 'size')) throw new Error(`density 只能由 ${owner} 设置`)
    if (childProps.children !== undefined) assertRecipeOwnsDensity(childProps.children, owner)
  })
}

function withRecipeDensity(
  element: DsSizedRecipeElement,
  density: DsControlSize,
  owner: string,
): DsSizedRecipeElement {
  assertRecipeOwnsDensity(element, owner)
  return cloneElement(element, { size: density })
}

/**
 * 选择/输入与尾部文字动作的唯一同行配方。density 只能在父级选一次，业务槽位不得自行覆写。
 */
export function DsInlineComposer(props: {
  density: DsControlSize
  control: DsSizedRecipeElement
  action: DsSizedRecipeElement
  className?: string
}) {
  return (
    <div className={classes('ds-inline-composer', props.className)} data-density={props.density}>
      <div className="ds-inline-composer__layout">
        <div className="ds-inline-composer__control">
          {withRecipeDensity(props.control, props.density, 'DsInlineComposer')}
        </div>
        <div className="ds-inline-composer__action">
          {withRecipeDensity(props.action, props.density, 'DsInlineComposer')}
        </div>
      </div>
    </div>
  )
}

/**
 * 有序/可删除重复项的公共表面。领域 class 只决定列语义；尺寸档、边框和节奏由本配方持有。
 */
export function DsRepeatRow(props: {
  density: DsControlSize
  children: ReactNode
  className?: string
}) {
  assertRecipeOwnsDensity(props.children, 'DsRepeatRow')
  return (
    <div className={classes('ds-repeat-row', props.className)} data-density={props.density}>
      {props.children}
    </div>
  )
}

/** 不可拆的同项动作组；density 统一命中区，窄容器只能整组换行。 */
export function DsActionGroup(props: {
  density: DsControlSize
  children: ReactNode
  className?: string
}) {
  return (
    <span className={classes('ds-action-group', props.className)} data-density={props.density}>
      {props.children}
    </span>
  )
}

/** 数值字段的有界宽度；窄容器中仍允许收缩到可用宽度。 */
export function DsFieldMeasure(props: {
  measure: 'short-number'
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={classes('ds-field-measure', `ds-field-measure--${props.measure}`, props.className)}
      data-measure={props.measure}
    >
      {props.children}
    </div>
  )
}

/** 主表单短数值集合的唯一响应式列配方；列数只由容器可用宽度决定。 */
export function DsNumberFieldGrid(props: { children: ReactNode; className?: string }) {
  return (
    <div className={classes('ds-number-field-grid', props.className)} data-ds-number-field-grid="">
      {props.children}
    </div>
  )
}

/**
 * 有序编辑行的固定序号标记。它与 compact 控件同高，但不承担按钮或状态标签语义。
 */
export function DsSequenceIndex(props: {
  value: string | number
  accessibleLabel?: string
  decorative?: boolean
  className?: string
}) {
  return (
    <span
      className={classes('ds-sequence-index', props.className)}
      aria-hidden={props.decorative || undefined}
    >
      <span aria-hidden="true">{props.value}</span>
      {!props.decorative ? (
        <span className="ds-visually-hidden">
          {props.accessibleLabel ?? `第 ${props.value} 项`}
        </span>
      ) : null}
    </span>
  )
}
