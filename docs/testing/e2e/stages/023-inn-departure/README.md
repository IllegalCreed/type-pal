# E2E-023 · 客栈夜话与赴苗疆托付

Status: verified
Owner: Codex
Last reviewed: 2026-12-05
Template: test-e2e-stage-v1 / 1.0.0

```yaml
id: e2e-023
status: verified
phase: [phase1, phase2]
engines: [game, reforge]
owner: Codex
lastVerified: 2026-12-05
dependsOn: [e2e-contract]
tags: [story, npc, dialogue, checkpoint, visual]
canonicalReport: report.md
evidence: ../../evidence/e2e-023.json
```

## 入口与前置

两端分别从正式 022 客房终档出发，经大厅询问、夜醒、走廊对话到李大娘次晨托付。[操作与复跑入口](report.md#execution-and-assertions)

## 当前结论

两端各确认 43 页并在 `s002 [89,2]` 朝右还权，包袱各增加一个。读档后能在各自新会话走一步。最终原速带声分屏已获作者验收。[正式报告](report.md#results)

## 证据与状态

[机器回执](../../evidence/e2e-023.json)配对双端正式终档、录制和编辑器原件。逐步骤台账跟踪当次六个预览入口和余下的脚本审查。[逐步骤台账](../../cross-stage/script-progress.md)

## 依赖与历史

共同要求见 [E2E 合同](../../contract.md)。两端各用自己的 022 正式前驱，024 从各自 023 正式终档接续。[修订历史](report.md#revision-history)
