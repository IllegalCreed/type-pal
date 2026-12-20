import type { EditorAppCommand } from './app-command-registry.js'

export interface EditorLayoutCommandHandlers {
  toggleOutliner: () => void
  toggleScriptPanel: () => void
  toggleInspector: () => void
  resetLayout: () => void
}

export interface EditorLayoutCommandState {
  outlinerAvailable?: boolean
  outlinerVisible: boolean
  scriptPanelAvailable: boolean
  scriptPanelVisible: boolean
  inspectorAvailable: boolean
  inspectorVisible: boolean
}

type PanelAvailability = Pick<
  EditorLayoutCommandState,
  'outlinerAvailable' | 'scriptPanelAvailable' | 'inspectorAvailable'
>

interface LayoutPanelCommand {
  id: string
  label: string
  icon: EditorAppCommand['icon']
  key: string
  handler: keyof Omit<EditorLayoutCommandHandlers, 'resetLayout'>
  isAvailable(state: PanelAvailability): boolean
  isVisible(state: EditorLayoutCommandState): boolean
  unavailableReason: string
}

const panelCommands: readonly LayoutPanelCommand[] = [
  {
    id: 'view.toggle-outliner',
    label: '对象列表',
    icon: 'panel-left',
    key: 'l',
    handler: 'toggleOutliner',
    isAvailable: (state) => state.outlinerAvailable !== false,
    isVisible: (state) => state.outlinerVisible,
    unavailableReason: '当前页面没有左侧对象列表',
  },
  {
    id: 'view.toggle-script-panel',
    label: '脚本面板',
    icon: 'panel-bottom',
    key: 'b',
    handler: 'toggleScriptPanel',
    isAvailable: (state) => state.scriptPanelAvailable,
    isVisible: (state) => state.scriptPanelVisible,
    unavailableReason: '当前页面没有底部脚本面板',
  },
  {
    id: 'view.toggle-inspector',
    label: 'Inspector',
    icon: 'panel-right',
    key: 'r',
    handler: 'toggleInspector',
    isAvailable: (state) => state.inspectorAvailable,
    isVisible: (state) => state.inspectorVisible,
    unavailableReason: '当前页面没有右侧属性面板',
  },
]

export function editorPanelToolbarCommandIds(state: PanelAvailability): readonly string[] {
  return panelCommands.filter((panel) => panel.isAvailable(state)).map((panel) => panel.id)
}

export function createEditorLayoutCommands(
  handlers: EditorLayoutCommandHandlers,
  state: EditorLayoutCommandState,
): EditorAppCommand[] {
  const commands = panelCommands.map<EditorAppCommand>((panel) => {
    const enabled = panel.isAvailable(state)
    return {
      id: panel.id,
      label: panel.label,
      icon: panel.icon,
      shortcut: `⌘⌥${panel.key.toUpperCase()}`,
      enabled,
      disabledReason: enabled ? undefined : panel.unavailableReason,
      pressed: enabled && panel.isVisible(state),
      scope: 'global',
      defaultPlacement: 'fixed',
      execute: handlers[panel.handler],
    }
  })
  commands.push({
    id: 'view.reset-layout',
    label: '重置布局',
    icon: 'redo',
    enabled: true,
    scope: 'global',
    execute: handlers.resetLayout,
  })
  return commands
}

export function executeEditorLayoutShortcut(
  event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey'>,
  handlers: EditorLayoutCommandHandlers,
  availability: PanelAvailability = {
    outlinerAvailable: true,
    scriptPanelAvailable: true,
    inspectorAvailable: true,
  },
): boolean {
  if (!(event.metaKey || event.ctrlKey) || !event.altKey) return false
  const key = event.key.toLocaleLowerCase()
  const panel = panelCommands.find((candidate) => candidate.key === key)
  if (!panel?.isAvailable(availability)) return false
  handlers[panel.handler]()
  return true
}
