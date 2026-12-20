# ED-SCRIPT-INSERT-DEFAULTS-1 — 搭话模板和预制动作插入

Status: draft
Phase: phase2
Owner: Codex
Coding Owner: 未分派
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

按[作者指令](../../phase2/specs/script-system.md)让脚本编辑器提供的搭话和动作模板可被项目接受，且动作来自目标的精灵。

## 范围

[本批](QUALITY-PAL-SCRIPT-HOSTS-1.md)的 ScriptEditor 插入菜单与专测。不改已有指令、游戏播放规则或剧情。

## 前提与证据

dialog-insertion-red 的真实插入结果被 checkAuthorCommands 拒绝，第三条 cue 缺少 identity。独立的「对话」按钮会填写旁白身份。insert-entity-red 用同时登记门和主角的工程，通过加载后在场景中向使用主角精灵的实体插入播放动作。Reforge 的 resolveSpriteActionBinding 报精灵应为 hero，却拿到了 gate 的 open。没有自身动作时按钮仍能插入。未断言已有剧情使用了这些模板。

## 验收

核转向与对白先后、合法身份、目标精灵与动作的组合、无匹配动作时的处理及已有剧本不被修改。项目里有其他播放动作样例时也要核对，不能只看首个样例。

## 状态与交接

已记录正式反例。模板缺省身份与动作选择待裁定。
