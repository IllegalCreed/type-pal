# CONTENT-SKILL-PLACEMENT-SHAPE-1 — 法术落点模式的输入形状

Status: done
Phase: phase2
Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

## 目标

让作者法术的落点值通过形状校验后，仍按同一落点模式进入预览和战斗。

## 范围

技能动画的 `placement`。基础动画、玩家或敌方动画覆写以及魔法投掷共用校验。合法落点、现有默认值、资源格式和动画时长限额按现行合同核对。

## 前提与证据

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。 `SkillAnimation.placement` 是字符串联合。 `validateSkillAnimation` 把值转成字符串判断，放行后保留原值。 `playsDefensiveFire` 用原值与 `'normal'` 严格比较。

通过实际 `validateSkills → resolveSkillExecution → playsDefensiveFire` 重放同一条单体回复技能。标量 `"normal"` 得 `true`，数组 `["normal"]` 也通过校验，但渲染分类得 `false`。这里只执行真实形状和分类入口。原始 JSON 为 `census/skill-placement-observation.json`，SHA-256 `4a40b64766d0ca8462a1ef3148c3be3b70f61fd013c4cea5e9d0ee8ac4af099d`。

## 验收

正式 [技能校验专测](../../../packages/content/src/skill-validation.test.ts) 先复现数组漏检，再要求原 `placement` 诊断。四种合法文字及缺省沿原有播放规则，覆写和投掷共用同一输入守卫。以现行 PAL 的 103 项技能核合法数据接受域。

## 状态与交接

`build allowed`，Codex 单一写入技能动画形状。既有字符串合同恢复后，定向回归已完成。[统一红绿记录](QUALITY-DOC-SOURCE-ADMISSION-1.md#三项既有形状留审复验)

2026-12-14 本卡随[集中验收](QUALITY-DOC-SOURCE-ADMISSION-1.md#集中验收)收口。文件名对应[窗口复验包](QUALITY-DOC-SOURCE-ADMISSION-1.md#窗口复验包)内的路径。
