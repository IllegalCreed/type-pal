# 第二章支线与商铺复核

Status: recorded
Owner: Codex
Last reviewed: 2026-12-23
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[章节任务](../cards/E2E-CH2-1-suzhou-closeout.md)的 30 条独立分支，截止 036 洞外首次还权。商店、领取和试走均从对应引擎的合法存档另走，不写回连续主线。以下命令从仓库根目录运行，`S=build/e2e/ch2-20261223/sides`。编辑器和整章连续录像另验。

## 来源与输入

- 025 后救人，越女剑 e398 从隐藏变为可取。026 主线未捡，城外分支单取 173 一把并读回隐藏状态。另从 026 城门核城中、从 027 客房核独行阻拦、从 028 擂台前回看次晨换岗与离场。实测对象、普通话题和分歧见[城内 23 路](E2E-027-CITY-1-20261217.md)与[街市两路](E2E-027-MARKET-1-20261217.md)。小玉父亲的对白提供失踪线索，任务仍待后续回访。
- 逐场核原盘与项目的开店入口。s023 食摊 e426 店 4、银钗摊 e433 店 7、s029 当铺 e535 收购、s030 药铺 e539 店 5、s031 铁铺 e542 店 6。实际开关店核库存、标价、选项和还权。另核 e437 糖葫芦、儿童三次索食与买菜、e433 赠钗条件、e536 借钱、e540 求药、余额不足、s024、s027 五处拾取及复谈。银钗摊的重复货号和可见行数按已有裁定分别核。

## 断言与业务 oracle

按前驱档和触发对象配对。逐项核对事件条件、对白、交易前后钱物及还权位置，复谈与读回还须保持已生效的状态。

- 旧 23 路验证与录制共 92 份双端报告，先校验旧回执散列，再用现行访谈、交易、走位、成像和读回规则复算。另两路因城内场景指纹变更，从现行 026 补跑 Reforge 验证，与原 Game 验证逐项核对。`027-market` 70 步 13 页，2083→1923 文。`027-errand` 52 步 5 页，钱物未变。历史依赖清单有漂移，保留原签发身份，不宣称当前版本重录了旧片。

## 结果

林家堡另走五条，双端各 21 页。触发前后、朝向、说话人、字槽、清除、读回与续走均从原始记录复算。

| 前驱及用例 | 见证 |
|---|---|
| 029 `hints`、`flowers` | s035 e591 问路两遍各三页。另走看望灵儿及复谈，回园中问去向、再问只余问候。修复对话未接管及上栏错误。 |
| 030 `second`、`cries` | e597 在队伍停下后进入范围，原始距离 48→36。e598 随队伍最后一步触发，原版 52→32，Reforge 在 40 进入、同拍收齐到 32。均无主动交谈键。按严格小于 48 核触碰。 |
| 030 `runner` | e599 需主动交谈。三条呼救各只关闭相应触发。核三人接管、站定、释放与各自原盘续路，031 正常剧情后均离场。 |

e591 花园复问及 e599 按键时双方站位一致。Game 在收键前分别多走一次 4×2、6×3 原始像素的自动步。要求有该次真实提交且命中原盘轨迹。非发言人按既有取舍，Game 暂停时保留脚步，Reforge 站定。存档后录像仍可能继续，读回位移从实际存档坐标算起。五条各在原件副本上去掉触发、移动读回起点、改朝向、隐去发言人、擦掉末页，25 个反例均被拒绝。

## 限制与复核

[032](E2E-032-1-suzhou-xiaohui-20261222.md) 张老头三次对话写入主线，保留至 [036](E2E-036-1-suzhou-gate-20261223.md)。[035](E2E-035-1-suzhou-fox-20261222.md) 先问蛇妖遗体，经四人躲避与奉茶少女，狐妖女战后仅得一把石钥匙。036 已问晓慧和小玉、查锁、用钥匙、复查与出洞。e771 二次躲避与其余受困者另见[洞内复谈](E2E-CH2-1-suzhou-maids-20261223.md)。

逐条核 `data/extracted/data/scene/{35..48}.json` 触发入口、原盘 `events/all.json`、项目场景及 025–036 双端触发记录。s036 e607–610、s038 e627–631 共 9 处，s040 e665–669、s041 e683–685、s044 e712–714、s045 e741–744、s046 e756、s047 e774–788 共 31 处，均为通用开箱或地面拾取。入口只处理物品、金钱、空箱或隐藏，无剧情条件。只核脚本，未逐箱领取。普通单句、无分歧的路人不计支线实跑。s048 e795–799 猎户、捕兽夹、鹿茸及沿路拾取位于交接之后，036 只核首次还权。

### 复验入口

- `CITY_ONLY=1 AUDIT_NAME=city-pairs node --experimental-strip-types "$S/raw-proof.mjs"` 及 `node --experimental-strip-types "$S/renewed-market.mjs"`。报告与原签发散列见 `city-pairs.json`、`renewed-market.json` 和前两份回执。
- `node --experimental-strip-types "$S/chapter.mjs"` 从各段回执重读双端触发与终档，输出 `chapter.json`。庭院当次隔离执行器为 `garden.mjs` 与 `runner.mjs`，原件复核 `node --experimental-strip-types "$S/controls.mjs"` 调用正式比较规则，逐对报告路径和 SHA-256 见 `$S/<用例>.audit.json`。
- 独立重跑用 `node --experimental-strip-types scripts/e2e/suzhou-garden.mjs <用例> <game或reforge> <前驱报告>`。两端完成后运行 `node --experimental-strip-types scripts/e2e/suzhou-garden-compare.mjs <用例> <Game报告> <Reforge报告> <新回执>`。此入口查正式依赖，不用其重签隔离取证。

以上 30 条复核的本机回执在 `$S` 下，以下为本次核定的 SHA-256。

```text
c558170d7d66263051ba9981136cfdf9de8f86b1bba5fb040eb3584f9bdf3f93  city-pairs.json
65a82f7b9086b9fa88bf19e61892b0fb1762db9f681347ee5387eaf5fa64f97e  renewed-market.json
ca0e54a59e27a98f2e10f6ec508dbfd04438aad17be279024b82d83c750ad845  chapter.json
29f5cd44bec224171e585b6d01faef55dff5a96da6d648d6cc34ee7e611db6c1  hints.audit.json
58576f03f05a666b208dccea3b3d0677615625533fece25c0e0d53b8e62ae5b9  flowers.audit.json
ed650512fa4a987337b38708eba6d3ad5a958007ac8c2a9a08b58076d8fcd142  second.audit.json
90ba0d26577b6f46ec1052336157b5e49a284e6c5f4587c168b52d5e0dab7226  cries.audit.json
148f65cae8d296f422d7b39cac675dc1c6216316e1ee0c226ef6412284b78ec7  runner.audit.json
```
