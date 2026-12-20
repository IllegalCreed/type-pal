# ED-SCENE-TOOLBAR-HINT-1 — 场景操作说明可读性

Status: draft
Phase: phase2
Owner: Codex
Coding Owner: 未分派
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

场景工具栏中选择、移动和取消的操作说明在窄屏也能读完。

## 范围

[本批](QUALITY-PAL-SCRIPT-HOSTS-1.md) 正式场景页的 toolbar-hint 及长文本登记。保持工具、交互与快捷键，未批准其它页面改版。

## 前提与证据

[设计系统 DS-A.2](../../phase2/specs/editor-design-system.md) 对操作说明要求完整呈现。App 场景工具栏在选择模式显示「点击选择 · 拖动移位 · Esc 取消选择」。该句没有可供选中的对象详情，旧登记按选择摘要归类。

## 验收

正常宽度和窄屏均能读完，按钮可操作，工具栏与画布不重叠，页面不产生横向滚动。按新样式核对工具登记和测试。

## 状态与交接

pal-width-diagnostics 在 Chrome 159 读取本地 PAL 工程。视口 810×850 时文字宽 188，元素可用 122，样式省略，1024、1280 和 1440 宽时均为 188。页面零诊断。布局取舍待裁定。
