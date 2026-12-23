# 第二章苏州 · 隐龙窟受困少女的入口与初态复核

Status: recorded
Owner: Codex
Last reviewed: 2026-12-23
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[第二章收口](../cards/E2E-CH2-1-suzhou-closeout.md)在[原预览核验](E2E-CH2-1-suzhou-preview-20261223.md)以外补查 035 终档仍可触发的内容。与[主线开门](E2E-036-1-suzhou-gate-20261223.md)分开取证。支线由隐龙窟 [62,-24] 朝右起步，294 步到 [72,36] 朝右还权，重新读取后向左走一步至 [71,36]。不回写主线存档。

## 来源与输入

- 两端分别核 654、3,716 帧。11 人共 12 次触发、1 次自动执行。e761、e770、e772、e773 复谈，e762–767 首问，e771 先接触、再次逃跑，停下后可交谈。11 页对白均在上栏，核各自的说话人、原文、朝向和落点。
- e771 的 13 段移动共 263 步，两端有相同的 82 步入镜。收脚转向在 Game 第 32691 拍、Reforge 第 435 拍，下一拍开放交互。此时人已在镜头外，两拍以执行记录为据。Game 初读和终档复读额外经过 e770–773 的自动结束指令，无新增动作。
- 九次首令前朝向不同。Game 已在搜寻时转身，Reforge 明写转向。逐次核 Game 转前状态、Reforge 首令前状态、执行转向后的同拍结果。e762、e773 原本已面对队伍。e766 固定使用 42 号精灵，面下不转。

## 断言与业务 oracle

以实跑首令前的队伍和实体快照核对预设。编辑器重开与重置须重现初态，播放时核首句和逃跑动作。重新开放交谈的时点由双端执行记录裁定。

## 结果

- 正式库新增 13 个默认绑定。由实际首令前现场核领队与 390 项场景实体，保存、切回、重开、播放、重置都通过。核初态和重置的 806 条绘制记录，另聚焦核 103 次屏外目标。11 个入口核首句，自动逃跑查 12 个运动采样，以固定角色排除同造型干扰。全程步数、同行月如和对白栏位由实跑裁定。
- 场景修改后先重开 14 个既有入口，复核 420 项实体。035 的 10 个入口和旧报告的初始、重置绘制记录一致，其中 e771 初次接触及逃跑初态领队被场景完全遮挡。036 的 e758 仅传送，按实际通过核验。新增所有入口的方案和阶段均与这 15 项分开。
- [脚本台账](../../testing/e2e/cross-stage/script-progress.md)新增 13 项审查、13 项可配置初态和 13 项优化记录。优化记为已改动，保留作者观感验收边界。

### 旧记录复核

六处直接依赖有变动，合计影响 160 条去重记录。逐个保留旧状态和适用范围。

- 028 原分段从存档恢复，首拍不走连续交接。按验证与录制两组双端日志核首个控制拍。城中擂台的接续等待只在确有前段跟踪时使用。
- 032 重算原鸟鸣等待和实际声源。033–035 按旧分段实录核实绘及读回动画。035–036 同时复算府邸逃跑与交互。上述各段的原验证和录制均按相同输入核对修改前后相关判定。独立运行不含跨段等待，连续交接另验。
- 033 的 g6、r4 只补核原预设对应的 35 个场景实体及读回的两个实体。r4 缺少后增的音频激活手势，新旧完整判定均驳回。声音证据沿用[修订后验证与录制](E2E-033-1-suzhou-cave-20261222.md)。

## 限制与复核

在仓库根设 `M=build/e2e/ch2-20261223/preview/maids`。按 `previous` 的 Game、Reforge 报告顺序给 `python3 "$M/reach.py"` 两个路径复算路线。运行 `node "$M/scope.mjs"` 和 `node "$M/install.mjs" --official` 核改动范围、实跑入口、库及编辑器回执。旧判定用 `node "$M/arena.mjs"`、`node --experimental-strip-types "$M/replay.mjs" 033`，后者可替换为 032–036。命令使用本机保留的原件。

`calls` 按实跑顺序列两端启动与首令序号，顺序对应 `maids-official` 报告的 `runs`。每个角色的命令快照及现场锚点见 `maids-entry.json`。以下各组受影响条数含重叠，`proof` 固定本地报告、工具和输入文件。

```json
{
  "previous": [{"path":"build/e2e/game-035-suzhou-fox-2026-12-22T15-05-08-495Z/report.json","sha256":"74622b5cf87e46cfcba79dba4a9c9b500829b0e3705fde68ca1e253e2e24b311"},{"path":"build/e2e/reforge-035-suzhou-fox-2026-12-23T03-02-58-648Z/report.json","sha256":"c62c6884dd8a9b0ff47187ddcfa44d24761ea40ed6034656cefda3a0a0e04439"}],
  "drivers": ["scripts/e2e/suzhou-maids.mjs","scripts/e2e/suzhou-maids-compare.mjs","scripts/e2e/suzhou-fox-contacts.mjs","scripts/e2e/suzhou-fox-flights.mjs","scripts/e2e/suzhou-fixed-walk.mjs","scripts/e2e/suzhou-cave-stage.mjs","scripts/e2e/suzhou-dialogue-ink.mjs","scripts/e2e/suzhou-street-receipts.mjs","scripts/e2e/story-dialogue-paint.mjs","scripts/e2e/rendered-dialogue-comparison.mjs","scripts/e2e/automatic-step-projection.mjs"],
  "oldScope": {"affected":44,"opened":14,"mapTransfer":"e758","historicalRuns":10},
  "firstTick": {"affected":25,"check":"arena.json"},
  "birdsong": {"affected":18,"check":"032-replay.json"},
  "cave": {"affected":85,"checks":["033-replay.json","034-replay.json","035-replay.json"],"early":"entities-only"},
  "estate": {"affected":43,"checks":["035-replay.json","036-replay.json"]},
  "calls": [
    {"context":"036-maids:v4:r2:o2329","stateId":"e2ech2-s047-maids-tea","entity":"e761","game":{"runId":5,"firstOrder":4422,"label":"L_9424"},"reforge":{"runId":2,"firstOrder":2329,"path":["legacy-002",0]}},
    {"context":"036-maids:v4:r5:o4869","stateId":"e2ech2-s047-maids-flee","entity":"e771","game":{"runId":6,"firstOrder":9562,"label":"L_9600"},"reforge":{"runId":5,"firstOrder":4869,"path":["legacy-002",0]}},
    {"context":"036-maids:v4:r9:o4955","stateId":"e2ech2-s047-maids-run","entity":"e771","game":{"runId":7,"firstOrder":9600,"label":"L_9630"},"reforge":{"runId":9,"firstOrder":4955,"path":["initial",0]}},
    {"context":"036-maids:v4:r11:o14819","stateId":"e2ech2-s047-maids-visitor","entity":"e773","game":{"runId":8,"firstOrder":29412,"label":"L_9614"},"reforge":{"runId":11,"firstOrder":14819,"path":["legacy-002",0]}},
    {"context":"036-maids:v4:r14:o15039","stateId":"e2ech2-s047-maids-startled","entity":"e772","game":{"runId":9,"firstOrder":29705,"label":"L_9609"},"reforge":{"runId":14,"firstOrder":15039,"path":["legacy-002",0]}},
    {"context":"036-maids:v4:r17:o15263","stateId":"e2ech2-s047-maids-plea","entity":"e770","game":{"runId":10,"firstOrder":30110,"label":"L_9593"},"reforge":{"runId":17,"firstOrder":15263,"path":["legacy-002",0]}},
    {"context":"036-maids:v4:r20:o15479","stateId":"e2ech2-s047-maids-leave","entity":"e766","game":{"runId":11,"firstOrder":30302,"label":"L_9445"},"reforge":{"runId":20,"firstOrder":15479,"path":["initial",0]}},
    {"context":"036-maids:v4:r23:o15693","stateId":"e2ech2-s047-maids-village","entity":"e767","game":{"runId":12,"firstOrder":30602,"label":"L_9448"},"reforge":{"runId":23,"firstOrder":15693,"path":["initial",0]}},
    {"context":"036-maids:v4:r26:o16135","stateId":"e2ech2-s047-maids-river","entity":"e765","game":{"runId":13,"firstOrder":31244,"label":"L_9440"},"reforge":{"runId":26,"firstOrder":16135,"path":["initial",0]}},
    {"context":"036-maids:v4:r29:o16682","stateId":"e2ech2-s047-maids-fear","entity":"e762","game":{"runId":14,"firstOrder":31920,"label":"L_9428"},"reforge":{"runId":29,"firstOrder":16682,"path":["initial",0]}},
    {"context":"036-maids:v4:r32:o17108","stateId":"e2ech2-s047-maids-plead","entity":"e763","game":{"runId":15,"firstOrder":32521,"label":"L_9432"},"reforge":{"runId":32,"firstOrder":17108,"path":["initial",0]}},
    {"context":"036-maids:v4:r35:o17401","stateId":"e2ech2-s047-maids-help","entity":"e764","game":{"runId":16,"firstOrder":32867,"label":"L_9436"},"reforge":{"runId":35,"firstOrder":17401,"path":["initial",0]}},
    {"context":"036-maids:v4:r38:o18205","stateId":"e2ech2-s047-maids-stop","entity":"e771","game":{"runId":17,"firstOrder":34267,"label":"L_9603"},"reforge":{"runId":38,"firstOrder":18205,"path":["legacy-003",0]}}
  ],
  "proof": [
    {"path":"build/e2e/ch2-20261223/preview/maids/scope.mjs","sha256":"7c0067758f68a8629c7db0e23d8d35a713c51e697cca1ec750f4faf92566d78e"},
    {"path":"build/e2e/ch2-20261223/preview/maids/s047-before.gz","sha256":"6a99f531a216210365ca9455845e40e78b90c70d15e6f31d1c4567ce75e8d0e8"},
    {"path":"build/e2e/ch2-20261223/preview/maids/reach.py","sha256":"37c1b64dd447380486599581bdb4cbe139602399f7fcf190b9347317a1e59f4e"},
    {"path":"build/e2e/ch2-20261223/preview/maids/extract.mjs","sha256":"0697914c1aefa55d3c5ef6630361140afd423feedee86d9c3c48093524ade367"},
    {"path":"build/e2e/ch2-20261223/preview/maids/layout.mjs","sha256":"dc99dcb0ce5b0cb3fabef1d6c5a720f2cdd0aafdbb4c07de471d137097309294"},
    {"path":"build/e2e/ch2-20261223/preview/maids/derive.mjs","sha256":"f7d6b9a3ba5571f84db3bfd7c54975421b5478a7ac6c52db9575d49e867e8503"},
    {"path":"build/e2e/ch2-20261223/preview/maids/editor.mjs","sha256":"000ba6f5d52c0bdf93216343292d55f771defc424fda579e60dbad309dd5449c"},
    {"path":"build/e2e/ch2-20261223/preview/maids/install.mjs","sha256":"150feb6ead84e8e898d542d9f74c462f897eac14f726f608760a8a68325474f5"},
    {"path":"build/e2e/ch2-20261223/preview/maids/frames.mjs","sha256":"cad88e366bc2f9accca6bf7567af36029c9d6dfd34987a275233a4a88bcd0f6c"},
    {"path":"build/e2e/ch2-20261223/preview/maids/arena.mjs","sha256":"2a1e91e2d654fc14f31b3756f573e8ae3b0771723b785d9cfa26f7e2029839d4"},
    {"path":"build/e2e/ch2-20261223/preview/maids/replay.mjs","sha256":"231fda88dbba14f110416a3a21076dc6d519efc12c957327044a391ed2c31d4b"},
    {"path":"build/e2e/ch2-20261223/preview/maids/receipt.py","sha256":"aeda53ad4d7ed99c6846489719483117d75acbf0eef3ee3bebc42fe083858dd0"},
    {"path":"build/e2e/ch2-20261223/preview/maids/receipt-text.in","sha256":"c85d5d9a59a4c3db7531284c4f017cfe7032c5f0cf5228351e7eb41c6bfc126b"},
    {"path":"build/e2e/ch2-20261223/preview/maids/dependency-scan.json","sha256":"063c1a53e0f13bb6d443c7654d0103798cfc57e7e2f3f5b0aede3c358511ef46"},
    {"path":"build/e2e/ch2-20261223/preview/maids/game.json","sha256":"7421132cebb9938ae4a7199921960636095da13dfd82d9eece81de3aeb00a4e9"},
    {"path":"build/e2e/ch2-20261223/preview/maids/reforge.json","sha256":"7fcd6daf78400006b7c07686f1136dc32907b4b1cd1a96d0de34be974de0372c"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-entry.json","sha256":"94488ff38939db565f7dd8a0d7857a6154126a50ff648e3aa3f46074d233c049"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-proposal.json","sha256":"a563cfb4d38c7e28685228cb503297d529f4d03900832cb5b4b6f8aeb74ecf76"},
    {"path":"build/e2e/ch2-20261223/preview/maids/suzhou-tournament-wait-at-1211.gz","sha256":"e6ff4c643c42dd2aa41305e511be0e67e5a477ad37de42f7ae55590ac5e068bd"},
    {"path":"build/e2e/ch2-20261223/preview/maids/suzhou-cave-entities-at-1211.gz","sha256":"f991324a1182fc15fdd014badf7d774826090647fb8113aeb33d2e1c01ed9864"},
    {"path":"build/e2e/ch2-20261223/preview/maids/suzhou-xiaohui-audio-at-1211.gz","sha256":"90b30daa0879442835e22765ed4e552038db8959f7b71bf1c56be167b73ec48c"},
    {"path":"build/e2e/ch2-20261223/preview/maids/xiaohui-before.gz","sha256":"64a5186c5d1c2e9f6ab5f6b0e99a416ce9a8e2dd1191016f8661b973b8b57b8e"},
    {"path":"build/e2e/ch2-20261223/maids-final.json","sha256":"9f866a69050c5dd5f1cf589c000cd60432ae449eff613b0486802902197c314c"},
    {"path":"build/e2e/game-036-suzhou-maids-2026-12-23T03-02-26-221Z/report.json","sha256":"0be05c55242004fe1337f502d2d6bdcb7eeeb66ca70aa374db46404332d040cb"},
    {"path":"build/e2e/reforge-036-suzhou-maids-2026-12-23T03-05-30-273Z/report.json","sha256":"4f56fd916806cd8ff513eb55bb05ece388d621f0236d76d57566e68abfae3626"},
    {"path":"build/e2e/game-035-suzhou-fox-2026-12-22T15-05-08-495Z/report.json","sha256":"74622b5cf87e46cfcba79dba4a9c9b500829b0e3705fde68ca1e253e2e24b311"},
    {"path":"build/e2e/reforge-035-suzhou-fox-2026-12-23T03-02-58-648Z/report.json","sha256":"c62c6884dd8a9b0ff47187ddcfa44d24761ea40ed6034656cefda3a0a0e04439"},
    {"path":"build/e2e/ch2-20261223/preview/targets-final.json","sha256":"ce22d9c4e0f78cb1e97beee9aab14c1145fe17d78b0dcc05fc2f7b04106f12ad"},
    {"path":"build/e2e/ch2-20261223/sides/preflight-035-contacts.mjs","sha256":"3763e4b9aefbb307835acea7b6605470f4bb07047a96f1c1425219af752d0234"},
    {"path":"build/e2e/ch2-20261223/sides/preflight-035-flights.mjs","sha256":"6e7012ab531e56863c92bbe6f9ffdc3e3a079ffa060c13875d590fdb7e3458b2"},
    {"path":"build/e2e/suzhou-035-20261222/preview/035-fox-editor-saved-2026-12-22T15-20-51-157Z/report.json","sha256":"19180e1f9cd3fad47bbc859665a9ee2a6f6c608a480aae847b8808faa2ae9da9"},
    {"path":"build/e2e/ch2-20261223/preview/maids/arena.json","sha256":"8e89fb03638189923e2e5af2e3cbcb4b83d2aa12ebe64b12b827e6c15d6e60f4"},
    {"path":"build/e2e/ch2-20261223/parity/suzhou-arena-motion.mjs","sha256":"6db16e5439065585bbb457a8b1b819acafabda85549402bdf67712abb73df4c7"},
    {"path":"scripts/e2e/suzhou-arena-motion.mjs","sha256":"a33e43e0b8401d2ab1156b240ed609ee0bd35b3e092165f0ce2a77fd4c1f5f18"},
    {"path":"scripts/e2e/suzhou-stage-entry.mjs","sha256":"a058d1cffabdd4ea2f4633dfa32759b153e553858fc1f142b872081f4653eae6"},
    {"path":"build/e2e/ch2-20261223/preview/maids/032-replay.json","sha256":"3149698854f07ee3e51b4797f96907ab3ea27f6246f9098ae7442cfe76a04a9d"},
    {"path":"scripts/e2e/suzhou-tournament-wait.mjs","sha256":"bf0d1a0c10860e27d2242dc12d54e0d88e92f813efedfbe1e92350e884c98826"},
    {"path":"scripts/e2e/suzhou-xiaohui-audio.mjs","sha256":"2f0729fc298317147163b16f9e90613929eb6d1696be80f3b28d1c986d9ba751"},
    {"path":"build/e2e/ch2-20261223/preview/maids/033-replay.json","sha256":"91446ba253ee224804d60bdc95fabb9fe34b2088533cfd83244ab46993e33641"},
    {"path":"scripts/e2e/suzhou-cave-entities.mjs","sha256":"137585b8f19db07afa66358e6fdcb6eea7cb45494db4a724794b56f57c63bb82"},
    {"path":"build/e2e/ch2-20261223/preview/maids/034-replay.json","sha256":"d64496de3a5eb244fba7f943b3e5178f98676e7200ee3c45f1766f09a8937736"},
    {"path":"build/e2e/ch2-20261223/preview/maids/035-replay.json","sha256":"ce596956168e825947279b0457394c52f05e23cdfb92be495b9fa096b4071659"},
    {"path":"scripts/e2e/suzhou-fox-flights.mjs","sha256":"b981012d67c05805efcb03869a80b0b41c558b6c511c8defb68ba26ba142036e"},
    {"path":"scripts/e2e/suzhou-fox-contacts.mjs","sha256":"63a6130ddf9733289e0c322e19e00f5df1f921623e314c0115254e0d6c1e3544"},
    {"path":"build/e2e/ch2-20261223/preview/maids/036-replay.json","sha256":"30a4331c71636b870cc179e5b073eee2d2533fc02bc4a326e263ca8c07005c65"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-baseline-frames.json","sha256":"dd85cab1e9ca22d4c4c5a276b0f784ee5f6df0a6eb2f52735c3cfe5d1492d6b2"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-baseline-ui.json","sha256":"5933bb07402db1b697610f488c9a6475137405005ffff3c26e3976a1dbe7c4cb"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-baseline-saved-2026-12-23T03-04-50-871Z/report.json","sha256":"67e9e71a7b6fdbf9fd7f5dfd8b2ab74133f3f5797c0faefbd539d863ba35a530"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-frames.json","sha256":"5574b0481c9a26f847ddfdee8014a5bfe67a8848aec1ea9ce48e2fd6ad12e645"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-ui.json","sha256":"a8fd9fb4b830e0237fa76ce6e26395c5b3dc5e91af8801d49063c39e2a241308"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-saved-2026-12-23T03-08-08-502Z/report.json","sha256":"6d2e0ed02e3f2f145ce583c8bf8baaab54c11099e01522e17b26ac5ead5e7f59"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-official-frames.json","sha256":"6cdc1f6d66a5d8a8a80215e67bd5f6157c98d81109c65277107d98ae1da4920a"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-official-ui.json","sha256":"a8fd9fb4b830e0237fa76ce6e26395c5b3dc5e91af8801d49063c39e2a241308"},
    {"path":"build/e2e/ch2-20261223/preview/maids/maids-official-saved-2026-12-23T03-11-38-046Z/report.json","sha256":"29ef14519edc5a46f4333d6030b5a683b9f9d2c988788adbcf8fc419f2a5632a"}
  ]
}
```
