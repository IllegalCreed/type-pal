# CONTENT-ITEM-SKILL-INPUTS-1 — 物品与技能表的作者输入边界

Status: draft
Phase: phase2
Owner: Codex
Coding Owner: 未分派
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

打开和保存项目时识别会破坏当前商店、装备、施法与升级流程的错误数据，按字段位置报告原因。保留有符号加成、合法零值、允许为空的效果链与现有剧情。

## 范围

[本批](QUALITY-PAL-SCRIPT-HOSTS-1.md) 的 Content 物品与技能形状校验、编辑器保存入口及直接专测。项目内容和存档无写入。超长成长次数另见[成长上限](CONTENT-GROWTH-BOUNDS-1.md)。

## 前提与证据

基点 84e65b5c5。对 PAL 文件的只读副本每次变更一个位置，再用 loadCurrentProjectFrom 和实际消费函数读回。table-shape-before 未适配浏览器的 NotFoundError，在读保存状态时停止，无业务结论。table-shape-loaded 的未变对照买物品 61 后余款为 350。改成非数字买价会得到 NaN，负买价让 500 变 510，文本卖价把余额拼成字符串。缺少说明时 ItemTab 所用的 join 调用抛错。武器 163 的加成传入文本，effectiveStat 输出 38错值，未知槽位 other 也能写进角色装备。

气疗术的耗蓝传文本或漏填治疗量，castOutdoorSkill 返回成功而真气或体力为 NaN。给李逍遥的升级技能列表传对象，grantBattleRewards 无法迭代。重复物品或技能编号使作者列表仍有两条而索引只取最后一条。上述输入均经过正式加载器。普通 PAL 原件未见这些错误。

## 验收

核对 [物品](../../../packages/content/src/item.ts)、[装备消费](../../../packages/content/src/equipment-effects.ts)、[技能](../../../packages/content/src/skill.ts) 和[保存校验](../../../packages/editor/src/core/project-save-validation.ts)。按批准的约束补单点失败回归，核对分支、合法既有输入、诊断位置及失败前后输入一致。项目读取及保存准备使用相同约束。

## 状态与交接

已将初次探针失配与修正后实测都保留。当前只取证，输入域变化待裁定。
