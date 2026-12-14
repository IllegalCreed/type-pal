# CONTENT-SCRIPT-COMPARISON-SHAPE-1 — 作者脚本比较运算符形状

Status: done
Phase: phase2
Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

## 目标

核定工程中的变量比较运算符与试玩时的分支含义，避免通过形状校验却走错分支。

## 范围

第二阶段作者命令中 `var` 条件的 `op` 字段。确认接受域、报错位置和现有合法作者脚本。运行时分支规则、工程格式版本和存档另属各自合同。

## 前提与证据

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。作者和运行态都从 [作者脚本核心](../../../packages/content/src/author-script-core.ts) 进入条件校验。变量比较是由六个字符串组成的联合类型。现行分支把未知字段先转为字符串检查，保留原值，因此 `["=="]` 与 `"=="` 都可读取。Reforge 的 [条件求值](../../../packages/reforge/src/script-conditions.ts) 只按字符串分支执行。

真实作者共享脚本入口 `validateAuthorSharedScripts` 读取最小工程片段。没有写入 `visited` 时，标量的等于 0 判断实际得到 `true`，而数组运算符也被读取，求值为 `false`。正式读取反例和合法对照在隔离目录运行，分别一红一绿，失败原因是未抛预期错误。Node 22.23.2，原件 `census/comparison-shape-red.tap`，SHA-256 `483c655d0db9db28c4b5a3f370cc5b000f4cbd04622f9e3d4495e345a8929518`。夹具和命令在同目录的 `comparison-shape.test.mjs` 和本卡[复验](#验收)。

## 验收

正式回归位于 [作者条件专测](../../../packages/content/src/author-condition-validation.test.ts)，复用现有六种合法字符串的对照。数组反例要求原 `.op` 诊断并核输入不变。首次正式失败和修复后的结果同 [治理窗共享记录](QUALITY-DOC-SOURCE-ADMISSION-1.md#三项既有形状留审复验)。

## 状态与交接

`build allowed` 时由 Codex 写入隔离候选，定向回归验证了既有六字符串合同。E2E 023 随后在 `38c1547c9` 修改同一核心文件，本项当时保持 review。代码与承接专测一并退出当轮集成，使用已验证可恢复的二进制补丁保全，SHA-256 为 `1b6a669fc66d389d074f1bd2c1f58829ab65704a193ec63695f858d5eac24d0e`。当时约定 E2E 合入并释放后再复验作者和实际恢复入口。[治理窗及结构依据](QUALITY-DOC-SOURCE-ADMISSION-1.md#作者校验与存档现场边界)

2026-12-14 本卡随[集中验收](QUALITY-DOC-SOURCE-ADMISSION-1.md#集中验收)收口。文件名对应[窗口复验包](QUALITY-DOC-SOURCE-ADMISSION-1.md#窗口复验包)内的路径。

2026-12-13 已在 #100 合入的 `ea9de1078` 接回补丁。先只恢复反例，非字符串运算符一项失败、其余 16 项通过。保留主线时间线校验，接回作者校验与持久状态分离后 17 项均通过。交接原件见[合入后的复验包](QUALITY-DOC-SOURCE-ADMISSION-1.md#窗口复验包)。
