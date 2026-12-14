# QUALITY-SCRIPT-CENSUS-OUTPUT-1 — 脚本普查报告输出归属

Status: done
Phase: ops
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

## 目标

核定脚本安装普查的报告输出边界，保护其它目录中的既有文件。

## 范围

正式入口 `node scripts/script-governance/run.mjs` 的固定报告输出。资料读取、普查规则、JSON 字段、作者工程及 E2E 另有所有者。

## 前提与证据

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`，原入口 blob `d7289cedd3dc95789b9262eef1a92e8fb80483e6`。入口先建 `build/script-governance`，再比对目录的真实路径，最后通过普通文件写入 API 写 `install-census.json`。目录的真实路径与表面路径相同，无法证明最终文件是普通文件。

在临时目录复制实际 CLI 与依赖入口，使用一份命令、一个原始场景、空的作者清单和空对象表。报告文件指向同一临时目录中的模拟旧报告。实际执行返回 0 且 stderr 为空，模拟旧报告变成 `reportVersion: 1` 的新报告，链接仍在。临时目录已经清理。初次回执位于窗口归档的 `initial-census/census-output-counterexample.stdout` 和 `initial-census/census-output-counterexample.stderr`。[当前治理窗口](QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本安装边普查)

## 验收

用户于 2026-12-05 批准在首次写入前拒绝报告路径上的链接。准入仅涵盖命令的固定输出、对应专测和验收记录。正式 CLI 验证正常生成和覆盖、链接拒绝及原文件字节保全。全仓门随治理窗口统一执行。

## 正式 CLI 红绿

在自有临时根执行实际命令，语料包含一条可达的原盘脚本安装。先运行 `node --test scripts/script-governance/install-census-command.test.mjs`。旧实现六项中三红。已有报告链接使目标字节变化，悬空报告链接产生外部新文件，`build` 目录链接使外部多出 `script-governance` 子目录。断言分别核真实目标字节或目录成员，以及命令状态。新实现同时核子目录链接，并验证正常写入、覆盖时的现有权限、读取输入失败后的上一版报告和临时目录清理。

实现按 `build`、`build/script-governance`、`install-census.json` 顺序查实际节点，首次 `mkdir` 前拒绝符号链接和异常节点类型。写入完整暂存报告，复核当前落点，再原子替换正式文件。已有普通报告的写许可和权限位继续核验。临时目录由当次调用清理。链接反例覆盖执行前已存在的链接。

Node 22.23.2 的整组脚本工具定向 `node --test scripts/script-governance/*.test.mjs` 共 48 项通过、零跳过、stderr 为空。脚本治理目录九个路径的 Biome 诊断为零。真实原盘 CLI 报告的 639 条安装边与修前保存的报告及摘要逐字节一致，SHA-256 为 `9914545b3e078e2a7ef1d70017ad41beddd941b41285cce84b3e6f91bdf87497`。

原件在 `census/`。正式红例 `output-red.tap` 的 SHA-256 为 `c2afb855e13eccc8693fd371ca3de661257e5bf670cf128a574e1a4f4a6e99ce`，最终 `script-governance-candidate.tap` 为 `3ad8bfb7648f6485bc753b8585772e904068c0be33d17596ac969d6a27a49033`。原盘 JSON 比对后退役 896,044 字节的重复候选副本，`reused-census-artifact.json` 记录复用的原报告位置及本次执行身份，保留本次 stdout、stderr 和失败原件。

## 逐文件验收

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `scripts/script-governance/run.mjs` | A 全文覆盖命令、真实清单读取、报告输出和失败传播。原输入的 manifest 身份及只读输入路径沿原合同，修复边界验证三个报告组件和临时文件的清理。B 注释解释路径前置检查及为何延后覆盖。C 命令持有读写生命周期，普查逻辑归 `install-census.mjs`。D 目录和叶节点共享一套实际节点检查，保留不同的类型判据。E 正式 CLI 红绿验证现有和悬空链接、父目录、正常覆盖以及已有字节。F 路径、真实报告和临时文件命名对应职责，历史命令沿原入口。G 固定输出名称的重复字符串已归一，原报警由前置逐组件检查承接。H 真实命令可在临时树和本地原盘直接复验，输出归属候选通过。 |
| `scripts/script-governance/install-census-command.test.mjs` | A 接通实际 CLI、真实文件和原盘格式的最小合法输入。B 题名区分提前拒绝和目标保全。C 临时树与相邻模拟树由单用例持有并清理。D 同一夹具供普通、悬空和两个目录级别的写入验证。E 实际落盘内容与预期安装边、独立目标字节和目录成员分别比较。F 文件依命令职责命名。G 两条原 CLI/清单用例从 `install-census.test.mjs` 原名迁入，无重复。H 跑 Node 子进程并检查 exit、stderr 和真正的落盘文件。 |
| `scripts/script-governance/install-census.test.mjs` | A 沿用前切片对真实普查和原盘分母的校验。B 现行测试标题只承诺图、绑定与证据。C CLI 生命周期归同名命令专测。D 共用合法输入的规则用例保留。E 两条原测试的断言在承接文件保持原样。F 按普查规则组织。G 清理仅由移走用例使用的两个导入。H 纯普查和原盘清单可单独复跑。本窗不复计。 |

## 状态与交接

2026-12-05，撤回原先覆盖不足的输出归属结论。经用户批准，修复和正式 CLI 定向复验完成，当时进入集中门前的候选验收。已保留失败与恢复原件，临时运行目录均已清理。本窗口只计原留审一项，两个旧 E2E 相关留审沿各自卡处理。

2026-12-14 本卡随[集中验收](QUALITY-DOC-SOURCE-ADMISSION-1.md#集中验收)收口。文件名对应[窗口复验包](QUALITY-DOC-SOURCE-ADMISSION-1.md#窗口复验包)内的路径。
