# CONTENT-WORLD-ITEM-MAX-POOL-1 — 大世界物品降低资源上限

Status: done
Phase: phase2
Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

## 目标

核定作者物品降低最大体力或真气时，当前数值与新上限的关系。

## 范围

[`resolveWorldItemUse`](../../../packages/content/src/item.ts) 的 `permanentStatBoost` 效果及实际用物调用。

## 前提与证据

在治理树取现行 PAL 李逍遥的角色定义，经 `validateActors → buildWorld` 建立满值队员，再以 `validateItems` 读取附有负向 `maxHP`、`maxMP` 效果的自定义物品。真实用物结算返回成功并消耗一件。最大体力从 150 降到 140，最大真气从 100 降到 99，当前值仍是 150 和 100。观察原件为 `content/item-pool-cap-observation.json`。现行 PAL 作者物品是否自然触发该组合尚未核定。

## 验收

用户于 2026-12-05 批准超出的当前值同步降到新上限。`build allowed`，Codex 单一写入。先补体力和真气两个正式失败回归，分别验证超过及低于新上限的角色与单次消耗。保持既有最大值下限和存档格式。[逐文件治理窗口](QUALITY-DOC-SOURCE-ADMISSION-1.md#校验和装备职责重整)

## 状态与交接

正式失败时两项显示旧的 `90/100` 和 `40/50` 上限／当前值。修复后降为 `90/90` 与 `40/40`，低于阈值的另一角色和单份消耗均吻合。Content 当片八文件 229 项、Reforge 加载与用物五文件 52 项、Editor 角色及命令两文件 112 项均通过，stderr 为零字节。`item-pool-red.json` 与 `actor-pool-final.json` 在观察原件目录，SHA-256 分别为 `22ebe55be958ee09fd74875c0aad8a7bea9beca637d99decbbcb1e2d2c2995cf`、`aacd62573b47b669c61500687652d274301b0e1734dfe211525a531a9e709afc`。

2026-12-14 本卡随[集中验收](QUALITY-DOC-SOURCE-ADMISSION-1.md#集中验收)收口。文件名对应[窗口复验包](QUALITY-DOC-SOURCE-ADMISSION-1.md#窗口复验包)内的路径。
