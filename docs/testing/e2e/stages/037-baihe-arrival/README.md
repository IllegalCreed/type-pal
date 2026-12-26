# E2E-037 · 隐龙窟外到白河村

Status: verified
Owner: Codex
Last reviewed: 2026-12-26
Template: test-e2e-stage-v1 / 1.0.0

```yaml
id: e2e-037
status: verified
phase: [phase1, phase2]
engines: [game, reforge]
owner: Codex
lastVerified: 2026-12-24
dependsOn: [e2e-contract]
tags: [story, npc, checkpoint, visual]
canonicalReport: report.md
evidence: ../../evidence/e2e-037.json
```

## 入口与前置

读取同端 036 洞外终档。[输入链和操作](report.md#execution-and-assertions)

## 当前结论

两端进入村口后均可自由行动。2026-12-26 作者验收通过。[正式报告](report.md#results)

## 证据与状态

[机器回执](../../evidence/e2e-037.json)登记实跑依据。[步骤台账](../../cross-stage/script-progress.md)区分进村、传送和自动行为。

## 依赖与历史

执行遵循 [E2E 合同](../../contract.md)。[修订历史](report.md#revision-history)保留首次失败和修正范围。
