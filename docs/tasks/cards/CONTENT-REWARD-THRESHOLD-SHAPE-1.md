# CONTENT-REWARD-THRESHOLD-SHAPE-1 — 战后经验阈值输入校验

Status: done
Phase: phase2
Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

## 目标

核定作者角色的经验阈值范围，避免非法值进入战斗结算并污染角色经验。

## 范围

`battler.leveling.expTable` 的输入和使用。核对现行工程素材、可省略的成长表、稀疏表尾、零值以及何时提示输入错误。战后分配、隐藏经验属性和存档类型另按各自合同。

## 前提与证据

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。Reforge 的项目入口 `loadCurrentProjectCore` 通过 `validateActors` 取得角色定义，再由 `settleBattleVictory` 将角色表、当场奖励和在途玩法的结果交给 `grantBattleRewards`。阈值在 [角色类型](../../../packages/content/src/actor.ts) 是数字表。现行角色读取没有核这个字段，奖励层的停止谓词接受了无法比较的值。

用真实 `validateActors → instantiate → grantBattleRewards` 对比。合法阈值 10，起始 1 级经验 0，发放 5 点后仍为 1 级且经验为 5。只把 JSON 中该阈值改成文本 `"invalid"`，读取仍成功，结算把角色升为 2 级、主经验为 `NaN`，报告一条升级。未跑真实页面或写盘存档。观察脚本断言两侧结果，原始 JSON 在 `census/rewards-threshold-observation.json`，SHA-256 `eb1771987e8787edd2479f189ef9e06ae3df645dcd50150676ed146487091a51`。

## 验收

正式 [角色校验专测](../../../packages/content/src/actor-validation.test.ts) 对照实际数组和形似数组的对象，并区分数字和数值文本。旧合法无成长表和短表正例继续通过。现行 PAL 八个角色中六份成长表各 100 项，实读 600 项全是有限数字，每表保留一个原盘零哨兵。

## 状态与交接

`build allowed`，Codex 单一写入角色读取守卫，归输入所有者。保存已有数字语义和可省略性，奖励生产文件的 E2E 来源绑定继续适用。定向回归已完成。[统一红绿记录](QUALITY-DOC-SOURCE-ADMISSION-1.md#三项既有形状留审复验)

2026-12-14 本卡随[集中验收](QUALITY-DOC-SOURCE-ADMISSION-1.md#集中验收)收口。文件名对应[窗口复验包](QUALITY-DOC-SOURCE-ADMISSION-1.md#窗口复验包)内的路径。
