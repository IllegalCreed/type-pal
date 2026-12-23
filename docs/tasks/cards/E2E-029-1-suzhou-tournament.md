# E2E-029-1 — 比武招亲与林家堡东厢房

Status: review
Phase: cross-phase
Owner: Codex
Coding Owner: Codex
Reviewer: Codex
Visual Verification Owner: Codex（双端复核）/ User（观感验收）
Visual Verification Timing: mixed
Last reviewed: 2026-12-22
Template: task-card-v1 / 1.0.0

## 目标

从 [028 擂台前](E2E-028-1-suzhou-arena.md)的本端正式终档左走一步，逍遥向刘晋元打招呼。走获胜路线，核擂台演出、林家大厅和东厢房，到逍遥说完房间漂亮、恢复自由行动。此停止点按下一次还权选定。

## 范围

只核主线胜利、首次到房与另开会话读回。失败分支、离开东厢房及其后剧情另计。苏州支线的存档不进主线。沿用[逐段工作流程](../../testing/e2e/contract.md#逐段工作流程)。

## 前提与证据

`build allowed`。原盘场景 32 的 550 号事件从 L_7703 起，L_8023 进入第 24 队战斗。胜利接场景 34 的 L_8212 和场景 38 的 L_8459。Game 以事件系统实际指令、提交和实绘为准，Reforge 核作者场景 s032 的 e550 与 s034、s038 的入场编排。回场首画不等于还权。若中间已有可行动窗口，按实际输入与控制证据重定边界。

Codex 集成 029 执行器、比较器、原件、必要的脚本与预览配置。原盘与脚本、演员实绘、编辑器初态按职责隔离复核。先核双方同局面实跑，区分存档、采集与实际演出，再确定修复范围。

前驱复算连续两次在 026 的仙术 327 拦截漏画。按原盘单次提交和实测时钟差扩入战斗呈现调度，普通和脚本行动共用，保留零时长事件和正常余量。复用 024 的正式同页终档，重建受影响的苏州前驱，逐段复算后续接。原版基线、伤害和存档摘要不改。

## 验收

核输入、全程出画演员与队伍、镜头、动作顺序、对白内容与布局、清屏、音画、战斗进出、首次亮屏和终档读回。正式验证与独立录制分别离线复算，反控后检查原速带声分屏。按实核范围回写脚本、预览与剧情进度。

## 状态与交接

[双端原件与分屏回执](../evidence/E2E-029-1-suzhou-tournament-20261221.md)记录双端实走、独立录制、编辑器保存重开和反控。程序复核通过。作者于 2026-12-22 验收通过，候选待集成。

- 从 s032 [87,11] 朝左触发。实打八回合，六次御剑术、两次金创药，胜利后升到六级。逐端复算继承属性与升级增量。
- 复核 92 页场景对白、6 页战中对白、两次转场及还权时序。初态预览覆盖四个新入口和本次实际续行的上下文。
- 主线停在 s038 [115,19] 朝上，逍遥独自行动。末句还权后原地等侍女退场。仅另开读回会话向左试走一格。后续从本段正式终档继续。

## 复验入口

`FROM` 取本端 028 的正式报告。独立录制在同一命令追加 `--capture`。验证和录制各以同类双端原件复算，裁定输出用新路径。分屏依次读取双端验证、双端录制，组内均先 Game 后 Reforge。

```sh
node --experimental-strip-types scripts/e2e/suzhou-tournament.mjs --engine "$ENGINE" --from "$FROM"
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 029 "$GAME" "$REFORGE" "$VERDICT"
node --experimental-strip-types scripts/e2e/suzhou-tournament-split.mjs "$G" "$R" "$GC" "$RC" "$OUT" "$RECEIPT"
```
