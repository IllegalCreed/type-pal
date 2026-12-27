---
testingSchema: 2
id: editor-command-form-families
evidence: domains/editor/commands/command-form-families/evidence.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"editor-command-form-families","sourceRefs":[{"path":"packages/editor/src/ui/CommandForm.tsx","lines":"43-120","anchor":"export function CommandForm","role":"caller","sha256":"8225360d4d45a839980052d498fea4071647e010c795e7379df5001c165f0187"},{"path":"packages/editor/src/ui/command-form-contract.ts","lines":"62-73","anchor":"export function createAuthorCommandFormBridge","role":"contract","sha256":"c3286a747a4c56156edd02f3c9c5ade70c6229bad64eefde68004ba13dba448f"},{"path":"packages/editor/src/ui/CommandForm.dialogue-cue.test.tsx","lines":"34-52","anchor":"switching narration to a project actor uses an actual actor ID","role":"oracle","sha256":"2d54232931285d299de8a4dc0bb2d043e4dd78915a2365d19183a55d1b92bb79"},{"path":"packages/editor/src/ui/command-form-contract.test.ts","lines":"5-47","anchor":"describe('author command form bridge'","role":"oracle","sha256":"975800a676b10f2b6885ed0285be47b06e32c1e271b70c665e0743dca9df2223"},{"path":"packages/content/src/character.ts","lines":"169-171","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"3c71fb776c4f926a910406f777d26581dd890de176b9552e213b188f4878b6ea"}],"publicCallers":["ScriptEditor → createAuthorCommandFormBridge → CommandForm family dispatch","CommandForm → dialogue/actor/world/control typed subforms"],"legalInputs":["current typed AuthorCommand/AuthorFormCommand","current editor project guards","family-specific form props and author bridge"],"businessOracle":{"type":"editor-command-form-families","assertions":["kind dialect cannot drift across bridge","family owner emits legal command shape","shared controls remain single implementation"]},"dedupe":{"result":"source-review-no-new-test-credit","against":["docs/testing/archive/legacy/ops/testing-records/architecture-continuation-integration.md","domains/editor/commands/command-form-families/history/report.md"],"notes":"B3 report/evidence are architecture ownership records; design-system and command-form mutant tools remain legacy until their relative imports and public runners are separately moved. No coverage credit is added by this source audit."},"revision":{"currentSha":"2aed1f0dbbbed8ce01cb3511315745ab1ccdf159","contentVersion":22,"minimumSaveVersion":11,"history":[{"revision":"2aed1f0dbbbed8ce01cb3511315745ab1ccdf159","date":"2026-10-04","action":"source-and-publication-audit","notRun":["runtime","E2E","coverage"]},{"action":"content23-acquisition-source-rebinding","base":"0973c2c25795fd2aacf78daedebb8d8f2a5113fc","date":"2026-11-07","evidence":"docs/tasks/evidence/N6B-ITEM-FLOWS-1-source-applicability.md","previousSourceRefs":[{"path":"packages/editor/src/ui/command-form-contract.ts","lines":"98-113","anchor":"export function createAuthorCommandFormBridge","role":"contract","sha256":"2ed252625cd4909141f6c72feb0d68b947a71e8686611eaae3b2692a3fc8d403"},{"path":"packages/content/src/character.ts","lines":"168-170","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"8d3d592d75e78c9559986b5747e7b2395aaac010bf8dde9d6ea5f164bba29a93"}],"scope":"核 content23、四类取物及其真实 caller 的来源适用性；保留原执行版本、候选、状态、断言与附件，不把历史录制改记为本轮通过。本轮运行与编辑器验证独立见 N6B-ITEM-FLOWS-1。"},{"action":"q2-project-victory-version-source-rebinding","base":"31cfe5387c5d555b05b05dc1987e7ed31022f3a3","date":"2026-11-14","evidence":"docs/tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md","previousSourceRefs":[{"path":"packages/content/src/character.ts","lines":"168-170","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"0a67777ed9a2ee576a292cb7281936e4f5183542877fbb170be8c82d19249259"}],"scope":"工程明雷胜利默认值只新增类型引用和可选字段。内容与存档版本声明逐字节一致，已刊主张和执行照原记录。"},{"action":"content-version-source-rebinding","base":"778928d199dc74768d0499d7a42081098bb2390d","date":"2026-11-19","evidence":"docs/tasks/cards/CONTENT-ACTOR-WORLD-INITIAL-SKILLS-1.md","previousSourceRefs":[{"path":"packages/content/src/character.ts","lines":"169-171","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"b3137cdeeb8077ab7d8bf8f352ce1661e8173fbd17e316399e11148dfaf0c432"}],"scope":"仅更新未变的内容与存档版本声明指纹，沿用原执行、输入和结论。"},{"action":"editor-author-command-form-source-rebinding","base":"c3318a671d70e78b91bdabfbad6a8346a26de081","date":"2026-12-02","evidence":"docs/tasks/cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md","previousSourceRefs":[{"path":"packages/editor/src/ui/CommandForm.tsx","lines":"82-93","anchor":"export function CommandForm","role":"caller","sha256":"be02bf5a67b18e9f92901ec25013f4c7e16b36a24aeadc608d0b057bb042c3bb"},{"path":"packages/editor/src/ui/command-form-contract.ts","lines":"99-114","anchor":"export function createAuthorCommandFormBridge","role":"contract","sha256":"e2c6e468eedec7aaeb6d9d15c07c49a971ce54eb2614fb3d0638564fdae82268"},{"path":"packages/editor/src/ui/command-form-family-ownership.test.ts","lines":"11-34","anchor":"describe('command form family ownership'","role":"oracle","sha256":"18047df99f35c1e630cf3849c1c8184d7739ba0fef5a23f866728463c3fcfc54"},{"path":"packages/editor/src/ui/command-form-contract.test.ts","lines":"8-25","anchor":"describe('author command form bridge'","role":"oracle","sha256":"5843e284c33f455c9c7b0309e3e29e3a72dd3586f5c4989816ed9a493df2eda8"}],"scope":"更新作者表单类型名、调用来源和实际回归。原结构专测保留在固定基点，原执行和出版结论不变。"},{"action":"command-form-draft-source-rebinding","base":"84e65b5c5a759000517996f3038cdfce48caaa82","date":"2026-12-20","evidence":"docs/tasks/cards/QUALITY-PAL-SCRIPT-HOSTS-1.md","scope":"核对指令表单的四类分派和提交时的种类与对白身份检查。保留原运行记录和判定。","previousSourceRefs":[{"path":"packages/editor/src/ui/CommandForm.tsx","lines":"50-135","anchor":"export function CommandForm","role":"caller","sha256":"b8b666140bad231e57c9aaf66f3a81485206af53620a8db152e8a0746128e93b"},{"path":"packages/editor/src/ui/command-form-contract.ts","lines":"66-78","anchor":"export function createAuthorCommandFormBridge","role":"contract","sha256":"5cdd39be9ade24a7066da172eef3aa5ff654c95a6626a80c06a05b762e36fc70"}]},{"action":"yangzhou-chapters-source-rebinding","base":"b52616fe5fda91753ede1353c35c39848857e47b","date":"2026-12-27","evidence":"docs/tasks/evidence/E2E-CH5-1-yangzhou-20261227.md","scope":"复核旁白切换至预制人物仍使用项目内人物 ID，保留原验证范围。","previousSourceRefs":[{"path":"packages/editor/src/ui/CommandForm.dialogue-cue.test.tsx","lines":"34-52","anchor":"switching narration to a project actor uses an actual actor ID","role":"oracle","sha256":"f6b6f54620fa76d8254ff046376f08d471223f2ec8b15eceac5804d35cc0fdd6"}]}]},"evidence":"domains/editor/commands/command-form-families/evidence.json"}
-->

# 编辑器命令表单族所有权

Owner: Codex
Status: current（source/publication scope；无新运行验收）
Last reviewed: 2026-12-20
Template: test-domain-report-v1 / 1.1.0

## Domain scope

本报告范围为 phase2/editor。ScriptEditor → author bridge → CommandForm 各 family，不能由 Reforge 游戏通过替代编辑器输入合同。
本次按实际正文与 caller 核类型；catalog已纠正阶段/引擎分类，原候选、版本、日期和执行结论不改。

### 复核范围与结论

Historical candidate was later unified by architecture-continuation integration; original candidate counters and strict numbers remain history. This report records current caller/source boundaries, not a new UI run.

本轮结论为当前源码接线与历史出版记录已核读。没有重跑运行时、旧反控、浏览器或覆盖率；历史证据不可因文档治理升级为当前动态验证。

2026-10-11 E2E 合入核读：sourceRefs 绑定当前 content22 / minimumSave12 源文件；candidateSha、versions、history、runtimeExecution 和历史计数保持原批次含义，不晋升为 SAVE12 运行时或 E2E 通过。

## Claim matrix

下表是待由相应业务执行验证的合同义务，原配对 evidence 的 source-backed 不因本次排版变为 runtime-backed。

| 合同义务 | 原证据范围 | 本次停止线 |
|---|---|---|
| kind dialect 在桥接前后保持 | 原 sourceRefs / 历史报告和配对 evidence | 本次未重新执行 |
| family owner 只输出合法 command shape | 原 sourceRefs / 历史报告和配对 evidence | 本次未重新执行 |
| 共享控件保持单一实现 | 原 sourceRefs / 历史报告和配对 evidence | 本次未重新执行 |

## Inputs and fixtures

合法输入为 typed AuthorCommand/AuthorFormCommand 与作者桥接/家庭表单 props。损坏记录或内部突变反控不冒充产品合法输入；报告不新造fixture或测试数量。

### 真实 caller、输入与业务 oracle

- `packages/editor/src/ui/CommandForm.tsx:43-120`（caller；anchor `export function CommandForm`）
- `packages/editor/src/ui/command-form-contract.ts:62-73`（contract；anchor `export function createAuthorCommandFormBridge`）
- `packages/editor/src/ui/CommandForm.dialogue-cue.test.tsx:34-52`（oracle；anchor `switching narration to a project actor uses an actual actor ID`）
- `packages/editor/src/ui/command-form-contract.test.ts:5-47`（oracle；anchor `describe('author command form bridge'`）

公开调用链：ScriptEditor → createAuthorCommandFormBridge → CommandForm family dispatch；CommandForm → dialogue/actor/world/control typed subforms。合法输入：current typed AuthorCommand/AuthorFormCommand；current editor project guards；family-specific form props and author bridge。

业务判据：kind dialect cannot drift across bridge；family owner emits legal command shape；shared controls remain single implementation。这里是对既有测试合同的核读，不是新增测试或历史运行真实性再认证。

## Results and gaps

不重跑 UI、旧 mutant 或覆盖率；历史B3与design-system测试不同责。
下方原“当前内容22/保存11”描述2026-10-04出版审计revision；现行二阶段源常量为content23/minimumSave12，
不因此更新旧candidate/versions或授予新通过。D1的一阶段合同另有其GameState/原版轴，不从该出版元数据推导存档兼容。
原工具“remain legacy”说明按其审计日期读取，今天的位置/清理状态须查迁移账与实际caller，不能从旧叙述自动继承。

### 排重和处理理由

B3 report/evidence are architecture ownership records; design-system and command-form mutant tools remain legacy until their relative imports and public runners are separately moved. No coverage credit is added by this source audit.

工具逐项核对见 [wave2 tool audit](/docs/testing/archive/migrations/testing-domains-20261004-wave2-tool-audit.json)：mutants 的相对 import、`packages/editor` cwd、临时 Vite loader 和公开 runner 均已确认；工具保留在 legacy，待单独核清临时产物清理后再迁。

保留唯一历史 report/evidence；当前索引与报告 supersede 原平面材料的导航和当前状态口径，原失败、warnings、计数和候选 SHA 均由 [历史报告](history/report.md) 和 [原始机账](history/evidence.json) 保留。


### 证据与 revision

[配对文档核读证据](evidence.json)记录 source hashes。原始材料迁移前 hash 在 [迁移计划](/docs/testing/archive/migrations/testing-domains-20261004-wave2.json)；当前内容22/保存11，历史内容20/保存8不升级。

2026-10-04：基线 2aed1f0dbbbed8ce01cb3511315745ab1ccdf159，迁移+source audit；未重新执行产品，原作者验收与历史 counter 按旧记录保留。

## Quality gate

本次仅运行文档结构、链接、配对 publication consumer、source/after SHA 与全仓静态门；不改产品、旧测试或coverage。
缺当前runtime/UI/E2E/视觉/覆盖证据继续保留为限制，不以静态绿色关闭原历史counter或提升catalog状态。
