# 韩家求医与分头找药 · 038 双端实跑回执

Status: recorded
Owner: Codex
Last reviewed: 2026-12-26
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[038 任务卡](../cards/E2E-038-1-baihe-prescription.md)接续[037](../cards/E2E-037-1-baihe-arrival.md)。两轮各有独立的 Game 与 Reforge 原生报告，技术复核通过，作者尚未验收。末尾记录基点、工作树产物、报告和散列，原始输入、执行依赖与提交帧见各端报告。

## 来源与输入

Game 直接使用已验收的同端 037。Reforge 旧档已访问 s048，该场景脚本可写 s052/e887 的状态。这项依赖阻止了直接复用。取同次第二章连续链的 035，按原输入重建 036 和 037，复核前驱、内容依赖、原生终档和另读还权。s053 的道具私有脚本按固定 ID 寻址，目标灵儿的编辑名称不影响执行。仅在场景未访问、没有保存状态、面向守卫成立且实体带触发方案时容许该名称变化。反控覆盖访问过的场景、页与指令变化。未改存档格式。

按 [路线](../../../scripts/e2e/baihe-prescription-route.mjs)从 s049 [120,84] 出发。19 次方向按住依次走 154、55、33、33、6 步。原盘前台次序为 L9704、L9768、L10081、L9772、L10245、L10659。床边触碰韩医仙，出屋另按一次确认找阿宝，随后私谈自动接续。正文 12、6、7 页全部绘完才翻页。另读试走不计进正片。

## 断言与业务 oracle

以原盘事件、字库、场景资产和双端逐帧实绘交叉核对。逐步复核队伍位置、世界时钟与步态，核床边停顿、朝向和灵儿起身，逐页查说话人、头像、上下位置、字色、六种药材的名称、光标、清除和对白随画面渐隐。五处转场核旧画、首亮镜头、位置、遮挡和黑场边界。按当次行走轨迹与镜头裁剪推导韩梦慈是否应入镜。对阿宝单独核原地动作和不移位。

编辑器实开韩医仙、阿宝、屋内自动私谈三处，核 44 项本场、8 项跨场设置和保存重开。私谈从准备阶段前的隐藏队伍状态开始。三个纯传送入口核真实通行。独立复核记录覆盖两轮原件、预览及受影响的既有指纹。

## 差异与修复

- 床前改按触碰转向，还原两次短停和转回前停顿。阿宝保留原地煎药，分工后完整渐隐再切入卧房。
- 私谈在首次显露前设镜头 [1280,464]、灵儿帧 1 与韩医仙朝右。退场后回院首亮恢复单人和方向，再启动韩医仙巡走。
- 六组同源自动脚本把退出动作复制进重试分支。五个场景 39 个实体改为只重试原动作，退出后只走一次。静态逐条核源循环，实际入镜范围另见两轮原件。
- 初验阻止受 s048 写入依赖保护的 s052 和被道具寻址的 s053 复用。录制暴露了将随机入镜数写死、原地多等一拍导致步态计数不稳，以及末次首亮与还权同帧时见证排序错误。分别核地址、实际可见区、每步时钟和事件先后，再用未改动的录制原件复算并出片。

## 结果

| 轮次 | Game 提交帧 | Reforge 提交帧 | 每端实测 |
|---|---:|---:|---|
| 验证 | 901 | 3031 | 281 步、25 页、5 次转场 |
| 独立录制 | 1504 | 7028 | 281 步、25 页、5 次转场 |

双端各自另读，逍遥独自在 s052 [84,28] 朝右还权，向右可到 [85,28]。钱 4118 文、物品和张家进度保持，借竿及后续交药入口就绪。编辑器 688 帧、8984 次精灵绘制，11 个预览反控、12 个背景反控及 12 个单帧实绘反控均检出。分屏 1280×400、约 118.59 秒，原速，左声道 Game、右声道 Reforge，按分屏工具以 8 kHz 解码，峰值分别为 8172、10579。

## 限制与复核

韩梦慈随机巡走，录制时初进屋只在右屏边缘出现，私谈只在左屏边缘出现。实际提交次数与当次可见区逐帧相符。Game 等待翻页时暂停背景，Reforge 的阿宝仍原地煎药。未宣称两端背景随机数、每个停步时刻或像素相同。九组其他重试候选和白河村镜头外的 e831 追逐步幅留待核查，均未计入通过范围。未采药、未推进支线。

从下列 runs 各取 game.report、reforge.report，在仓库根用 node --experimental-strip-types scripts/e2e/recompare-recording.mjs 038 依次传入两份报告与新结果路径。两轮都通过后才可按[分屏入口](../../../scripts/e2e/baihe-prescription-split.mjs)合成。原件暂存至作者裁定，验收后依流程核留存和可恢复性。

```json
{"base":"9b29f6780ed4c01c467531e63c968fe589751694","runs":{"verify":{"result":{"path":"build/e2e/baihe-038-20261226/final-verify.json","sha256":"bcfc61576fe05cc990bb029703cd88f06ae59742ccc15b42aace37bf85193b6a"},"game":{"report":{"path":"build/e2e/game-038-baihe-prescription-2026-12-26T00-15-49-819Z/report.json","sha256":"a2f57ca47c0995532ba95233edef56e6d61a57550fdbd57d8e0e45e7d69996ea"},"predecessor":{"path":"build/e2e/game-037-baihe-arrival-2026-12-24T03-48-14-095Z/report.json","sha256":"17224c0e548f1b9b952f4ba6d993a8c91a02ed30841e7bf27a40ef8bc8913c91"},"end":"2029b6a979cec07837ed41beba5529cf6228e7de013c65c56a24fac6ea098b1f","frames":901,"walk":281,"pages":25,"transitions":5,"layers":13364,"mengci":[107,0]},"reforge":{"report":{"path":"build/e2e/reforge-038-baihe-prescription-2026-12-26T00-15-49-911Z/report.json","sha256":"6b89de166c29a805684672f1787d540feacd13e46f77355d1216267c18aead57"},"predecessor":{"path":"build/e2e/reforge-037-baihe-arrival-2026-12-26T00-15-12-865Z/report.json","sha256":"01c9e0bcb0813068be22f18d270fe5414a5337c5843c02db9541ad267234f1d6"},"end":"33799610eee9fc608f3ab79d8174faf5161ed17ac0a8fa6d92a5c41774aaf103","frames":3031,"walk":281,"pages":25,"transitions":5,"layers":53732,"mengci":[0,0]}},"capture":{"result":{"path":"build/e2e/baihe-038-20261226/final-capture.json","sha256":"8545954ca73f0a0624f11dc9ac1d722f5d420e20d49370a5c5683efb1eddd128"},"game":{"report":{"path":"build/e2e/game-038-baihe-prescription-capture-2026-12-26T00-18-52-009Z/report.json","sha256":"d5357fa131cf00d4878acb15d446846fb8954a2a7739bc827f3cbad6aa395e7d"},"predecessor":{"path":"build/e2e/game-037-baihe-arrival-2026-12-24T03-48-14-095Z/report.json","sha256":"17224c0e548f1b9b952f4ba6d993a8c91a02ed30841e7bf27a40ef8bc8913c91"},"end":"e6b3c9cf4acad5cc62ed0abb5426328cd39f93a88ce24983d0edbbb43398cad7","frames":1504,"walk":281,"pages":25,"transitions":5,"layers":28336,"mengci":[0,282]},"reforge":{"report":{"path":"build/e2e/reforge-038-baihe-prescription-capture-2026-12-26T00-21-20-867Z/report.json","sha256":"a477fc2a8c737ae34e64e3cce275fb488ba3dc11c6797660e7ca2e18ad279497"},"predecessor":{"path":"build/e2e/reforge-037-baihe-arrival-2026-12-26T00-15-12-865Z/report.json","sha256":"01c9e0bcb0813068be22f18d270fe5414a5337c5843c02db9541ad267234f1d6"},"end":"dbb3a54f769c55ab99b83a16c261a6effedcfa9490ff58f44c23f9ad9fb0f596","frames":7028,"walk":281,"pages":25,"transitions":5,"layers":146172,"mengci":[390,0]}}},"split":{"path":"build/e2e/baihe-038-20261226/aligned.json","sha256":"2ecba02af80f671f59902007fcdb63bf79fb8ad9c6436d51e5ba9bb13dd3e308"},"video":{"path":"build/e2e/baihe-038-20261226/038.mp4","sha256":"868bb8b4f656ba5f6965b8758659ea29c5061851ce966e11510ed4231cb84d3d"},"preview":{"editor":{"path":"build/e2e/baihe-038-20261226/preview/editor-audit.json","sha256":"108857a2bd6fd29fab78eccf5832e0e6d14e2928a5a2344732bfec9f9fd54869"},"sprites":{"path":"build/e2e/baihe-038-20261226/preview/editor-sprites.json","sha256":"f7c8f2a6a97bc407c0b2b234d5ff6600ffcb66c712e30c3b3433b8658352ef54"},"project":{"path":"projects/pal/editor/script-preview.json","sha256":"08a10f508ce4d913b0c33268a45486e254572b7b4446028c689cac159fc2e19b"},"initial":{"path":"build/e2e/baihe-038-20261226/preview/final-entrance.json","sha256":"a58492c5d4767aec921a29fc4b1c4d244c52252b464857c7420e5fa366d05c31"},"controls":{"path":"build/e2e/baihe-038-20261226/preview/controls.json","sha256":"a2f71bcf07e62b828da78c1abe092eb6bc18f89f99c14577268aecebfd4e5bdc"},"review":{"path":"build/e2e/baihe-038-20261226/ledger/review.json","sha256":"c216033e4200f98585ca0dd3863ee3462b2e5b691a9899bce8056d480f74092d"}},"controls":[{"path":"build/e2e/baihe-038-20261226/negative.log","sha256":"c8bad3a33d9aba66d58ec8765338b3487c9c592e2cc44aaeaafe23a45ee32f49"},{"path":"build/e2e/baihe-038-20261226/mutation.log","sha256":"98620f96212ee2fe44df6295b722ba261e4c7cdfcf04baac37737105f442f4a7"},{"path":"build/e2e/baihe-038-20261226/ambient3.log","sha256":"5f4d5929fee6c997f1330aac8d04948d65e28c4a65386df513a3e210585ef15a"},{"path":"build/e2e/baihe-038-20261226/route/final-negative.mjs","sha256":"6cc9a94a67ac74fcadb269b42e704fcc75e330771c724150021326cf333e4fd0"},{"path":"build/e2e/baihe-038-20261226/route/mutations.mjs","sha256":"66e4a8024e7553fe67d6eda8577eae54e67ff1fcc8f1ab78f7fe8761584a91a6"},{"path":"build/e2e/baihe-038-20261226/route/load.mjs","sha256":"a073b60438f38a918b0b1fd93e40440b7bed780a8ffca9188a1950aaae735be3"}],"failed":[{"path":"build/e2e/baihe-038-20261226/v1-reforge.log","sha256":"7116ff83ca7ebf80166cab23b7434aa155b11dcdd843b62b105f56b971383b80"},{"path":"build/e2e/baihe-038-20261226/a-suzhou-gate.log","sha256":"3432e129110fc49a2d30cdef082122badbacf98296e25d4b87afa7ea672d0c06"},{"path":"build/e2e/baihe-038-20261226/record.log","sha256":"06b7576e7868c39901891341d618901504f240765bd1f9ef3de85fa21c703256"},{"path":"build/e2e/baihe-038-20261226/rec2.log","sha256":"6b83dd8c7b06ed69545b83f13d04f411819812c07510cc0d7df87db2643e0f85"},{"path":"build/e2e/baihe-038-20261226/encode.log","sha256":"841b6a73a964a96ac85d02fc31a27329e6583a04ae9c1b642f0307ccb034955a"}],"followup":{"path":"build/e2e/baihe-038-20261226/route/retry-after.log","sha256":"2019dea4b5e2c2f67e770a4494872435446e68a4fde04a41c2e1f8dc7c1bccc8"}}
```
