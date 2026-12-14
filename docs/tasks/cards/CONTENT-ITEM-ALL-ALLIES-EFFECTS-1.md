# CONTENT-ITEM-ALL-ALLIES-EFFECTS-1 — 大世界全队物品效果

Status: done
Phase: phase2
Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

## 目标

大世界的 `allAllies` 物品按现有目标规则逐个处理队员。

## 范围

`resolveWorldItemUse` 的全队临时状态与临时毒抗分支，以及实际 Reforge 世界用物入口。

## 前提与证据

`validateItems` 接受目标为 `allAllies` 的状态和临时毒抗效果。Reforge 的 [`executeWorldItemUse`](../../../packages/reforge/src/item-use-executor.ts) 调用 [`resolveWorldItemUse`](../../../packages/content/src/item.ts)，后者把全部队员列为目标，却把两处写入放在 `effectChanged ||=` 右边。第一人写入成功后，后续调用被短路。其他角色效果先更新再汇总变化。

优先保留既有合同。两个正式反例使用同一个经校验的全队物品夹具和两个合法队员，分别检查状态与临时毒抗。基点实现一共 21 绿、2 红，均失败在第二人的状态字段未写入。原件保存在 `content/world-item-red.{stdout,stderr,json}`。

## 验收

`build allowed`。Coding Owner 为 Codex，范围为上述两个分支及正式反例。治理树 `codex/code-quality-94-102` 与最新主线同点，活跃 E2E 在 `packages/content/src` 无改动。沿用 `allAllies`、单次消耗、状态叠加和目标顺序合同。定向验证两人均生效、扣除一份物品、输入不变，再执行 Reforge 世界用物相邻回归。全仓门随治理窗口收尾。

## 状态与交接

两个效果先分别执行，再汇总变化。Content 五文件 109 项，Reforge 世界用物、菜单会话及结果三文件 24 项，均通过且 stderr 为零字节。原件同红例目录中的 `world-item-green.json`（`48d65d9a7e280fdc144be626c55e6b88f04b665f665ec6211ba8100e645fb2e3`）和 `reforge-item-green.json`（`127ccea2731f626e5f73d9020f040466a8fc554c3dd542bf817779f4cfd871ce`）。

2026-12-14 本卡随[集中验收](QUALITY-DOC-SOURCE-ADMISSION-1.md#集中验收)收口。文件名对应[窗口复验包](QUALITY-DOC-SOURCE-ADMISSION-1.md#窗口复验包)内的路径。
