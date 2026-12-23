# E2E-028-1 — 叫醒灵儿与林家堡擂台前停步

Status: done
Phase: cross-phase
Owner: Codex
Coding Owner: Codex
Reviewer: Codex
Visual Verification Owner: Codex（双端复核）/ User（观感验收）
Visual Verification Timing: mixed
Last reviewed: 2026-12-23
Template: task-card-v1 / 1.0.0

## 目标

从[刘晋元告辞后的客房](E2E-027-1-suzhou-jinyuan.md)叫醒灵儿，结伴离店，走到林家堡比武招亲的擂台前。停在仍能行动、下一步会进入剧情的格子。

## 范围

核叫醒时的对白、动作、入队与解除出门限制，穿过客栈、苏州街道和林家堡，核三次转场、画内人物和擂台自动演出。刘晋元的擂台对白及后续比武不属于本段。

## 前提与证据

`build allowed`。用户已验收 027 并确认 028 终点。两端各读本端 027 正式终档，`s026 [49,9]` 朝下。脚本入口、路线及连续步序按原盘和实际录制核实。主工作树限 Codex 单一写入，演员比较、预览和脚本复核分别在隔离候选中交付。

## 验收

同输入核对双端原始日志、脚点和镜头、对白状态与清屏、全体出画对象、编排及预览初态。主线保存时刘晋元触发条件仍有效。另开会话读回后实走检验边界，不覆盖交接终档。复算正式验证与独立录制，解码检查原速带声分屏。

## 状态与交接

[双端原件与分屏回执](../evidence/E2E-028-1-suzhou-arena-20261217.md)记录正式验证、独立录制、编辑器保存重开及反控。程序复核通过。作者验收的[第二章连续实跑](E2E-CH2-1-suzhou-closeout.md)覆盖叫醒灵儿、去林家堡与擂台前停步。

- 承接已验收的 027。客房、楼梯、街市和擂台内容更新后 Reforge 拒绝旧档。按[前驱重建合同](../../testing/e2e/contract.md#跨章接续与前驱重建2026-12-14)单端重建到客房。Game 沿用原终档。
- 实走 157 步，无临时补键。核叫醒灵儿 4 页、出门遇算命仙 15 页、三次转场、店小二续行、灵儿归队、两次半步和擂台动作。另核 23 个预览入口，3 处纯转场不设独立初态。具体处理见[脚本进度](../../testing/e2e/cross-stage/script-progress.md)。
- 交接用正式验证终档。逍遥和灵儿在 `s032 [87,11]` 面朝左，队伍还权，刘晋元尚未转身。独立读回向左一步才触发招呼。两端读回灵儿的初始跟随距离不同，接续时按实态核对。

## 复验入口

`FROM` 为同引擎 027 正式报告。两端分别验证，再以 `--capture` 独立录制。每组原件各用新的输出路径。分屏按 Game 验证、Reforge 验证、Game 录制、Reforge 录制顺序传入四份报告。

```sh
node --experimental-strip-types scripts/e2e/suzhou-arena.mjs --engine "$ENGINE" --from "$FROM"
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 028 "$GAME" "$REFORGE" "$VERDICT"
node --experimental-strip-types scripts/e2e/suzhou-arena-split.mjs "$G" "$R" "$GC" "$RC" "$OUT" "$RECEIPT"
```
