# E2E-030-1 — 林家堡探病、合八字与西厢房报妖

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

从[029 东厢房](E2E-029-1-suzhou-tournament.md)交接，逍遥去西厢房探望灵儿、到花园见月如，经丫鬟传话到前厅合八字。冬梅报妖，林天南叫林忠召集家丁，前厅恢复行动后停止。

## 范围

作者已确认起止。只走上述主线。西厢房搜寻、月如入队及蛇妖事件后续留给下一段。纯传送核触发和首绘，无单独预设。按[逐段工作流程](../../testing/e2e/contract.md#逐段工作流程)执行。

## 前提与证据

`build allowed`。两端各读 029 正式验证终档 s038 [115,19] 朝上。原盘 L_8489、L_8543、L_8648、L_8656 分别核灵儿、月如、传话和林天南。L_8758 为原盘终点，已核实际还权与独立读回。不得把 L_8759 后的再次交谈当前厅主线。

Codex 负责路线、双端执行与比较、复验、文档和集成。脚本合理性与对照、演员实绘、编辑器预览按职责各交隔离候选。先核同局面原始记录再改。已验收的 029 原件按身份保留。

## 验收

核实际按键和交互、各次转场的首个画面、全体演员、镜头、层次、对白布局与清屏、音效和音乐、还权时序及存档。每次有效调用核初态与剧情脚本合理性。验证与独立录制分别离线复算，实测反例后复核原速带声分屏。

## 状态与交接

[双端原件与分屏回执](../evidence/E2E-030-1-suzhou-alarm-20261222.md)记录双端实走、独立录制、编辑器保存重开和反控。程序复核通过。作者于 2026-12-22 验收通过，后续从正式终档接入 [031](E2E-031-1-suzhou-serpent.md)。

- 双端实走 282 步，核四个转场、同厅淡出及 42 页对白。原盘两次主动交谈、两次走近触发。反例包含漏画、错坐标、错误说话人、黑底及终档剧情状态错误。
- 主线停在 s034 [114,44] 朝下，逍遥独自行动。还权后原地等林忠离开画面，冬梅站在 [113,45] 朝右。仅另开读回会话左行至 [113,44]，后续从正式终档接续。
- 本段的正式录像早于[终档复用](E2E-CHECKPOINT-REUSE-1.md)改造。因旧内容摘要不同，录像使用原生重建前驱。后续单端复验保留原录制及裁定。

## 复验入口

`FROM` 取本端 029 的正式报告。以下命令用于当前候选。同一录制的源码身份见回执，不能将历史原件标成用新代码生成。独立录制在同一命令追加 `--capture`。验证和录制各以同类双端原件复算，裁定输出用新路径。分屏依次读取双端验证、双端录制，组内均先 Game 后 Reforge。

```sh
node --experimental-strip-types scripts/e2e/suzhou-alarm.mjs --engine "$ENGINE" --from "$FROM"
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 030 "$GAME" "$REFORGE" "$VERDICT"
node --experimental-strip-types scripts/e2e/suzhou-alarm-split.mjs "$G" "$R" "$GC" "$RC" "$OUT" "$RECEIPT"
```
