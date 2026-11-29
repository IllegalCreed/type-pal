# QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1 — 编辑器导航与地图留审收口

Status: review
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-30
Template: task-card-v1 / 1.0.0
Visual Verification Timing: functional

## 目标

处理 #85 留下的逐文件复核项。核实实际菜单、目录视口、画布手势和预览的所有权，收口已证缺陷及有证据的退役项。

## 范围

治理分支 `codex/code-quality-94-102` 起于 `c08133c30f8e3aa5d991ddd1af9ec445f2381885`。原始 15 条 review 及证据来自[上一批](QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收)和[逐文件账本](../audits/code-quality-file-ledger.md)。

先核菜单的字符定位和窄屏键盘焦点，旧导航与内部出口另核实际调用。继续核目录滚动、分栏与地图工作台。地图和战场分别沿已有任务卡的真实入口推进。两份共享测试夹具及活动初态和 E2E 路径按原 Owner 的范围处理。

## 前提与证据

[DS-L.6](../../phase2/specs/editor-design-system.md#ds-l6-单行-header-菜单栏与固定常用操作v22-draft)已规定键盘焦点、字符定位、可见入口及旧侧栏的退出。上一批用真实项目头部捕获了字符定位和窄屏跨入口失败。以[原执行归档](../evidence/QUALITY-EDITOR-CATALOG-RECIPES-1.tar.gz)的原始输出、源指纹及重放入口为基线。

## 验收

逐文件补齐原留审缺口并记录八维依据。既有行为的缺陷用原入口先红后绿。确认未使用的内部出口、测试身份和登记承接。实际差异按相邻调用验证，统一重型门在冻结批次收尾执行。

## 状态与交接

2026-11-29 Codex build allowed。首片写入白名单为 `navigation.tsx` 及真实菜单专测。结构退役及其它修复单独核定调用、规范与 Owner 后接续。

### 处理结果

原 15 项中，12 个实现验证保留，旧 `ModuleNav.tsx` 按设计规范及零调用证据退役。两份夹具仍有正被维护的初态及场景预览调用，继续登记为 review。保留原字节并记录现有转发目标，原 Owner 释放后可直接按实际调用迁移。

分栏无调用的折叠属性、样式及旧叶子专测同步退出。旧套件的解析器、失效存储、真实方向键和复位合同归现有两个专测，原四项用例的边界可由 Git 恢复。共享脚本目标改读规范的作者脚本表，真实项目加载不填充旧脚本 index。未接管 App 的初态与 E2E 写入范围。Editor 实现、测试及同职责样式的准确净变化见归档清单。

### 逐文件八维

基点的全文审查、调用方、风险和旧反例复用[上一批记录](../evidence/QUALITY-EDITOR-CATALOG-RECIPES-1.tar.gz)。本表补写决定当前状态的差异与实际复验，再由[本批归档](../evidence/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.tar.gz)把路径绑定到基点及候选。

| 文件 | A 正确性与边界 | B 注释 | C 归属 | D 复用 | E 测试 | F 可读性 | G 精简 | H 可测试性 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| design-system/navigation.tsx | DS-L.6 的字符定位匹配可用项，顶层跳过 CSS 已隐藏入口 | 记录断点由 CSS 决定 | Portal 读取实际菜单 DOM | Header 和工具栏继续走同一菜单 | 两条焦点红例转绿，实页复验 700px 和毒 | 指向 visible / enabled 的符号表达范围 | 退出平行的节点数组和 splice | DOM 焦点和真实链接均可观测 |
| use-editor-navigation-session.ts | 同页返回还原三处 viewport，传统壳继续作为无内部标记时的 owner | 标注旧布局回退依据 | 导航会话保存每页滚动，不写布局壳 | 读 DS 当前的纵轴标记 | 合法 DS 三列、popstate、storage 失败，实页 480px 恢复 | scroll owner 查询和存储职责清楚 | 同一查询用于捕获与恢复 | 帧及三个实际 DOM scrollTop 可控 |
| PanelResizeHandle.tsx | 空闲兄弟卸载时捕获仍活，结束与卸载释放 | 描述根光标归捕获者 | 指针捕获归手柄，根标记归该 document 内活跃捕获 | 四个实际宿主共用 resizer，工具栏用布局命令 | 真实左栏拖动后 194→230，单收口 Root 标记测试 | 手柄携带 id、坐标与节点 | 退出旧 toggle、CSS 及试验专测 | 捕获层可控，宽度和 DOM 反馈可断言 |
| map-pointer-gesture-session.ts | 普通选择、涂改与平移具同一发起指针，外来事件不能提交 | 单手势说明与真实状态相符 | 一个判别类型持有手势 | MapMode 复用同一终止规则 | 正式第二触点的提前入历史红例转绿，选区与取消相邻回归 | 独立的 paint、pan 和 selection 形状 | 去掉平行激活状态和非空断言 | 单一同步会话可按原子事务检验 |
| BattleFieldTab.tsx | 新资源、同 ID 替换和撤销采用当前合法 PNG，旧 IO 错误仍可编辑 | 区分打开时资源与待保存版本 | 当前目录及字节由作者会话提供给预览 | 沿用 Reforge 解码和像素合同 | 未登记缺项一红，初始、替换、撤销两种实际颜色，黑底清除依旧有测试 | FieldPreview 接收必要背景数据 | 退出整份战场对象依赖 | 真正 loader、EditSession 与控件驱动 |
| MapStampPalette.tsx | 合法 all 分类可独立匹配，全部使用空筛选状态 | 每页常量表达分页范围 | 当前搜索、分类和分页归 Palette | 复用 DsSelect 选项合同 | 实际选项两次切换，模板业务 ID 可观测 | 全部分类值与分类名称分别清楚 | 一种状态表达过滤，无旁路条件 | 合法项目模板用生产校验 |
| IsometricEditorToolbar.tsx | 关闭、更新及再开取消过期帧 | 与开关及绑定值一致 | 焦点帧归浮层 effect | 继续复用同一个浮层布局 | 快速重开实际 focusin 由两次变一次，原键盘路径通过 | 帧与对应值在一处 | 删除多余的 focus 回调副本 | 真实焦点事件配可控帧可重放 |
| stamp-placement-selection-overlay.ts | 显式清空后保留组轮廓并结束成员高亮 | 区分组及活动层成员 | 显示投影只读已得编辑选择 | 用现有绘图实现两层颜色 | 绘图合同一红，Chrome 实像素区分两色 | 先画组，再读取真实成员集合 | 删除把空选择解释成选全的回退 | 合法组 fixture 可用原生画布 replay |
| IsometricEditorSurface.tsx | 两个生产宿主照常渲染工具栏及视口 | 阶段约束按两个实际宿主 | 布局壳只收 toolbar、viewport 和正文 | MapMode 与 StampContentEditor 同用 | 相邻画布和设计系统边界仍过 | 属性名对应渲染区域 | 两个空 slot 退出 | 通过两个工作台挂载观察 |
| editor-navigation.ts | 战斗精灵定义继续用 App 实际调用的 battleSprite | 原 EditorLocation 语义保全 | 链接工厂持有 URL 形状 | 去重等价路径工厂 | 原定义断言转到现行出口 | 保持领域路径和 view 区分 | 一份等价无调用别名退出 | 可从真实链接到 decode 和 normalize |
| editor-target.ts | 当前作者脚本存在性按自有键，撤销后无目标 | 文档说明深链和历史职责 | 路由诊断读取作者态 | 共用稳定 ID 的现行查表规则 | 走合法载入的工程，原 constructor 同名对照保留 | 正式资源查找可读 | 退役只在合成测试赋值的旧 index 路径 | 合法 typed 作者态，无专用 fallback fixture |
| NamedIdPicker.tsx | 真实 ID、标签和失效引用诊断保全 | 解释作者名称与持久 ID 的关系 | 控件只投影选择，不写工程数据 | 共用 DsSelect | 合法、失效与真实选择专测保持 | label 和说明各有职责 | 退出无调用的旧格式化函数 | DOM 选择回执可观测 |
| ModuleNav.tsx | 现行 DS-L.6 与源码调用均落在 Header 菜单 | 退役依据来自现行设计规则 | 导航责任归现行 Header | 删除并行侧栏实现 | 真菜单及完整 CSS 采用验证 | 确认两个旧名字均无真实出口 | 代码和孤儿 CSS、两条 census 一起退出 | 现行路由和键盘由真实入口验证 |

### 定向门与交接

编辑器 9 套定向回归 139 项、战场与媒体 3 套 26 项、后继清理和设计规则 7 套 64 项，均无诊断。上述套件有重叠，数量按执行分别记录。浏览器复验覆盖菜单、目录、分栏及组内像素。两套 Editor 类型检查通过。测试来源门首跑因实际文件 SHA 变化报告六处匹配失败，已按固定 Git 整体回绑，复验零诊断。通过结果、原业务失败和早期选择器／像素夹具勘误各有原件。

下一批集中门沿用同一分支并与邻接主体文件合并执行。两份共用夹具的稳定出口分别承接到真实项目装载、DOM 操作与硬件文件测试端口。调用方涉及初态、脚本预览及多个资源专测，后续需在 Owner 释放时一次核引用及语义组织。

### 两份共用夹具的后继裁定

2026-11-30 Codex 完整核读两份转发夹具、七个实际责任模块及全部导入位置。治理树与主线同在 `d9a4bd9001c370b4ffd7e24f4b8af26fd092113d` 时核对活动卡、主工作树和 E2E 012／013 候选补丁。58 个修改路径与两个 E2E 补丁均无交集。现行初态卡处于 review，本次写入权限只覆盖退役夹具及其测试导入。初态作者和场景预览的产品代码继续沿原卡分工。

| 退役路径（相对 `packages/editor/src/ui/__tests__`） | A 正确性与边界 | B 注释 | C 归属 | D 复用 | E 测试 | F 可读性 | G 精简 | H 可测试性 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `glm-ui-wave-kit.ts` | 十二个仍被导入的名称分别订到原实现，`deepSnapshot` 的 21 次调用继续使用原生 `structuredClone` | 转发说明归实际夹具 | 工程装载、Promise 同步点、DOM 事件各有独立所有者 | 实际共享原项目装载和 DOM 驱动；调用方直接使用已有 clone 合同 | AST 核测试正文与绑定，迁移前后断言保全；覆盖初态、画布和资源入口 | 导入名直接定位项目装载及事件驱动职责 | 删总转发及无额外语义的 clone 包装 | 合法工程、读门和 DOM 操作继续能独立设置 |
| `kimi-editor-workflows/kit.ts` | 位图安装／恢复、拖动端口、文件读门和 PNG 字节由原函数提供 | 移除旧执行批号；公共夹具各自说明用途 | 测试硬件边界、文件选择与图像数据分别维护 | 同合同调用继续使用已经共享的实际模块 | 真实设备替身、延迟 IO 和字节判据保全；AST 核调用语义 | 从导入直接判断是解码、拖拽还是输入文件 | 移除四次无附加行为的中转 | 确定性读门、替身清理和固定像素源继续可独立布置 |

代码固定为 `30c16f1d8`。56 个改动的接线文件经 AST 核对，含 52 个测试的业务正文对照。52 套 213 项定向测试和 Editor 两套 typecheck 均 exit 0，stderr 0 字节。源树未发现旧入口消费者。两原路径已从 live 账本退出，变更的调用者沿其原账本状态。详细迁移及执行见[地图工作台统一归档](../evidence/QUALITY-EDITOR-MAP-WORKSPACES-1.tar.gz)。本次源码净删 302 字节、63 行，2 个旧路径退出，集中门随地图工作台窗口执行。
