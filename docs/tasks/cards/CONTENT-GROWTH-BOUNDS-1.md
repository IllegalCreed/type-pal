# CONTENT-GROWTH-BOUNDS-1 — 满级经验扣减与单次成长次数

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

避免自定义工程让一次结算或用物无法结束。普通主升级、每次随机成长与停止哨兵仍按现行规则处理。

## 范围

[前批](QUALITY-PAL-SCRIPT-HOSTS-1.md) 的 Content 战斗成长和物品使用。沿用[经验表形状](CONTENT-REWARD-THRESHOLD-SHAPE-1.md)已有证据。当前[内容合同](../../phase2/specs/content-schema.md)只要求经验表条目为有限数。调整作者输入或运行时限额需另行裁定。

## 前提与证据

基点 84e65b5c5。growth-boundary 用 JSON 往返后的输入走 validateActors、instantiate 与 grantBattleRewards 或 applyHiddenExp。99 级门槛为 1、发放 1 点时主经验查表 2 次，隐藏经验全池查表 9 次。门槛改成 1e-20，两条路径仍能载入，在第 65 次读取相同等级时由探针中止。1 或 2 减去这个门槛都精确返回自身，等级也不再推进。另一路将 PAL 物品改成升 1e20 级，validateAuthorItems 放行，buildWorld 后进入 resolveWorldItemUse，随机调用到 6001 次才由探针中止。对照升 1 级正好 6 次。循环计数到 2 的 53 次方时加一不会再增大。未在浏览器内跑死循环。

PAL 现库的 600 条门槛含 6 个零，正数范围 15 至 32000。153 个敌人经验为 0 至 30000 的整数。物品 150 唯一直接升级，一次一级。当前数据未发现这些构造值。

## 验收

正式反例限制最大取样次数，防止错误版本挂住。复核满级主经验余数、按池实际掷点、限额两侧、零和短表、正常物品及超限拒绝时的状态。

## 状态与交接

### 前批取证时点

已留原始探针、输入与退出结果。等待产品裁定。未改经验与物品的生产算法。

### 本批执行

用户已裁定。满级主经验直接算余数。单次物品升级与每项隐藏成长上限 65,535 次，超过则报错。正常成长按原先顺序逐次取随机数。Codex 复核调用和隔离证据，build allowed。

定向验收及复验入口见[重导批次的成长边界](QUALITY-PAL-REIMPORT-1.md#成长边界)。

本次范围已核。统一检查及证据边界见[本批验收](QUALITY-PAL-REIMPORT-1.md#本批验收)。
