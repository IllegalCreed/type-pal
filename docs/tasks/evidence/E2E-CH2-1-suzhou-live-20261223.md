# 第二章苏州 · 连续交接与石门渐变调整后的分段复核

Status: recorded
Owner: Codex
Last reviewed: 2026-12-23
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[章节收口](../cards/E2E-CH2-1-suzhou-closeout.md)在 031 至 032 连续交接时补查了两处时序。在 Game 最后一拍淡入时，洞口可能仍未启用自动动作。Reforge 进入 032 时，031 发出的鸟鸣可能还在播放。连续样本中，Game 33094–33108 的 15 拍均未启用自动事件。Reforge 取上一段的 79 号音效，仅扣除有暂停凭据的时长。两端各七个反例被拒绝。

## 来源与输入

使用 032–036 原分段验证与录制的双端日志，另以本轮 031 接 032 的连续日志核查跨段时序。两类样本分别保留各自的入口、执行身份和比较器版本。

## 断言与业务 oracle

用修改前后的比较器复算相同的分段原件。原有通过和拒绝结论须保持，连续交接的停顿须有逐拍记录，石门渐变须逐帧符合对应的绘制路径。

## 结果

- 032 原验证和录制的两端均从存档恢复，独立核 16 页对白、步行、转场、声源与存读档。e715、e716、e719 的洞口初帧均为 0，读回后继续动作。原验证鸟鸣请求与实际播放分别为 Game 20/18、Reforge 25/16，录制为 21/15 和 38/23。修改前后各自结果相同。
- 033–035 对应验证和录制均用两版复算实绘，包括读回动画。034、035 在 s041 经洞内实体检查调用同一动画逻辑，补入原先未列的依赖。033 初版 g6、r4 仍仅作预设实体证据，r4 缺音频激活手势，两版均拒绝其完整核验。
- 036 核 11 页对白、两次渐变及读回。逍遥衣服的亮度采样初值为 239。软件和加速绘制分别以 1,001 个透明度值实测校准，两套算法有 250 个取值不同。复算原 Reforge 演出的 317 帧验证、315 帧录制，各自都只有加速绘制路径全帧精确匹配。两次各有 40 帧可区分路径，各将最后一个判别点换成软件路径值，第 1595、2774 帧均被拒绝。
- [脚本台账](../../testing/e2e/cross-stage/script-progress.md)仅追加 107 条直接相关记录及 29 条补依赖记录。保留原签发身份、状态和[既有初态结论](E2E-CH2-1-suzhou-maids-preview-20261223.md)。本页只核比较逻辑变更影响，连续执行与成片另验。

## 限制与复核

在仓库根设 `L=build/e2e/ch2-20261223/preview/live`，运行 `node --experimental-strip-types "$L/replay.mjs" 032`。可将 032 替换为 033、034、035。036 运行 `node --experimental-strip-types "$L/gate.mjs"`。各段 `run` 对应原件身份、逐次结果和两版算法指纹。连续反例见本地 `edge032.log`。在本机运行 `node --experimental-strip-types build/e2e/ch2-20261223/rebind.mjs --verify`，可复核六份回执按模板分节后新增记录的引用与初态结论。

```json
{
  "prior": {"path":"docs/tasks/evidence/E2E-CH2-1-suzhou-maids-preview-20261223.md","sha256":"ef657055c8a8bf4a33fb887ec180123ae28d052379344983b927db0ca268faca"},
  "segment032": {"tag":"032","direct":33,"added":0,"contexts":21,"review":21,"optimization":12,"run":{"path":"build/e2e/ch2-20261223/preview/live/032.json","sha256":"9d0db443900be92dbe07b7b29aa032a2928cd4e1949c487d2edd3594953ac8b9"},"reports":4},
  "segment033": {"tag":"033","direct":56,"added":0,"contexts":33,"review":33,"optimization":23,"run":{"path":"build/e2e/ch2-20261223/preview/live/033.json","sha256":"168d661005464b42e4acbbdb120418149db658ae30b9dd948a13ef75bb5eb43a"},"reports":6},
  "segment034": {"tag":"034","direct":0,"added":4,"contexts":3,"review":3,"optimization":1,"run":{"path":"build/e2e/ch2-20261223/preview/live/034.json","sha256":"93a1a8556b0b432dadf38fe4115420331b23a8f32e8d649dfd080fa02af9f6d3"},"reports":4},
  "segment035": {"tag":"035","direct":0,"added":25,"contexts":13,"review":13,"optimization":12,"run":{"path":"build/e2e/ch2-20261223/preview/live/035.json","sha256":"fb36d57048b7af46ff783538dac5233f8edb792519699cdb50ee6cdd7b73332c"},"reports":4},
  "segment036": {"tag":"036","direct":18,"added":0,"contexts":10,"review":10,"optimization":8,"run":{"path":"build/e2e/ch2-20261223/preview/live/036.json","sha256":"e2f1e0599eb8ab45109d1b54cc8e11471efe20726942f4257124af132aee3b54"},"reports":4},
  "dependencies": [{"path":"scripts/e2e/suzhou-xiaohui-entrance.mjs","before":"75f704c5105528cefedee274e6cecc3415ca1fc68e0e2d85e1ffc3df02d28360","after":"15469f5e62bef409bf734b81b5d31536a08c0d068e10726c779889962d3e7a76","archive":{"path":"build/e2e/ch2-20261223/preview/maids/entrance-live-before.gz","sha256":"94aa27af9d761c4b4209ea447825f298221d2bde07de81a70cd2d19d4771cc7e"},"count":67},{"path":"scripts/e2e/suzhou-xiaohui-compare.mjs","before":"c0520c60b699efa8f790bc1b39972b3446ab8938c29f1171598b63b11f00df76","after":"df6849d84c95dc8621ce3d4d6b0345f61f85893d7f15792d2591bb98b9e3ef45","archive":{"path":"build/e2e/ch2-20261223/preview/maids/compare-live-before.gz","sha256":"8839a96830e1cce53f71910cc708a6cc895529c30f2ab75ed9d232df4a2b61ea"},"count":33},{"path":"scripts/e2e/suzhou-xiaohui-audio.mjs","before":"2f0729fc298317147163b16f9e90613929eb6d1696be80f3b28d1c986d9ba751","after":"0d4c2e4e494e7c4c723cb02f95ef5ccc47d4995d88f81690ff741fd2a7584592","archive":{"path":"build/e2e/ch2-20261223/preview/maids/birds-live-before.gz","sha256":"c53c239458a7361de1783c8740de6e0ef022a6ee43b1bbc1248cdc13d753970e"},"count":18},{"path":"scripts/e2e/suzhou-gate-lights.mjs","before":"2929501d5d49ffc810e74bdba8f992b8c0e7031102d8d1adca973a664b513652","after":"076ab00fc4489763d2e34152178a7bbe2af8fd3fb860e9454b52e8a061782cb4","archive":{"path":"build/e2e/ch2-20261223/preview/maids/lights-live-before.gz","sha256":"40642ff1838a0f1f555c1cab668e1d78dfdef78ddeda435eb9d4be3f60e6d2d0"},"count":18}],
  "proof": [{"path":"build/e2e/ch2-20261223/preview/live/pins.mjs","sha256":"1e428ec22fffeacdce29df660a96db845e8c35011f31eccb7db9bc4ceb650f42"},{"path":"build/e2e/ch2-20261223/preview/live/replay.mjs","sha256":"f0a0e25c9dd34fb9e1a957546143f2332c006d15970191fe384de6c0d4beed59"},{"path":"build/e2e/ch2-20261223/preview/live/gate.mjs","sha256":"5874e112bb6da4478a0d09e65880f76aa8b7224eba82f7ced364aa520042b4db"},{"path":"build/e2e/ch2-20261223/preview/live/ledger.mjs","sha256":"349975729893c8eab2f0a7105388fc44a83cd00547d2c1059d5e26dc82dad55c"},{"path":"build/e2e/ch2-20261223/preview/live/receipt.in","sha256":"39a9028821a5320eb219baba67e0aa0b656c574eb09118d0ee6ea8a745a97063"},{"path":"build/e2e/ch2-20261223/edge032.mjs","sha256":"1d8c9097c9588a343f2eed077fd2a44648e42ef0667e2e50aabb9dbd93da2af0"},{"path":"build/e2e/ch2-20261223/edge032.log","sha256":"033ec9646bd29cc0c7e802f7690dd8b712ff88f0de9534f4228b4678061c15bc"},{"path":"build/e2e/ch2-20261223/canvas.log","sha256":"cadb1a869a7dd8f998d93d21c1b4e3dc38d1475f4a446d5931aa8ab74871e294"},{"path":"build/e2e/ch2-20261223/canvas.mjs","sha256":"08cd412d9b3db14b3c8dbe69f3743b69595069a7b5c98e34a063768f904e55ab"}]
}
```
