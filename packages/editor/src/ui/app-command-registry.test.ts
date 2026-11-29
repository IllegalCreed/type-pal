import { describe, expect, test, vi } from 'vitest'
import {
  createEditorAppCommandRegistry,
  executeEditorSaveShortcut,
  requireEditorAppCommand,
  toolbarCommandView,
} from './app-command-registry.js'

describe('editor app command registry', () => {
  test('keeps menu, toolbar and shortcut views on one handler identity', () => {
    const execute = vi.fn()
    const registry = createEditorAppCommandRegistry([
      { id: 'file.save', label: '保存', icon: 'save', enabled: true, scope: 'global', execute },
    ])
    const menu = requireEditorAppCommand(registry, 'file.save')
    const toolbar = toolbarCommandView(menu)
    menu.execute()
    toolbar.execute()
    const event = {
      key: 's',
      metaKey: true,
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
      defaultPrevented: false,
      preventDefault: vi.fn(),
    }
    expect(executeEditorSaveShortcut(event, menu)).toBe(true)
    expect(event.preventDefault).toHaveBeenCalledOnce()
    expect(execute).toHaveBeenCalledTimes(3)
    expect(toolbar.execute).toBe(execute)
  })

  test('routes Cmd/Ctrl+S through the same save command and always blocks browser save', () => {
    const execute = vi.fn()
    const preventDefault = vi.fn()
    const command = requireEditorAppCommand(
      createEditorAppCommandRegistry([
        { id: 'file.save', label: '保存', icon: 'save', enabled: true, scope: 'global', execute },
      ]),
      'file.save',
    )

    expect(
      executeEditorSaveShortcut(
        {
          key: 'S',
          metaKey: true,
          ctrlKey: false,
          altKey: false,
          shiftKey: false,
          defaultPrevented: false,
          preventDefault,
        },
        command,
      ),
    ).toBe(true)
    expect(preventDefault).toHaveBeenCalledOnce()
    expect(execute).toHaveBeenCalledOnce()

    expect(
      executeEditorSaveShortcut(
        {
          key: 's',
          metaKey: false,
          ctrlKey: true,
          altKey: false,
          shiftKey: false,
          defaultPrevented: false,
          preventDefault,
        },
        { ...command, busy: true },
      ),
    ).toBe(true)
    expect(execute).toHaveBeenCalledOnce()
    expect(preventDefault).toHaveBeenCalledTimes(2)
    expect(
      executeEditorSaveShortcut(
        {
          key: 'z',
          metaKey: true,
          ctrlKey: false,
          altKey: false,
          shiftKey: false,
          defaultPrevented: false,
          preventDefault,
        },
        command,
      ),
    ).toBe(false)
    expect(preventDefault).toHaveBeenCalledTimes(2)
    expect(
      executeEditorSaveShortcut(
        {
          key: 's',
          metaKey: true,
          ctrlKey: false,
          altKey: false,
          shiftKey: true,
          defaultPrevented: false,
          preventDefault,
        },
        command,
      ),
    ).toBe(false)
  })

  test('projects toggle state without manufacturing another handler', () => {
    const execute = vi.fn()
    const registry = createEditorAppCommandRegistry([
      {
        id: 'view.toggle-outliner',
        label: '对象列表',
        icon: 'panel-left',
        enabled: true,
        pressed: true,
        scope: 'global',
        execute,
      },
    ])
    const command = requireEditorAppCommand(registry, 'view.toggle-outliner')
    const toolbar = toolbarCommandView(command)
    expect(toolbar.pressed).toBe(true)
    expect(toolbar.execute).toBe(execute)
  })

  test('rejects duplicate and missing command ids', () => {
    const command = {
      id: 'edit.undo',
      label: '撤销',
      icon: 'undo' as const,
      enabled: true,
      scope: 'global' as const,
      execute: () => {},
    }
    expect(() => createEditorAppCommandRegistry([{ ...command, id: ' ' }])).toThrow(
      '命令 id 不能为空',
    )
    expect(() => createEditorAppCommandRegistry([command, command])).toThrow('命令 id 重复')
    const registry = createEditorAppCommandRegistry([command])
    expect(() => requireEditorAppCommand(registry, 'edit.redo')).toThrow('命令不存在')
  })
})
