# E2E-037-1 — 隐龙窟外到白河村

Status: done
Phase: cross-phase
Owner: Codex
Coding Owner: Codex
Reviewer: Codex
Visual Verification Owner: Codex（双端复核）/ User（观感验收）
Visual Verification Timing: mixed
Last reviewed: 2026-12-26
Template: task-card-v1 / 1.0.0

## 目标

从[第二章连续验收](E2E-CH2-1-suzhou-closeout.md)的洞外还权现场接续。Game 读取原 036 终档，Reforge 因老农循环改变从同轮 035 重建并复核 036。作者要求恢复分片实跑并观察迁盘后速度。本段止于白河村村口恢复行动，未触发村内问话。

## 范围

逍遥与月如从 s048 洞外出发，沿山道进白河村。保留张家进度，村内寻人和支线另段处理。

## 前提与证据

build allowed。Codex 按[分片合同](../../testing/e2e/contract.md#逐段工作流程)核两端原生终档、原盘触发、路线和作者工程，在原工作树完成本段采集、复核与必要修复。测量另读、录制、比较耗时。

## 验收

核实际按键、步行落点、所有入镜演员、切场和初次显露、昼夜、音乐、清屏与还权。双端保存后各开新会话读回试走。核脚本和预览，复算原速带声分屏，作者另验观感。

## 状态与交接

2026-12-26 作者通过原速带声分屏。双端正式验证与独立录制均通过。逍遥与月如在白河村入口木桥 `s049 [120,84]` 朝上，下一段分别使用同端正式终档。另读试走的一步不进入主线。详见[正式报告](../../testing/e2e/stages/037-baihe-arrival/report.md)和[验收前原生回执](../evidence/E2E-037-1-baihe-arrival-20261224.md)。

验收后仅清理本检出的 037 本地过程文件。工具删除成功录制的 10 份单端视频及例行抽帧，另清除 3 次早期成功试跑的中间文件和两份临时文档副本，共删 39 件、154,126,750 字节。新增 1 份留存清单 `aligned.json.retention.json`，8,955 字节。过程文件净减 154,117,795 字节。保留两次录制超时现场、首次失败、旧农夫节拍对照与各轮执行报告。保留 `build/e2e/baihe-037-20261224/037-aligned.mp4` 供首亮和声画同步复核。复验留存清单和终档摘要，两组比较用原始输入离线复算均与原结果一致。

E2E-Retention: {"fragment":"037","split":"e5be58f0572964bd779d55f6ba68503184b805c4f3a8c9fb2738178e31090cc7","inputs":"7e2eedf7221b218d00377cea50af83367549662271e1aa01a1c2778c54a03069","game":"1815b46fc0e61abf28f1ed3a757ed1e110e27a4ced757f09e9e3ce1fd1bd1bb1","reforge":"2a62963723795927f637daa468da20a75e6f7bdf27e3d41651db1b7f6288f315","removed":10,"bytes":115818080,"held":2,"plan":"8a5c9cd2056db8859fe9b6bb1acda8f0648e9690b292f4f484f649d555a2164c","checksum":"6af72998c46315408a36d2fbcaf1c2b134efc94a06bd2444ab8694d6e4723329"}
