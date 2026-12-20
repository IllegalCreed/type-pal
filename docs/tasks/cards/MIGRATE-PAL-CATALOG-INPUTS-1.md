# MIGRATE-PAL-CATALOG-INPUTS-1 — 立绘来源和氛围发布边界

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

在发布前核对立绘实际编号和氛围色值。保持正常工程、存档及提取文件格式。

## 范围

[静态资源](../../../packages/migrate/src/pal-assets.ts)与[发布入口](../../../packages/migrate/src/pal-current-publication.ts)，同合同的[项目加载](../../../packages/reforge/src/project-loader.ts)和相关专测。未授权重写仓内提取物、基线或作者工程。

## 前提与证据

基点 84e65b5c5。提取器 writePortraitAssets 从 0 到 count 前一项，RGM 原始 92 槽，其中 88 张实际图。portrait 探针在临时副本中把 91 改名为 92。正式静态图加载仍返回 88 张，漏掉 91 且增加 92。源循环还会逐号探测到输入上界。未声称在团队工程遇到此情况，未运行后续写入。

ambience 探针以实际三方计划及合法 PAL 工程的内存副本比较两个入口。夜晚首通道原值 117 和小数 0.5 均获两边接受。改为 256 后，发布校验没有报错，实际打开入口明确拒绝该通道。此探针只采集差异，未使用发布命令或改动原工程。

## 验收

用两个生产入口补失败回归，同一色值规则拒绝错误而不误拒有限小数。立绘验证真实提取编号、坏编号及稀疏集合，避免按不可信上界循环。核读正式源、目标摘要及重导计划，保留立绘、脸图、物品图和战场背景的有效断言。

## 状态与交接

用户批准两项在写入前拦截。Codex 核对提取器、读取器与隔离反例后准入，build allowed。原工程和提取物未改。

复查角色源登记。相邻 publication-links-green 跑过退役和快照路径，另有一条生成侧重号用例先被新的通用角色校验拦下。提取器 [player-roles](../../../packages/pal-extract/src/resources/parsers/player-roles.ts) 逐个固定下标产生 id，[伤亡脚本](../../../packages/migrate/src/pal-casualty-scripts.ts) 仍以该下标配对。先验证角色源缺项或顺序异常时是否会把作者项目可打开的结果写到错误对象。

roles-order-before 取未改动提取数据，每轮只对内存中的原始六人表作一处修改。对照中李逍遥为友亡，赵灵儿为濒死。交换前两人后供给和内存发布构建均成功，伤亡脚本的角色却互换了。没有写盘，未声称当前剧情曾受损。缺少末人时供应层放行，但后续精灵别名检查已报错。多出相同编号的第七行在新的通用检查先报重复。按原盘固定角色下标和既定的发布前拒绝错表规则，build allowed 在伤亡脚本组装前检查来源，保持作者角色可另外登记和排序。

基线物品还带有旧的傀儡用途，须在完整校验前按原规则补上战斗限定。item-overlays-malformed 在通过作者校验的基线中仅把炼蛊皿的效果改成 null，19 项通过，指定断言因输出原生 some 异常而失败。沿用已定的逐字段校验与坏输入报错规则，build allowed 在旧用途归一后按作者表类型交给消息同步；有效用途、编号、消息与原盘配置保持不变。引用扫描同时核清当前场景与既有编辑工作副本的形状，避免类型强转掩盖入口差异。

定向验收及复验入口见[重导批次的资源读取和发布](QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。

本次范围已核。统一检查及证据边界见[本批验收](QUALITY-PAL-REIMPORT-1.md#本批验收)。
