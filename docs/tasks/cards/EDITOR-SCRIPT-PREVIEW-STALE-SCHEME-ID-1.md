# EDITOR-SCRIPT-PREVIEW-STALE-SCHEME-ID-1 — 初态引用识别已登记的脚本方案

Status: draft
Phase: phase2
Owner: Codex
Last reviewed: 2026-12-02
Template: task-card-v1 / 1.0.0

## 目标

初态引用列表保留已失效的来源以便修复。普通缺失方案显示“已移除的脚本方案”。名称碰巧是 `constructor` 时，同一正式展示入口取到继承属性，读取该方案的流程时抛异常。

## 范围

核现有初态引用列表、详情标签和资产登记，使用当前作者场景及现行工程格式。

## 前提与证据

使用现行 PAL 作者场景 `s056` 和合法版本 3 初态库，通过正式解析和引用枚举。现有方案正常出标签，普通缺失方案正常回退，缺失的同名方案在 `previewUsageExists` 判定不可进入后仍出现在待修列表。随后 `previewEntryDetails` 在取流程步骤时抛出 TypeError。保留只读见证和原始输出，未改任何作者数据。

## 验收

沿用户已确认的登记规则，读取实际登记的实体行为或场景方案。合法同名方案仍显示其真实标签，已失效方案仍可定位和修复。接续时通过直接初态引用入口补正式失败回归，并覆盖现有方案、普通缺失及实际同名的正控。

## 状态与交接

初态和预览实现维持 [ED-ENTITY-STATE-PLAN-1](ED-ENTITY-STATE-PLAN-1.md) 的 Owner 边界。当前治理只取证，该文件维持留审。 [治理窗口](QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md)
