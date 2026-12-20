# REFORGE-SCRIPT-ENTRY-IDENTITY-1 — 脚本调用目标和自动进度的身份

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

脚本由发起处选择入口，合法实体 ID 按完整值处理。自动行为的等待应在存档中按实际定义登记。

## 范围

[前批](QUALITY-PAL-SCRIPT-HOSTS-1.md)起点 84e65b5c5。限 Reforge 的主壳和实访专测、受影响的观察工具和测试接线。沿用 SAVE12、指令和战斗规则。没有改剧情或 E2E 路线。

## 前提与证据

场景索引要求字母或数字开头，实体允许非空字符串。script-target-red 中场景号 __proto__ 被正确拒绝，两项缺导入，均不计作产品证据。修正夹具后 script-target-fixture 在三个文件有四个业务反例。

- 实体 __proto__ 的自动等待在 F5 后从 automatic 丢失。用户已授权按真实字典键修复。这项 build allowed。
- 通过正式加载器的 s:a 和 hostile:guard 两名角色，回车后钱均 50 而非指令指定的 57。startScript 从 ID 前缀推断入场或战败，未读实体交互。普通 PAL 剧情可达性未证。取证时保留给用户裁决，结果见本批执行。
- [开发检查点](../../testing/e2e/contract.md#9-已有机制与待建项)恢复成功后请求去 b 场景，第一个参数却被当成不存在的实体 __e2e:loadScene。仅 DEV 接受这条额外请求。恢复已登记的开发工具合同，正式路线不传这个参数。这项 build allowed。

## 验收

对照读回等待余量、奖励与触发游标。核场景原生进入、接触、敌方战败和开发检查点恢复，继续检查原生观察器的实际捕获，不把调试跳转当作通关。

## 状态与交接

### 前批取证时点

入口采用相同主壳，由 Codex 单独写入。script-target-fixture 31 绿 4 红。保留修前快照。

自动等待改由 Map 收集，再生成带自有属性的记录。wait-key-exact-red 两种字段顺序在自有键断言均失败，修改后 wait-key-fixed 四份 26 项通过。DEV 指定目的地使用与开发工具一致的 runCommands，检查点恢复与切图完成分开观察，切图失败不撤回已恢复的检查点。checkpoint-actual 七份 58 项通过。s:a 与 hostile:guard 两个交互反例仍单独待裁决。

### 本批执行

用户已裁定。交互按所选实体执行，战败及入场由独立入口显式选择。同步仅依赖原触发点的观察器与专测。Codex 复核调用和隔离证据，build allowed。

定向验收及复验入口见[重导批次的剧情交互和进度恢复](QUALITY-PAL-REIMPORT-1.md#剧情交互和进度恢复)。

本次范围已核。统一检查及证据边界见[本批验收](QUALITY-PAL-REIMPORT-1.md#本批验收)。
