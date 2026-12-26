# E2E-039-1 — 白河村采药与炼丹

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

作者确认从[韩家分头找药](E2E-038-1-baihe-prescription.md)的双端正式终档接续。拿到六神丹、林月如归队且能自由行动就停，留待下一段给灵儿服药。

## 范围

从 s052 院内逍遥单人出发，取银杏果、借竿钓鲤鱼还竿、在鹿受惊循环路线上放夹取茸放生。回院核月如对白与阿宝交接。保留张家进度，不推进服药。

## 前提与证据

build allowed。两端各读同端 038 正式终档。原工作树内按原盘与现行正文核脚本、预排真实输入。Codex 负责实现和核验，分工复核路线、预览和台账。授权预览负责人写入编辑器起点并复验，Codex 独立核验。

## 验收

核双端路线、道具增减、放夹与鹿的实际轨迹、触发和演出时序、画面与声效、转场、对白、还权、终档读回试走。核编辑器实态预览与逐步骤台账，离线重判验证与独立录制，提交原速带声分屏。

## 状态与交接

已核[前驱、原生输入与两轮实跑](../evidence/E2E-039-1-baihe-ingredients-20261226.md)。逐项复核钓鱼、四次惊鹿、放夹与取茸、月如转向、阿宝交药、定时提示和还权。另核[预览与步骤台账](../../testing/e2e/cross-stage/script-progress.md)。编辑器背包条件与追逐位移的验证范围见回执。

2026-12-26，作者已验收[039 原速带声分屏](../../testing/e2e/stages/039-baihe-ingredients/report.md)。逍遥、月如在韩家院内 s052 [83,29] 朝左还权，持六神丹一颗，灵儿尚未服药。后续从同端正式终档接续，另读试走的一步不计入主线。已验范围见实跑回执，自动行为未走到的分支仍待核。

按[分片验收后清理](../../engineering/guides/agent-workflow.md#分片验收后清理)核本检出。移除 20 份单端录像与例行抽帧，清掉 112 份被替代的重建过程文件、调试文件与重复输出，98 份旧轨迹等原件经压缩和逐件恢复校验后移除散件。合计删除 230 份、3,149,630,853 字节，新增归档及留存清单两份、90,120,041 字节，本轮净减 3,059,510,812 字节。保留双端正式终档、读回与实跑原件、预览、失败记录和 `build/e2e/baihe-039-20261226/039.mp4`，可回核夹响、月如转向和阿宝黑场前后手势。两轮比较均从原始输入复算，与清理前逐字节相同。留存与终档复验通过。未新建工作树。

取茸路径、月如快速追问等旧对照的恢复包为 `build/e2e/baihe-039-20261226/039-retry-traces.tar.zst`，SHA-256 为 `7bb1f2d7826fc2988f0226b9b48cb6e3d6fcc813bf84a3775741bf75ada0d6c2`。在仓库根目录运行 `zstd -dc build/e2e/baihe-039-20261226/039-retry-traces.tar.zst | tar -xf - -C "$RESTORE"`，其中 `RESTORE` 指向已创建的空目录。原路径相对仓库根目录保存在包内。

E2E-Retention: {"fragment":"039","split":"7ad295da649fda8e01f9200e47e4ddedea04881cde67581bccaf85fa2ac3f986","inputs":"055b2054cd68c731ba69729c66078ea45e1ff48b52b60271f1f954aeb11e0919","game":"2c973853578c00e7f88e3e1f01b01895d0115c4cc81c20e8aa36ce39b99ce7bc","reforge":"e7d6e01cc4e7e24a86a6710be7551d59dee4fd11eca8c470e13cf7fec9902c4e","removed":20,"bytes":1058543048,"held":1,"plan":"bec69eb96f7f703d14a2bdbb57724f6e2ac88e4758a97ed7829e27bb2bc8f5d6","checksum":"feacf8cd6062eee0eb2484e9882b8050a9949ff353b386fcb023fd236029a138"}
