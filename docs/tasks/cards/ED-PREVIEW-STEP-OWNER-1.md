# ED-PREVIEW-STEP-OWNER-1 — 不同实体的预览步骤隔离

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

在脚本工作区切换角色时，选中的预览步骤只属于原来的角色、通道和方案。

## 范围

[前批](QUALITY-PAL-SCRIPT-HOSTS-1.md) 编辑器的场景脚本预览选择与初态编排返回。预览侧车、游戏运行时及作者内容不改。

## 前提与证据

[预览初态规范](../../phase2/specs/editor-architecture.md#脚本步骤与预览初态) 规定完整绑定地址。当前工作区用冒号连接字段。实体 e1 的方案 night:trigger:talk 和实体 e1:trigger:night 的方案 talk 在交互通道得到相同的字串。两份标识均通过作者场景校验。

## 验收

切换后预览和脚本面板都回到新方案的起始步骤。同一来源内保留所选步骤，步骤删除后回退。初态编排返回与实际起播仍能定位原对象。

## 状态与交接

### 前批取证时点

workspace-life-red 的 punctuation 用例切换实体后焦点已变，选中游标实际为 second，期望 start。未核实常规项目使用这种命名。显示变化待裁定。同轮另一个失败属于组件卸载回调，由父卡独立处理。

### 本批执行

用户已裁定。按完整地址区分预览步骤。Codex 复核调用和隔离证据，build allowed。

定向验收及复验入口见[重导批次的指令与预览](QUALITY-PAL-REIMPORT-1.md#指令与预览)。

本次范围已核。统一检查及证据边界见[本批验收](QUALITY-PAL-REIMPORT-1.md#本批验收)。
