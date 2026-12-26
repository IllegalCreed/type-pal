# 韩家服药与玉佛寺线索 · 040 双端实跑回执

Status: recorded
Owner: Codex
Last reviewed: 2026-12-26
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[040 任务卡](../cards/E2E-040-1-baihe-recovery.md)接续[039 炼丹](../cards/E2E-039-1-baihe-ingredients.md)。Game 与 Reforge 各自验证、另行原速录制。文末固定执行基点、原件、前驱和视频散列。技术复核通过，待作者验收。

## 来源与输入

Game 直读已验收的 039。Reforge 的旧 039 已经过 s053，不能跨该场景内容变化直接读取。核旧摘要与新旧场景，确认 037 未访问堂屋。只从同一链的 037 重新执行 038 和 039，分别复核双人分离、单人采药及月如归队。自动游标只在原始摘要和两个存储位置相符时，在预期副本上按已证实的运行版本重建。

两端从 s052 [83,29] 朝左起步。上 5、左 4 过院门，从 s053 [95,15] 左 10、上 20、左 3、上 2 到 [82,-7]。面对床上的灵儿，从背包使用一颗六神丹。Game 实际走 L39660、L10457–10634，Reforge 由道具 286 选择 e904 的服药触发方案。到最后一句收起并恢复行动为止。

## 断言与业务 oracle

- 对照原盘核行走、菜单选中、道具扣除与触发顺序。逐帧核暗前和首亮坐标、像素渐变、对白占位和留屏、人物动作、脚步与遮挡。现场音乐 12 停止后转 55。
- 实核卷轴与 28 页确认的说话人、头像、文本、提示和清页。三人归队后按槽位核每次转身。第 8 页有韩医仙头像，无姓名标题。第 23 页不应残留上框。韩梦慈先向上再向右，逍遥与灵儿各自转身。
- 编辑器核两套初态、三个入口。保存后逐入口切回与重开各三次，核 941 帧和 10713 笔精灵提交。24 组对白指令在游戏中分为一次自动卷轴和 28 页手动确认。编辑器只画领队，三人姿态和物品消耗另据双端原件核对。
- 预览 23 项反例及每份原件 18 项变造均被拦截。变造只在内存操作，涵盖错标题、旧头像、首亮镜头错位、漏转身、多留药物、守桥状态未变、全黑超时、中途闪亮和试走站姿滑动等。

## 差异与修复

首次 Reforge 把服药卷轴留给手动确认，28 次输入用尽时末页未收。原盘在约 1.4 秒后自动收起。现按此计时，清页后按每拍 100 毫秒重绘，恢复两处漏清和转身中间帧。核淡入后直接接首句。旧前驱与录制档误作接续输入均已拦截。另有一次 Game 启动超时，未计作有效执行。

两次 Game 录制在进门处近黑分别为 350.9、350.8 毫秒。第 46、56 帧最高亮度仍为 3，47–55 连续为零。第 57 帧恢复到 11。保留渐变邻帧检查，从首次亮度全零到恢复可见仍须小于 350 毫秒。录制第二次的全零区间为 315.6 毫秒，首个暗场内原生时钟多等了一拍完成渐出。三次转场分别查暗边单调、连续零亮度、目标场景和镜头。未剪黑场。

## 结果

| 运行 | Game 提交 | Reforge 提交 | 各端核对 |
|---|---:|---:|---|
| 验证 | 706 | 2139 | 44 步，3 次渐变，28 页确认 |
| 独立录制 | 1552 | 7738 | 44 步，3 次渐变，28 页确认 |

两轮均无待判差异或录制依赖变化。床上实体退场。逍遥、灵儿、月如在 s053 [82,-7] 还权。六神丹从一颗变为零，其余背包、4118 文和张家进度保留。s049 的 e813 从 [66,9] 到 [68,11]，e814 和 e815 隐藏，e816 的既有行为不变。另读向下一步到 [82,-6]。

分屏 129.58 秒，保持原速。Reforge 首步前阿宝已搅药，静止开头检查拒绝首步对齐。改按院内还权对齐，保留原始动作和各自对白节奏。左声道 Game、右声道 Reforge，解码峰值为 13726 和 16915。

## 限制与复核

Game 的 L10622 设置灵儿的朝向时同时写入全局朝上，Reforge 保留领队朝下。两端实际画帧同为 0、6、6，逍遥朝下。另读试走时朝向一致。以另读验证可控，不推进下一段。守桥只核存档中的状态，尚未出门或问路。

步骤台账对受影响的 692 项保留原判，新增 27 项。18 个自动行为只证实实际经过的调用。用文末两对原件分别运行 [040 复核与分屏命令](../../testing/e2e/stages/040-baihe-recovery/report.md#execution-and-assertions)。验收后按分片留存流程核对后继和复算所需原件。

```json
{"base":"d7f318ba9767dca9fa5e78d88f0bf99d3013957f","runs":{"verify":{"result":{"path":"build/e2e/baihe-040-20261226/final-verify.json","sha256":"032c2945a53d6c53a61a1307955213916d40e6d524f9e1070daf9e2165d13383"},"game":{"report":{"path":"build/e2e/game-040-baihe-recovery-2026-12-26T04-03-42-095Z/report.json","sha256":"80561f9fd8fa2ec3ab19a5cc258edec61aeba19b507086314121b5bb1bd74412"},"predecessor":{"path":"build/e2e/game-039-baihe-ingredients-2026-12-26T02-43-04-231Z/report.json","sha256":"cef1d8510d0eb764078de21b1b01b74873d6f95dda6143c6981418adbebe3ab8"},"end":"469cf8083fbbbda2126c6e781012decbccfae5383e6fbb2f6b049bec363de5f6","frames":706,"walk":44,"pages":28,"transitions":3,"layers":11237,"messages":1},"reforge":{"report":{"path":"build/e2e/reforge-040-baihe-recovery-2026-12-26T04-07-14-011Z/report.json","sha256":"7f5d00302dd413913946486cc62f6a5e515f30ad8bc800d8e9d7079c164df831"},"predecessor":{"path":"build/e2e/reforge-039-baihe-ingredients-2026-12-26T04-04-23-860Z/report.json","sha256":"41b8422b36053822021b51c9010a63e5824bf7681ab06c121983e8da90c426cb"},"end":"28cb3c3d9e0600d49c6e60cb995622efcbdb5189398c3fdb02ccbeaebb1750ef","frames":2139,"walk":44,"pages":28,"transitions":3,"layers":45883,"messages":1}},"capture":{"result":{"path":"build/e2e/baihe-040-20261226/final-capture.json","sha256":"eb7d77ee57a8899aaf01e876a2fce44987fa6411f203bcd6c2efa71881c5a64b"},"game":{"report":{"path":"build/e2e/game-040-baihe-recovery-capture-2026-12-26T04-15-30-163Z/report.json","sha256":"c3ae0592e875b306d0c4db988d7e43d6095f5b4716dba53f328009673af70bdd"},"predecessor":{"path":"build/e2e/game-039-baihe-ingredients-2026-12-26T02-43-04-231Z/report.json","sha256":"cef1d8510d0eb764078de21b1b01b74873d6f95dda6143c6981418adbebe3ab8"},"end":"f91b926bad1e0eb5d15feafaed688c0daac241149319eb02f3ebd8f6ba7614f9","frames":1552,"walk":44,"pages":28,"transitions":3,"layers":31125,"messages":1},"reforge":{"report":{"path":"build/e2e/reforge-040-baihe-recovery-capture-2026-12-26T04-11-15-426Z/report.json","sha256":"bc725b0e3a4a22c35fa683da562574f7e9591d6a25fb8c9cbb90f83ea1eef606"},"predecessor":{"path":"build/e2e/reforge-039-baihe-ingredients-2026-12-26T04-04-23-860Z/report.json","sha256":"41b8422b36053822021b51c9010a63e5824bf7681ab06c121983e8da90c426cb"},"end":"d66506fe673d63f829b5efdded5ea6b7b0d81af152e7f43ce53a20456659be21","frames":7738,"walk":44,"pages":28,"transitions":3,"layers":178618,"messages":1}}},"split":{"path":"build/e2e/baihe-040-20261226/aligned.json","sha256":"5792219f388631273b1833ed1b9d5fce6e33470525f1ebe023bda0b2054aaa6f"},"video":{"path":"build/e2e/baihe-040-20261226/040.mp4","sha256":"6592c6b63fd5e1432adda6fa3dfd4b4fb1ae276de104b189537f3e0b34f48c79"},"preview":{"native":{"path":"build/e2e/baihe-040-20261226/preview/native.json","sha256":"ff0ffb1d06242052c9a1fb889d75e6f806cd744bb749c79ca8236469a6532684"},"native-capture":{"path":"build/e2e/baihe-040-20261226/preview/native-capture.json","sha256":"f98ef3661295f234ebfadc5750aa058c0acb89dfd745651c1277cdfbe98daebc"},"editor-audit":{"path":"build/e2e/baihe-040-20261226/preview/editor-audit.json","sha256":"554b901b1c6bf3f875391838cdb2fa521ea9044008a76e95c6a12594fd36a80f"},"editor-sprites":{"path":"build/e2e/baihe-040-20261226/preview/editor-sprites.json","sha256":"e65cef5b8ad99383b866c2fe3851cb8d518f92a07a8a4fdd921c8df4501fc2d1"},"final-entrance":{"path":"build/e2e/baihe-040-20261226/preview/final-entrance.json","sha256":"0242aa7104d39a2371f6f79bce93a8a95653231c096ef84681b3d8a57be6b876"},"opening-proof":{"path":"build/e2e/baihe-040-20261226/preview/opening-proof.json","sha256":"234b2395086de0381bc575165de440c9ae27e221764f6ed0f01d842853684989"},"migration":{"path":"build/e2e/baihe-040-20261226/preview/migration.json","sha256":"b329670d0fa0bc68d2b86bf2d50566fe25cfd6497a9b7224c66eccc41ebae439"},"controls":{"path":"build/e2e/baihe-040-20261226/preview/controls.json","sha256":"46c85e86174090a36d725e16c56866e01f2c215a3a5a4545fc5d10b133a74fab"},"project":{"path":"projects/pal/editor/script-preview.json","sha256":"6c624973eae85d9659535880eda6aeaa99cafa8a3ab26961aa67a62ebf9e969e"},"review":{"path":"build/e2e/baihe-040-20261226/ledger/review.json","sha256":"6b872dd9141c307f5bbd2d97c33eef43f5883aac8913f0c5aa1c2f8fedd0f771"},"browser":{"path":"build/e2e/baihe-040-20261226/preview/040-baihe-editor-saved-2026-12-26T04-08-13-018Z/report.json","sha256":"2a1d3614a4e830bb270100ea44b01a493b4ef29c6b32fc36a2f86fc88b96e9ad"}},"controls":[{"path":"build/e2e/baihe-040-20261226/control-result.json","sha256":"7850913deedc92bdb0cbaace1ee26cb3055097f595789f242bb7044f2cfdbd00"},{"path":"build/e2e/baihe-040-20261226/controls.mjs","sha256":"250097ed2a53b3f133535417d542aa0e71c1448568dacb34d15638829b38db86"},{"path":"build/e2e/baihe-040-20261226/route/prior-vitest.log","sha256":"cd3469847f6a9ae0a6e4e8d3d3ececd7a8220b213f92e13d6085d16d1f60dcf6"},{"path":"build/e2e/baihe-040-20261226/reforge-observation.log","sha256":"0746df2c17022bbac261b835db9654c9f2be5e02dea9198f4bbf6eb1eb9f94c6"},{"path":"build/e2e/baihe-040-20261226/038-recheck2","sha256":"34ef6b82a2c8f64a3a62c4ce8cd6b28e0f645eebd7a34e49c3536e3a28a69b3e"},{"path":"build/e2e/baihe-040-20261226/039-check","sha256":"49e590c96df01ecd4f48c39627ffd440514b5928fac5a463e60fc98b6a5c10be"}],"failed":[{"path":"build/e2e/baihe-040-20261226/v1-game.log","sha256":"82b6535ba28ae29422a8ecc36fbf84f687dbddcd53288df66dd0b74f07afb6ed"},{"path":"build/e2e/baihe-040-20261226/v1-reforge.log","sha256":"bfd35facfc71c8addb65da8ef43826d8f00058a5d8dc8994348064f329898d21"},{"path":"build/e2e/baihe-040-20261226/v2-game.log","sha256":"c790bbd19d844b901e3b3c518b1779775f98836a0f2eb76067fc36f994d75730"},{"path":"build/e2e/baihe-040-20261226/039-rf2.log","sha256":"b8447c681f86d93d496d569e2de5d042802a95a2d569efabe38cc7db3f646dc9"},{"path":"build/e2e/baihe-040-20261226/compare-final-capture.log","sha256":"644ba4bb852b24d3b231cb95b86e16850f98fd7d7f45330a0232d0abf8eadc6c"},{"path":"build/e2e/baihe-040-20261226/rec2-test","sha256":"179c3b6442eaca406775218a19d2ed0da50102457d8ac861c35cc5fd94c8071b"},{"path":"build/e2e/baihe-040-20261226/split2.log","sha256":"88c9c99cdd2df476ff70b11a7a1bd50204ae6bcc0c5c946ed61d376d54acc63f"},{"path":"build/e2e/game-040-baihe-recovery-2026-12-26T03-57-28-651Z/report.json","sha256":"9bd9d55a7c92d43368b17f0b942cefb59081e4ab8ea3bd31f3265aa0cce99f04"},{"path":"build/e2e/reforge-040-baihe-recovery-2026-12-26T03-57-28-725Z/report.json","sha256":"b04a51515579308d11452d684376d205cbd7706bdb4b341e86a4c8322e6fd4a0"},{"path":"build/e2e/game-040-baihe-recovery-capture-2026-12-26T04-11-39-584Z/report.json","sha256":"4a0caf9caddc02198e9859051f04180e4dde7f3dee359b3c24941e8ebf0eb7e7"}]}
```
