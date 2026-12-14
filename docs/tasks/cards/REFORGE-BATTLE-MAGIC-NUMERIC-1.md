# REFORGE-BATTLE-MAGIC-NUMERIC-1 — 二阶段法术的中间赋值

Status: done
Phase: phase2
Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

## 目标

核清二阶段法术在普通数值范围内的伤害分歧，以及与 SDLPal 对齐时要保持的随机采样和属性域。

## 范围

`packages/content/src/battle-formulas.ts` 的 `calcMagicDamage`，以及 Reforge 真实施法调用的输入和取整。其它战斗公式、存档和极端属性政策各有边界。

## 前提与证据

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`，二阶段公式 blob `cc93fc4a9139c14453608f7d9e7462d0e75dc2ed`。`PAL_CalcMagicDamage` 在 `fight.c:213–219` 先把乘积写回 WORD 再作整数除法。第一阶段已有固定 C 取证和范围裁决，只适用于该阶段。[第一阶段原件与范围](GAME-MAGIC-NUMERIC-ASSIGNMENT-1.md#前提与证据)

复用其中能表示的灵力 240、防御 30、无元素、技能基伤 50 和相同随机倍率 `1.0249999931780622`。直接调用当前二阶段和第一阶段的生产公式分别得到 160 和 161。原生 C 161 来自已有的对应样本，当前仅重放两条 TypeScript 公式。Reforge 的施法、合击和敌方施法通过 `battle-core.ts` 各处传入 `1 + rng() * 0.1`。此处未实跑完整动作或自然剧情。原件在 `census/reforge-magic-numeric-observation.json`，SHA-256 `eeaf22027eba2769b7c96f806c270aac6e60786dfc69fd6ae0b1ee99cec89b33`。

## 验收

先用实际 Reforge 施法入口证明相同输入确实扣出不同的体力，再核定二阶段对齐范围。保持现有随机源、抽样次数、调用时序与其它未获准的数值域。若修复，保留能区分 160 和 161 的失败反例及相邻回归。

## 实际施法复演

治理树调用 `createBattleState` 后经三步 `stepBattle` 进入真正的玩家施法。输入灵力 240，敌方等级 1、基础防御 2，经原有公式得到有效防御 30。随机样本 `0.2499999317806214`，基伤 50，法术无元素。实际敌方体力 `9000 → 8840`，扣真气 5，动作伤害记录为 160，共消耗两次随机采样。现有一阶段和 C 证据均为 161。原件 `content/reforge-spell-entry.json`，SHA-256 `0acb203f099111b898d02af11d2b5b38fdfd99c98bb6704d85c5aa3de7c92b2a`。

## 状态与交接

用户于 2026-12-05 将合理取整规则交 Codex 裁定。`build allowed`，Codex 单一写入。按 SDLPal 在可表示范围内的灵力中间赋值修复，沿用既有抽样和超出该范围的数值语义。敌我以及合击调用保持同一公式。

正式回归先跑 Reforge 玩家施法专测，1 红 21 绿。失败位置为敌人实际剩余生命 8840，原盘判据为 8839。结果改为 8839 后，动作扣血记录和整次行动的两次抽样也吻合。Content 原有公式专测增加了超出 WORD 乘积范围的原结果对照。Reforge 玩家、敌方、投掷及合击四文件合计 52 项通过，stderr 零字节。Reforge typecheck 首轮指出测试直接读取动作联合的可选成员，断言改为在完整施法动作上比较命中记录，复跑零诊断。

原件在 `content/`。正式 `spell-rounding-red.json` 为 `f846ba68d6c6a974275c4d2ce27c7092184e1c2f2e227603ad8ce7830a6e2509`，复跑 `spell-rounding-final.json` 为 `9abd7c8faacc763d7c2206c5e21c1fe8706b82209ccfeefa292c21fd82b5cce4`。定向验收完成。

[测试组织与运行证据](QUALITY-DOC-SOURCE-ADMISSION-1.md#敌方决策与战斗数值专测)

2026-12-14 本卡随[集中验收](QUALITY-DOC-SOURCE-ADMISSION-1.md#集中验收)收口。文件名对应[窗口复验包](QUALITY-DOC-SOURCE-ADMISSION-1.md#窗口复验包)内的路径。
