import { type ReactNode, useMemo, useState } from 'react'
import { COMMAND_CATALOG } from '../core/command-catalog.js'
import { DsCatalogControls } from './design-system/index.js'

/** 只读作者指令手册。事件触发与具体脚本仍归所在场景。 */
export function EventLibTab(props: { tabBar?: ReactNode }) {
  const { tabBar } = props
  const [filter, setFilter] = useState('')
  const groups = useMemo(() => {
    const matchesByGroup = new Map<string, typeof COMMAND_CATALOG>()
    const needle = filter.toLowerCase()
    for (const command of COMMAND_CATALOG) {
      if (
        filter &&
        !command.name.includes(filter) &&
        !command.kind.toLowerCase().includes(needle) &&
        !command.origin?.toLowerCase().includes(needle) &&
        !command.desc.toLowerCase().includes(needle) &&
        !command.params.some(([name, description]) =>
          `${name} ${description}`.toLowerCase().includes(needle),
        )
      )
        continue
      const list = matchesByGroup.get(command.group) ?? []
      list.push(command)
      matchesByGroup.set(command.group, list)
    }
    return matchesByGroup
  }, [filter])
  return (
    <>
      <div className="outliner outliner--split data-outliner">
        {tabBar}
        <DsCatalogControls
          title="指令手册"
          count={COMMAND_CATALOG.length}
          unit="条"
          search={{
            'aria-label': '搜索指令手册',
            placeholder: '搜指令 名/kind/原版op…',
            value: filter,
            onChange: (event) => setFilter(event.target.value),
          }}
        />
        <div className="insp-empty ds-empty-state--offset">
          当前全部作者指令的参考手册(参数/语义/原版 opcode 对照);在通用脚本编辑器
          「添加指令」中使用。事件本身在场景中配置。
        </div>
      </div>
      <div className="canvas-wrap data-body">
        <div className="et-scroll catalog">
          {[...groups.entries()].map(([group, items]) => (
            <div key={group} className="section">
              <h4>{group}</h4>
              {items.map((command) => (
                <div key={command.kind} className="cat-row">
                  <div className="cat-head">
                    <span className="ico">{command.icon}</span>
                    <b>{command.name}</b>
                    <code className="mono">{command.kind}</code>
                    {command.origin && <span className="cat-origin">原版 {command.origin}</span>}
                  </div>
                  <div className="cat-desc">{command.desc}</div>
                  {command.params.length > 0 && (
                    <div className="cat-params">
                      {command.params.map(([name, description]) => (
                        <span key={name}>
                          <code>{name}</code> {description}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
