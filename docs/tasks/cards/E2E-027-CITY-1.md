# E2E-027-CITY-1 — 苏州城其余支线与客栈阻拦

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

作者验收[两个孩子](E2E-027-MARKET-1.md)后要求先补苏州城剩余支线、修复问题，再继续主线。主线停在 [028 擂台前](E2E-028-1-suzhou-arena.md)，分支存档不传回。

## 范围

沿用 026 各端入城档，先核战前报名、街谈、问卦和客栈访客，再核银钗、寻女、借钱、药铺、当铺与铁铺、民居和客房拾取、追狗。越女剑从 025 分出，实打救人战，苏醒后在进城前拾取。另从 027 单人客房试离店，核未叫醒灵儿时退回，再从 028 回访街市与客栈。支线停止于完成交互且还权，不触发擂台剧情。

## 前提与证据

`build allowed`。上卡已核两个换岗时点。原版指令及两端对应现场是事实来源。首轮离线复核发现两处复谈过早终止和对白槽位风险。本卡准入限于对应内容、必要的机制修正与回归、双端分支操控、录制与比较、受影响的编辑器预览、台账和剧情回写。脚本、实绘、预览分别在隔离候选核对，正式写入由 Codex 集成。

## 验收

按 [E2E 合同](../../testing/e2e/contract.md#逐段工作流程)固定动作与输入，实走、存档并以新会话读回。核脚本意图、交互人、前后状态、走位朝向、对白实绘与清除、遮挡及钱物变化。错误场景和复谈须反控。双轨原件复算并另录原速带声分屏。未走到的路径不得据离线结果标为实测。

## 状态与交接

[原件、预览和分屏](../evidence/E2E-027-CITY-1-20261217.md)按 23 条路线列出结果。69 次交互涉及 41 个主体，每端 2,088 步、120 页。正式与录制两轮分别复核。[章末复核](../evidence/E2E-CH2-1-suzhou-sides-20261223.md)重算了 92 份报告。本卡按实际核查的 23 路收口，整章录像的观感结论只覆盖主线。两个已通过的儿童分支沿用原件。本批保留擂台前的主线终档，未带入支线钱物。

本批修正手动交互的范围与先后、典当栏、剧情对白和复谈、拾取提示、民居追狗、店小二上下楼及街边黄狗触碰恢复。接管演员前保留到达姿态。自动动作只继承有时钟依据的余量。回归覆盖原地停留、主动交互、离开再进、存读以及替代行为不应擅自恢复触碰。脚本原件、实绘和编辑器各自独立核验。未逐人游玩的普通问候与复谈限制见回执。

## 复验入口

`CASE` 取回执中 `branches[].id`。两端分别用相同剧情阶段的本端报告。常规城内路线从 026 开始。`028-guard` 用 027，`028-morning` 用 028，`027-blade` 用下列第一条命令从 025 生成的进城前报告。各自验证后加 `--capture` 另录。两组分别复算再合成。

```sh
node --experimental-strip-types scripts/e2e/suzhou-revival.mjs --engine "$ENGINE" --from "$FROM_025"
node --experimental-strip-types scripts/e2e/side-stories/play.mjs --fragment "$CASE" --engine "$ENGINE" --from "$FROM"
node --experimental-strip-types scripts/e2e/recompare-recording.mjs "$CASE" "$GAME" "$REFORGE" "$VERDICT"
node --experimental-strip-types scripts/e2e/side-stories/split.mjs "$CASE" "$GAME" "$REFORGE" "$GAME_VIDEO_REPORT" "$REFORGE_VIDEO_REPORT" "$MP4" "$RECEIPT"
```
