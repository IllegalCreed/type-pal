import { AMBIENCE_IDENTITY, type AmbienceDef, isIdentityTint } from '@type-pal/content'
import { useEffect, useRef, useState } from 'react'
import {
  DsButton,
  DsColorInput,
  DsField,
  DsNumberInput,
  DsTag,
  DsTextInput,
} from './design-system/index.js'

type Tint = AmbienceDef['tint']

const RGB_CHANNELS = [
  [0, 'R'],
  [1, 'G'],
  [2, 'B'],
] as const

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)))
}

function sameTint(left: Tint, right: Tint): boolean {
  return left[0] === right[0] && left[1] === right[1] && left[2] === right[2]
}

export function formatAmbienceTint(tint: Tint): string {
  return `#${tint.map((channel) => clampChannel(channel).toString(16).padStart(2, '0')).join('')}`
}

function parseHex(value: string): [number, number, number] | undefined {
  const match = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(value.trim())
  if (!match) return undefined
  return [
    Number.parseInt(match[1]!, 16),
    Number.parseInt(match[2]!, 16),
    Number.parseInt(match[3]!, 16),
  ]
}

export function AmbienceTintFields(props: {
  tint: Tint
  onCommit: (tint: Tint) => void
  onPreviewChange: (tint: Tint) => void
}) {
  const { tint, onCommit, onPreviewChange } = props
  const [draft, setDraft] = useState<Tint>(tint)
  const [hexDraft, setHexDraft] = useState(formatAmbienceTint(tint))
  const [hexError, setHexError] = useState('')
  const cancelBlurRef = useRef(false)

  useEffect(() => {
    setDraft(tint)
    setHexDraft(formatAmbienceTint(tint))
    setHexError('')
    onPreviewChange(tint)
  }, [tint, onPreviewChange])

  const preview = (next: Tint): void => {
    setDraft(next)
    setHexDraft(formatAmbienceTint(next))
    setHexError('')
    onPreviewChange(next)
  }

  const commit = (next: Tint = draft): void => {
    if (cancelBlurRef.current) {
      cancelBlurRef.current = false
      preview(tint)
      return
    }
    const canonical: Tint = [clampChannel(next[0]), clampChannel(next[1]), clampChannel(next[2])]
    preview(canonical)
    if (!sameTint(canonical, tint)) onCommit(canonical)
  }

  const cancelDraft = (input: HTMLInputElement): void => {
    cancelBlurRef.current = true
    preview(tint)
    input.blur()
  }

  const updateChannel = (index: 0 | 1 | 2, value: string): void => {
    const parsed = Number(value)
    if (!Number.isFinite(parsed)) return
    const next: [number, number, number] = [...draft]
    next[index] = clampChannel(parsed)
    preview(next)
  }

  return (
    <div className="ambience-tint-fields">
      <div className="ambience-tint-fields__primary">
        <DsField label="颜色" className="ambience-color-field">
          {(control) => (
            <span className="ambience-color-control">
              <span
                className="ambience-color-control__swatch"
                style={{ backgroundColor: formatAmbienceTint(draft) }}
                aria-hidden="true"
              />
              <DsColorInput
                {...control}
                className="ambience-color-control__input"
                aria-label="氛围乘色"
                value={formatAmbienceTint(draft)}
                title="选择全帧乘法色"
                onInput={(event) => {
                  const next = parseHex(event.currentTarget.value)
                  if (next) preview(next)
                }}
                onBlur={() => commit()}
                onKeyDown={(event) => {
                  if (event.key !== 'Escape') return
                  cancelDraft(event.currentTarget)
                }}
              />
            </span>
          )}
        </DsField>
        <DsField label="HEX" error={hexError || undefined} className="ambience-hex-field">
          {(control) => (
            <DsTextInput
              {...control}
              value={hexDraft}
              monospace
              invalid={Boolean(hexError)}
              aria-label="氛围颜色 HEX"
              onChange={(event) => {
                const value = event.target.value
                setHexDraft(value)
                const next = parseHex(value)
                if (next) {
                  setDraft(next)
                  setHexError('')
                  onPreviewChange(next)
                }
              }}
              onBlur={() => {
                if (cancelBlurRef.current) {
                  commit()
                  return
                }
                const next = parseHex(hexDraft)
                if (!next) {
                  setHexError('请输入 6 位十六进制颜色。')
                  return
                }
                commit(next)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
                if (event.key === 'Escape') {
                  cancelDraft(event.currentTarget)
                }
              }}
            />
          )}
        </DsField>
        <div className="ambience-tint-fields__status">
          {isIdentityTint(draft) ? (
            <DsTag tone="neutral">不染色</DsTag>
          ) : (
            <DsButton variant="secondary" onClick={() => commit(AMBIENCE_IDENTITY)}>
              恢复不染色
            </DsButton>
          )}
        </div>
      </div>
      <fieldset className="ambience-rgb-fields">
        <legend className="ds-visually-hidden">RGB 通道</legend>
        {RGB_CHANNELS.map(([index, label]) => (
          <DsField key={label} label={label}>
            {(control) => (
              <DsNumberInput
                {...control}
                min={0}
                max={255}
                value={draft[index]}
                aria-label={`${label} 通道`}
                onChange={(event) => updateChannel(index, event.target.value)}
                onBlur={() => commit()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                  if (event.key === 'Escape') {
                    cancelDraft(event.currentTarget)
                  }
                }}
              />
            )}
          </DsField>
        ))}
      </fieldset>
    </div>
  )
}
