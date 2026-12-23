# 隐龙窟战后第二次避走与复谈

Status: recorded
Owner: Codex
Last reviewed: 2026-12-23
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[第二章收口](../cards/E2E-CH2-1-suzhou-closeout.md)另行补验的一条独立分支。035 狐妖女战后从双端原生终档继续走 s047，均保留石钥匙。036 主线已访 e769 和 e768，开门后出洞。此处另走 294 步，核 12 次触发、11 页对白，不改主线终档。

## 来源与输入

先复谈 e761，再到 [89,42]。e771 在 [87,40]，按原盘触发模式 6 的严格距离条件，入圈即由 L_9600 接管，未主动按确认。L_9630 至 L_9642 经 13 段抵达 [73,36]，转上、收脚、恢复交谈。再依次问 e773、e772、e770、e766、e767、e765、e762、e763、e764、e771。最后一人转左回答，队长在 [72,36] 朝右还权。独立读回向左一步，钱物不变、石钥匙 289 仍有一把，石门和主线两人未被触发。

## 断言与业务 oracle

以原盘的接触条件、行走指令和 Game 同局面提交为准。逐段核接管、避走、收脚与还权的先后，逐人核对白位置和交谈后的朝向。同文对白须追到各自的触发者。

## 结果

修前双端隔离取证发现 Reforge 的 11 页全在下槽，终态朝向不符的实体为 e761、e772、e770、e767、e765、e763、e764、e771。旧脚本在拐点另等，13 段移动共 270 拍，段间另隔 12 拍。触碰后过早启用逃跑行为，队长在该段最后一步应呈第 7 帧却呈第 6 帧。原始判退见 `maid-prior.log`。补触碰接管时的转身与等待，抵达后转向与收脚同拍。修复 s047 后，十位有方向帧的少女在交谈时朝向来人，e766 原盘方向帧数为零，保持原姿。11 页全在上槽，按触发者及实际按键区间分别核同文异行的 e770 与 e764。二次避走按 6、3 像素步长与 7 处同拍余位校正，双端逐段移动均为 2、13、2、13、8、18、24、64、72、10、5、8、24 拍，共 263 拍。画面外续行按每个实际移动提交核验，画面内另核位置、方向、图帧和遮挡。

双端分别注入同文错行、末位少女缺图、逃跑游标回退、丢失自动步、奉茶少女未转向、上槽变下槽，均被拦下。共用逻辑另用原 035 双端材料作回归，旧版与本版的首轮逃跑、还权及读回结论完全一致。

## 限制与复核

各行指向 `build/e2e/<目录>/report.json`，按本次核验的剧情提交帧、读回提交帧计。每份报告的 `predecessor` 绑定 035 报告和终档散列。修前两行源自隔离探针，仅作差异归因。修后两行由正式入口另跑。

| 执行 | 目录 | 剧情 / 读回 | 报告 SHA-256 |
|---|---|---:|---|
| Game 修前 | `game-036-suzhou-maids-2026-12-23T02-43-47-418Z` | 654 / 2 | `fb3a1421ae0ef24060cb64080378eff9540a3dd09176bd4052873a72b457c89c` |
| Reforge 修前 | `reforge-036-suzhou-maids-2026-12-23T03-00-40-146Z` | 3809 / 11 | `2945b4fd47add753b5c2216118f987629c00b86d9ae12de4d3c8d2eb4147a74c` |
| Game 修后 | `game-036-suzhou-maids-2026-12-23T03-02-26-221Z` | 654 / 2 | `0be05c55242004fe1337f502d2d6bdcb7eeeb66ca70aa374db46404332d040cb` |
| Reforge 修后 | `reforge-036-suzhou-maids-2026-12-23T03-05-30-273Z` | 3716 / 13 | `4f56fd916806cd8ff513eb55bb05ece388d621f0236d76d57566e68abfae3626` |

双端裁定 `build/e2e/ch2-20261223/maids-final.json` 的 SHA-256 为 `9f866a69050c5dd5f1cf589c000cd60432ae449eff613b0486802902197c314c`，差异为零。反控与首轮判退均在其同级的 `sides/` 目录。

从仓库根目录运行，正式脚本复验需选用各端通过依赖检查的 035 终档报告，比较输出写入新路径。

```sh
S=build/e2e/ch2-20261223/sides
node --experimental-strip-types "$S/summarize-maids.mjs" game-maids-pilot reforge-maids-pilot game-maids-final reforge-maids-final
node --experimental-strip-types "$S/maid-controls.mjs" game reforge
bash "$S/maid-035-regression"
node --experimental-strip-types scripts/e2e/suzhou-maids.mjs --engine game --from "$GAME035"
node --experimental-strip-types scripts/e2e/suzhou-maids.mjs --engine reforge --from "$REFORGE035"
node --experimental-strip-types scripts/e2e/suzhou-maids-compare.mjs "$GAME_REPORT" "$REFORGE_REPORT" "$NEW_VERDICT"
```
