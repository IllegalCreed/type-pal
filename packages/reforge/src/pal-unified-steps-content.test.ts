import { validateSceneIndex } from '@type-pal/content'
import { expect, test } from 'vitest'
import indexJson from '../../../projects/pal/content/scenes/index.json' with { type: 'json' }
import manifestJson from '../../../projects/pal/manifest.json' with { type: 'json' }
import { hash } from './__tests__/pal-auto-trace.js'
import author from './__tests__/pal-scene-revisions.json' with { type: 'json' }
import { worldStrips } from './__tests__/pal-world-strips.js'
import { palAuthorScenes as scenes } from './pal-scene-fixture.js'
import ledger from './pal-unified-steps-acceptance-ledger.json' with { type: 'json' }
import oracle from './pal-unified-steps-auto-oracle.json' with { type: 'json' }

const mazeAshuraStatues = new Map([
  ['e237', { label: '阿修罗石像 01', facing: 'right' }],
  ['e238', { label: '阿修罗石像 02', facing: 'right' }],
  ['e239', { label: '阿修罗石像 03', facing: 'down' }],
  ['e240', { label: '阿修罗石像 04', facing: 'down' }],
  ['e241', { label: '阿修罗石像 05', facing: 'up' }],
  ['e242', { label: '阿修罗石像 06', facing: 'left' }],
])
const storyEntityLabels = new Map([
  ['s001/e30', '赵灵儿（客房熟睡）'],
  ['s003/e57', '李大娘（被挟持姿态）'],
  ['s003/e58', '苗人头领（挟持与跌落姿态）'],
  ['s003/e68', '赵灵儿（伏击后在大厅）'],
  ['s006/e148', '十里坡出口（盛渔村）'],
  ['s007/e169', '庙外出口（十里坡）'],
  ['s007/e171', '白苗使者（问路）'],
  ['s007/e172', '白苗使者（同行）'],
  ['s011/e194', '山神庙门（出庙）'],
  ['s011/e195', '酒剑仙（山神庙）'],
  ['s019/e283', '墓前拜别·跪姿灵儿'],
  ['s020/e348', '水月宫宫门·姥姥'],
  ['s020/e349', '水月宫·重伤的姥姥'],
  ['s020/e350', '水月宫·跪在姥姥身旁的灵儿'],
  ['s020/e352', '水月宫·发现遇袭现场'],
  ['s015/e204', '仙灵岛迷宫入口'],
  ['s015/e206', '草妖（靠码头）'],
  ['s015/e207', '草妖（入口中段）'],
  ['s015/e208', '草妖（入口上段）'],
  ['s015/e209', '草妖（迷宫入口前）'],
  ['s017/e235', '雪莲子采集点'],
  ['s017/e236', '观音像'],
  ['s017/e243', '芦苇漂 01'],
  ['s017/e244', '芦苇漂 02'],
  ['s017/e245', '芦苇漂 03'],
  ['s017/e246', '芦苇漂 04'],
  ['s017/e247', '芦苇漂 05'],
  ['s017/e248', '芦苇漂 06'],
  ['s017/e249', '芦苇漂 07'],
  ['s017/e250', '芦苇漂 08'],
  ['s017/e251', '芦苇漂 09'],
  ['s017/e252', '芦苇漂 10'],
  ['s017/e253', '芦苇漂 11'],
  ['s017/e254', '芦苇漂 12'],
  ['s017/e255', '芦苇漂 13'],
  ['s017/e256', '芦苇漂 14'],
  ['s017/e257', '芦苇漂 15'],
  ['s017/e258', '芦苇漂 16'],
  ['s017/e259', '变轨芦苇漂'],
  ['s017/e262', '闪烁地板'],
  ['s017/e263', '五灵符宝箱'],
  ['s018/e265', '仙灵岛桃花林入口'],
  ['s023/e431', '路人甲（谈林月如的武艺）'],
  ['s023/e439', '报名者甲（抱怨拥挤）'],
  ['s023/e448', '报名者戊（等了三个时辰）'],
  ['s023/e449', '报名者丙（谈林家家财）'],
  ['s024/e466', '陪小狗玩耍的孩子'],
  ['s024/e467', '玩耍的小狗'],
  ['s024/e468', '为女儿祈福的居民'],
  ['s024/e473', '做饭的妻子'],
  ['s024/e474', '民居的净衣符'],
  ['s024/e475', '民居的腌肉'],
  ['s024/e476', '民居的珍珠'],
  ['s024/e477', '民居的十里香'],
  ['s025/e481', '苏州客栈掌柜'],
  ['s025/e484', '酒桌旁的客人（左）'],
  ['s025/e485', '酒桌旁的客人（右）'],
  ['s025/e486', '议论招亲来意的客人（左）'],
  ['s025/e487', '议论招亲来意的客人（右）'],
  ['s025/e488', '想见林家小姐的客人'],
  ['s025/e489', '彭霸天（等酒菜）'],
  ['s025/e490', '想夺魁的客人'],
  ['s027/e515', '客房里的木箱'],
  ['s027/e521', '铁面煞星'],
  ['s028/e524', '刘晋元与围殴他的恶徒'],
  ['s028/e525', '赌场老板'],
  ['s029/e535', '当铺老板'],
  ['s029/e537', '当铺里的居民'],
  ['s030/e539', '药铺老板'],
  ['s030/e540', '为母亲求药的少女'],
  ['s031/e542', '铁铺老板'],
  ['s031/e543', '谈论蛇妖的居民'],
  ['s031/e544', '挑选兵器的顾客'],
  ['s041/e671', '蛇妖男'],
  ['s041/e679', '隐龙窟东南守敌'],
  ['s041/e682', '洞壁流水'],
  ['s047/e758', '隐龙窟后洞出口'],
  ['s047/e760', '妖狐女'],
  ['s047/e761', '奉茶少女'],
  ['s047/e762', '不知内情的少女'],
  ['s047/e763', '求援的少女'],
  ['s047/e764', '惊慌求饶的少女'],
  ['s047/e765', '黑水镇少女'],
  ['s047/e766', '催促离开的少女'],
  ['s047/e767', '附近村镇的少女'],
  ['s047/e768', '小玉'],
  ['s047/e769', '晓慧'],
  ['s047/e770', '门廊逃跑的少女'],
  ['s047/e771', '两次逃开的少女'],
  ['s047/e772', '受惊尖叫的少女'],
  ['s047/e773', '询问来客的少女'],
  ['s048/e789', '通往白河村的山道出口'],
  ['s048/e790', '右后方的获救少女'],
  ['s048/e791', '右前方的获救少女'],
  ['s048/e792', '后排中间的获救少女'],
  ['s048/e793', '左前方的获救少女'],
  ['s048/e794', '左侧的获救少女'],
  ['s048/e795', '老农夫'],
  ['s048/e796', '林中野鹿'],
  ['s049/e801', '白河村西桥出口'],
  ['s049/e802', '韩家院门'],
  ['s050/e843', '米铺出口'],
  ['s050/e847', '保镖'],
  ['s050/e848', '骆记总管'],
  ['s050/e849', '排队村民（说附近只有骆家卖糯米）'],
  ['s050/e850', '排队村民（提醒小兄弟提防僵尸）'],
  ['s050/e851', '排队村民（盼村里有人对付尸妖）'],
  ['s050/e852', '排队村民（盼玉佛寺和尚相助）'],
  ['s050/e853', '排队村民（后悔没改行种糯米）'],
  ['s050/e854', '排队村民（谴责商人趁乱抬价）'],
  ['s050/e855', '排队村民（痛骂没良心的商人）'],
  ['s050/e856', '排队村民（提醒提防以黏米冒充糯米）'],
  ['s050/e857', '排队村民（警告不要插队）'],
  ['s050/e858', '排队村民（请人替自己排队）'],
  ['s050/e859', '排队村民（劝前后村民别吵）'],
  ['s052/e885', '韩家堂屋入口'],
  ['s052/e897', '阿宝（煎药童子）'],
  ['s049/e800', '白河村西口（山林）'],
  ['s049/e803', '渔家入口'],
  ['s049/e819', '河中游动的鲤鱼'],
  ['s049/e830', '河岸钓点'],
  ['s049/e831', '村外追逐者'],
  ['s051/e870', '渔家出口'],
  ['s051/e876', '出借钓竿的村民'],
  ['s051/e877', '村民的钓竿'],
  ['s052/e884', '韩家院门（回村）'],
  ['s052/e886', '银杏树'],
  ['s052/e887', '林月如（带药回院）'],
  ['s053/e903', '韩家堂屋出口'],
  ['s053/e904', '赵灵儿（卧病在床）'],
  ['s053/e905', '韩医仙'],
  ['s053/e908', '韩梦慈（韩家屋内）'],
  ['s053/e909', '江少云（韩家屋内）'],
  ['s054/e926', '岔路西北口'],
  ['s054/e927', '山道老虎'],
  ['s054/e928', '蜂群与蛹'],
  ['s054/e929', '岔路蜜蜂'],
  ['s054/e930', '北路僵尸'],
  ['s056/e938', '智泽（山门）'],
  ['s056/e939', '山道上念佛的和尚'],
  ['s056/e940', '寺内念佛声'],
  ['s056/e941', '寺前争执'],
  ['s056/e942', '智泽（带路）'],
  ['s056/e943', '智杖（嚷着吃肉）'],
  ['s057/e944', '玉佛寺旧址回岔路'],
  ['s058/e945', '正殿出口'],
  ['s058/e946', '正殿灯火 1'],
  ['s058/e947', '正殿灯火 2'],
  ['s058/e948', '正殿灯火 3'],
  ['s058/e949', '正殿灯火 4'],
  ['s058/e950', '正殿灯火 5'],
  ['s058/e951', '正殿灯火 6'],
  ['s058/e952', '正殿灯火 7'],
  ['s058/e953', '正殿灯火 8'],
  ['s058/e954', '正殿念佛的和尚 1'],
  ['s058/e955', '正殿念佛的和尚 2'],
  ['s058/e956', '正殿念佛的和尚 3'],
  ['s058/e957', '正殿念佛的和尚 4'],
  ['s058/e958', '智修大师（方丈）'],
  ['s058/e959', '智泽（引见方丈）'],
  ['s058/e960', '智杖（赶来阻拦）'],
  ['s058/e961', '小和尚（现形前）'],
  ['s058/e962', '小石头（向灵儿行礼）'],
  ['s058/e963', '玉佛珠（现形）'],
  ['s058/e964', '正殿念佛的和尚 5'],
  ['s058/e965', '正殿念佛的和尚 6'],
  ['s058/e966', '李逍遥（正殿）'],
  ['s058/e967', '林月如（正殿）'],
  ['s058/e968', '获救村民（前排）'],
  ['s058/e969', '江少云（上前答话）'],
  ['s058/e970', '获救村民（后排一）'],
  ['s058/e971', '获救村民（后排二）'],
  ['s054/e924', '岔路东北口'],
  ['s058/e972', '智修大师（堵住去路）'],
  ['s060/e1117', '将军冢入口石阶'],
  ['s061/e1175', '黑水镇西口'],
  ['s061/e1179', '黑水镇环境声'],
  ['s061/e1180', '东路僵尸'],
  ['s061/e1181', '巷口灯笼与僵尸'],
  ['s061/e1182', '北巷开膛鬼与僵尸'],
  ['s061/e1183', '北巷僵尸群'],
  ['s061/e1185', '镇中灯笼与僵尸'],
  ['s061/e1187', '西口僵尸'],
  ['s061/e1188', '西街僵尸'],
  ['s061/e1189', '引路蜂宝箱'],
  ['s063/e1205', '乱葬岗入口'],
  ['s063/e1206', '镇外环境声'],
  ['s063/e1207', '东路僵尸群'],
  ['s063/e1208', '东路开膛鬼与僵尸'],
  ['s063/e1210', '南路灯笼与僵尸'],
  ['s063/e1211', '岔道僵尸群'],
  ['s063/e1212', '半截僵尸'],
  ['s063/e1213', '郊外开膛鬼'],
  ['s063/e1214', '菜刀婆婆与开膛鬼'],
  ['s063/e1216', '西路僵尸群'],
  ['s063/e1217', '北坡僵尸群'],
  ['s064/e1219', '将军冢入口（玉佛珠结界）'],
  ['s064/e1220', '将军冢阴气'],
  ['s064/e1221', '乱葬岗环境声'],
  ['s064/e1222', '冢前飞头'],
  ['s064/e1223', '乱葬岗北侧飞头'],
  ['s064/e1224', '乱葬岗南侧飞头'],
  ['s064/e1232', '六百文宝箱'],
  ['s049/e810', '怕生的小孩'],
  ['s051/e878', '居民'],
  ['s051/e882', '居民'],
  ['s055/e934', '山口南侧苗人'],
  ['s055/e935', '山口北侧苗人'],
  ['s059/e983', '跌入血池的赵灵儿'],
  ['s059/e984', '跌入血池的林月如'],
  ['s059/e1047', '藏着傀儡虫的骷髅头'],
  ['s059/e1048', '赤鬼王现身处的血池'],
  ['s059/e1049', '从血池升起的赤鬼王'],
  ['s059/e1052', '血池守路的青鬼群'],
  ['s059/e1054', '血池守路的红鬼与青鬼'],
  ['s059/e1056', '血池守路的血口虫群'],
  ['s059/e1057', '血池追击的连体妖'],
  ['s059/e1062', '血池守路的连体妖群甲'],
  ['s059/e1063', '血池守路的红鬼甲'],
  ['s059/e1066', '血池守路的伏地罗汉群甲'],
  ['s059/e1067', '血池守路的连体妖群乙'],
  ['s059/e1068', '血池守路的红鬼乙'],
  ['s059/e1071', '血池守路的伏地罗汉群乙'],
  ['s060/e1118', '上层一号石阶'],
  ['s060/e1119', '上层二号石阶'],
  ['s060/e1125', '上层八号石阶'],
  ['s061/e1174', '黑水镇通往村外的出口'],
  ['s065/e1243', '下层七号石阶'],
  ['s065/e1245', '下层九号石阶'],
  ['s065/e1302', '将军冢的僵尸王'],
  ['s066/e1336', '棺椁旁的赵灵儿'],
  ['s066/e1337', '棺椁旁的李逍遥'],
  ['s066/e1338', '棺椁旁的林月如'],
  ['s049/e804', '白河村南屋入口'],
  ['s049/e807', '白河村工坊入口'],
  ['s051/e874', '白河村工坊出口'],
  ['s051/e879', '隐龙窟获救少女'],
  ['s051/e880', '隐龙窟获救村姑'],
  ['s053/e906', '韩医仙（伏案）'],
  ['s053/e907', '韩医仙（等候救援）'],
  ['s053/e922', '待诊病人（守候受伤父亲）'],
  ['s054/e925', '鬼阴山方向的岔路'],
  ['s055/e933', '鬼阴山洞口'],
  ['s067/e1340', '鬼阴坛石门'],
  ['s067/e1341', '石门旁的调查区'],
  ['s067/e1342', '韩梦慈（鬼阴坛示警）'],
  ['s067/e1343', '石长老'],
  ['s067/e1344', '左侧伏兵'],
  ['s067/e1345', '右侧伏兵'],
  ['s067/e1346', '李逍遥（败后倒地）'],
  ['s067/e1347', '林月如（败后倒地）'],
  ['s068/e1362', '山道通往上层的洞口'],
  ['s068/e1364', '山道通往山腹的洞口'],
  ['s068/e1367', '山脊入口'],
  ['s069/e1370', '山道入口'],
  ['s069/e1372', '鬼阴坛西侧入口'],
  ['s069/e1375', '山脊的止血草'],
  ['s069/e1376', '山脊的止血草'],
  ['s069/e1377', '山脊的鼠儿果'],
  ['s069/e1378', '山脊的止血草'],
  ['s070/e1379', '山口洞道出口'],
  ['s070/e1381', '山洞南段蜂群'],
  ['s070/e1383', '山洞中段的小双钩、刀手与罗汉腿'],
  ['s070/e1386', '宝箱（吸星锁）'],
  ['s070/e1387', '宝箱（袖里剑）'],
  ['s073/e1407', '上层洞道出口'],
  ['s073/e1408', '上层洞道的刀手与暗器手'],
  ['s073/e1409', '上层洞道的小双钩、刀手与罗汉腿'],
  ['s073/e1412', '宝箱（迷魂香）'],
  ['s074/e1414', '山腹通道出口'],
  ['s074/e1415', '宝箱（赤蝎粉）'],
  ['s076/e1427', '鬼阴坛内殿入口'],
  ['s076/e1431', '西侧通道的小双钩、刀手与罗汉腿'],
  ['s076/e1433', '东侧通道的两名剑护院'],
  ['s076/e1435', '东北通道的剑护院与锤护院'],
  ['s076/e1436', '北侧通道的剑护院、锤护院与暗器手'],
  ['s076/e1437', '西北通道的两名胖苗'],
  ['s076/e1477', '宝箱（武士披风）'],
  ['s076/e1478', '宝箱（铁锁衣）'],
  ['s076/e1479', '宝箱（金创药）'],
  ['s076/e1480', '宝箱（还神丹）'],
  ['s076/e1481', '宝箱（梅花镖）'],
  ['s076/e1482', '宝箱（吸星锁）'],
  ['s076/e1483', '宝箱（赤蝎粉）'],
  ['s076/e1484', '宝箱（还神丹）'],
  ['s076/e1485', '鬼阴坛的戒刀'],
  ['s077/e1486', '鬼阴坛密道入口'],
  ['s077/e1487', '韩梦慈（守着伤者）'],
  ['s077/e1488', '韩医仙（赶来救人）'],
  ['s077/e1489', '韩医仙的随行者（中间）'],
  ['s077/e1490', '韩医仙的随行者（右侧）'],
  ['s077/e1491', '韩医仙的随行者（左侧）'],
  ['s077/e1492', '林月如（救治前倒地）'],
  ['s078/e1496', '密道后山出口'],
  ['s080/e1506', '后山下山口'],
  ['s080/e1507', '后山的绿色小蛇群'],
  ['s080/e1508', '后山的赤色小蛇与五毒巨蛇'],
  ['s080/e1509', '后山的蜥蜴与五毒巨蛇'],
  ['s080/e1510', '后山的绿色小蛇与五毒巨蛇'],
  ['s080/e1511', '后山的血口虫与绿食火蟾'],
  ['s080/e1512', '后山的小土鬼群'],
  ['s080/e1513', '后山的血口虫群'],
  ['s080/e1514', '后山的绿食火蟾与五毒巨蛇'],
  ['s080/e1515', '后山的止血草'],
  ['s080/e1516', '后山的鼠儿果'],
  ['s083/e1572', '盖罗娇（扬州城外）'],
])

function sectionNumber(value: number) {
  const digits = '一二三四五六七八九'
  const tens = Math.floor(value / 10)
  return (
    (tens > 1 ? digits.charAt(tens - 1) : '') + (tens ? '十' : '') + digits.charAt((value % 10) - 1)
  )
}

// 原盘事件号决定对应关系。下层八、十五号石门不在本次命名范围内。
for (const [prefix, floor, first, plate, ordinals] of [
  ['s060/e', '上层', 1129, 1141, [1, 2, 3, 4]],
  ['s065/e', '下层', 1248, 1284, [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 16, 17]],
] as const) {
  for (const n of ordinals) {
    const door = first + 2 * (n - 1)
    const label = `${floor}${sectionNumber(n)}号石门`
    storyEntityLabels.set(prefix + door, label)
    storyEntityLabels.set(prefix + (door + 1), `${label}门槛阻挡`)
    storyEntityLabels.set(prefix + (plate + n - 1), `${label}踏板`)
  }
}

// 浮桥、阻挡区和踏板在原盘中交错排列，不能用实体数组下标推测桥号。
for (const [label, platforms, blockers, plate] of [
  ['血池主路一号浮桥', [993], [994], 995],
  ['血池主路二号浮桥', [1024, 1025], [1026, 1027], 1028],
  ['血池主路三号浮桥', [1014, 1015], [1016, 1017], 1018],
  ['血池主路四号浮桥', [1019, 1020], [1021, 1022], 1023],
  ['血池主路五号浮桥', [1029], [1030], 1031],
  ['骷髅岔路一号浮桥', [1035, 1037, 1038, 1039], [1036, 1040], 1041],
  ['骷髅岔路二号浮桥', [1042, 1044, 1045], [1043], 1046],
] as const) {
  for (const [index, id] of platforms.entries()) {
    const suffix = platforms.length === 1 ? '' : `第${sectionNumber(index + 1)}段`
    storyEntityLabels.set(`s059/e${id}`, label + suffix)
  }
  for (const [index, id] of blockers.entries()) {
    const suffix = blockers.length === 1 ? '' : sectionNumber(index + 1)
    storyEntityLabels.set(`s059/e${id}`, `${label}阻挡区${suffix}`)
  }
  storyEntityLabels.set(`s059/e${plate}`, `${label}踏板`)
}
for (let i = 1; i <= 38; i++) {
  storyEntityLabels.set(`s059/e${1078 + i}`, `血池第${sectionNumber(i)}处气泡`)
}

type Scene = (typeof scenes)[number]
const revisions = new Map(Object.entries(author.nonScript))
const q2SceneMetadata = new Map(Object.entries(oracle.q2.nonScript))
const sourceHashes = new Map(Object.entries(ledger.nonScriptSceneHashes))

test('the PAL index resolves all 294 scene addresses and each revision belongs to one baseline', () => {
  const ids = scenes.map(({ id }) => id)
  expect(ids).toHaveLength(294)
  expect(validateSceneIndex(indexJson).scenes.map(({ id, path }) => ({ id, path }))).toEqual(
    ids.map((id) => ({ id, path: `content/scenes/${id}.json` })),
  )
  expect([...sourceHashes.keys()].sort()).toEqual(ids)
  expect(new Set([...q2SceneMetadata.keys(), ...revisions.keys()]).size).toBe(
    q2SceneMetadata.size + revisions.size,
  )
  for (const id of [...q2SceneMetadata.keys(), ...revisions.keys()])
    expect(sourceHashes.has(id), id).toBe(true)
})
test('hostile victory transitions inherit the project fade and preserve teams and durations', async () => {
  const victoryFades: string[] = []
  expect(manifestJson.hostileVictoryTransition).toBe('fade')
  for (const scene of scenes) {
    for (const entity of scene.entities) {
      const address = `${scene.id}/${entity.id}`
      const hostile = entity.hostile
      if (hostile) {
        expect(hostile, address).not.toHaveProperty('victoryTransition')
        expect(hostile.onVictory.kind, address).toBe('hide')
        if (hostile.onVictory.kind !== 'hide') throw new Error(address)
        victoryFades.push(`${address}|${hostile.enemyTeamId}|${hostile.onVictory.ticks}`)
      }
    }
  }
  // Original event-object trigger joins the team and hide ticks in victory tails 41127/41176/41180.
  expect(victoryFades).toHaveLength(828)
  expect(await hash(victoryFades.sort())).toBe(
    '4da469bc35d56490f65813f71f8741b6e53405a2b80eb9aa3a786452f019f451',
  )
})

// Event-object auto labels L41105, L41114, L41124 and L42409 independently identify the
// periodic chasers. Verify every cadence before projecting the old metadata.
const periodicChases = new Map<string, number>()
function registerChases(moveTicks: number, groups: Record<string, number[]>) {
  for (const [scene, ids] of Object.entries(groups))
    for (const id of ids) periodicChases.set(`${scene}/e${id}`, moveTicks)
}
registerChases(4, {
  s054: [927],
  s060: [1148, 1150, 1152, 1159, 1160, 1161, 1165],
  s061: [1183],
  s063: [1207, 1209, 1211, 1216, 1217],
  s065: [1307, 1312, 1315, 1319, 1321],
  s139: [2348, 2354],
  s147: [2412, 2418, 2420],
  s154: [2498, 2505, 2510],
  s156: [2568],
  s165: [2712, 2717, 2722],
  s166: [2742, 2747, 2752, 2753],
  s167: [2776, 2780, 2783, 2786, 2788, 2792, 2795],
  s168: [2808, 2813],
  s201: [3363, 3365, 3366, 3369, 3370, 3372, 3374, 3376, 3377, 3379, 3380, 3381],
  s212: [3587, 3588, 3589, 3590, 3591, 3593, 3596, 3597, 3599, 3600, 3601, 3602, 3604, 3605],
})
registerChases(3, {
  s101: [1849, 1854, 1858, 1859, 1863, 1864, 1865, 1867],
  s102: [1894, 1895, 1897, 1899, 1900, 1902, 1903],
  s104: [1929, 1931, 1933, 1939, 1940, 1942, 1944, 1946, 1949, 1953, 1954],
})
registerChases(2, {
  s180: [2964, 2967],
  s189: [3166, 3168, 3176, 3183],
})

registerChases(1, {
  s059: [1051, 1057, 1058],
  s060: [1147, 1149, 1153, 1154, 1156, 1157, 1162, 1164],
  s061: [1180, 1181, 1182, 1184, 1185, 1186, 1187, 1188],
  s063: [1208, 1210, 1212, 1213, 1214, 1215],
  s065: [1305, 1308, 1309, 1313, 1316, 1318, 1320],
  s076: [1428, 1429, 1430, 1434, 1435],
  s101: [1853, 1855],
  s102: [1891, 1898, 1901],
  s104: [1934, 1938, 1945, 1951],
  s113: [2118, 2121],
  s148: [2439],
})

const stripStart = new Map(worldStrips.map(({ key, start }) => [key, start]))

function historicalEntity(
  scene: Scene,
  { behaviors: _behaviors, ...entity }: Scene['entities'][number],
): typeof entity {
  const address = `${scene.id}/${entity.id}`
  const statue = scene.id === 's017' ? mazeAshuraStatues.get(entity.id) : undefined
  // A reviewed label may coexist with an animation migration (s041/e682).
  const label = statue?.label ?? storyEntityLabels.get(address)
  if (label) {
    expect(entity.label, address).toBe(label)
    // The cemetery barrier was already named before the handoff audit.
    if (address === 's064/e1219') entity.label = '玉佛珠门禁'
    else delete entity.label
  }
  const start = stripStart.get(`${address}/default`)
  if (start !== undefined) {
    // Verify each phase before projecting the old uniform 100 ms offset.
    const page = entity.pages?.[0]
    if (!page?.animation || entity.pages?.length !== 1) throw new Error(`missing strip ${address}`)
    expect(page.animation.startAtMs, address).toBe(start ? start * 100 : undefined)
    return { ...entity, pages: [{ ...page, animation: { ...page.animation, startAtMs: 100 } }] }
  }
  const moveTicks = periodicChases.get(address)
  if (moveTicks !== undefined) {
    const hostile = entity.hostile
    if (!hostile?.chase) throw new Error(`missing chase at ${address}`)
    const { cadence, ...chase } = hostile.chase
    expect(cadence, address).toEqual(
      moveTicks === 1
        ? { moveTicks, restTicks: 1, holdOnRest: true }
        : { moveTicks, restTicks: moveTicks === 3 ? 6 : 4 },
    )
    entity.hostile = { ...hostile, chase }
  }
  if (address === 's047/e757') {
    const [locked, open] = entity.pages ?? []
    if (!locked || !open || entity.pages?.length !== 2) throw new Error('missing stone gate')
    expect(open.id).toBe('open')
    expect(open.trigger).toBeUndefined()
    expect(open.triggerActivation).toBeUndefined()
    const { animation, ...base } = open
    return {
      ...entity,
      pages: [
        locked,
        { ...base, trigger: 'default', triggerActivation: { on: 'interact', range: 1 }, animation },
      ],
    }
  }
  // L_8271, L_8467, L_8857, L_10708 and L_12820 own these entrances. Restore
  // only old page bindings after asserting they cannot run on arrival.
  if (
    [
      's034/e576',
      's037/e617',
      's037/e618',
      's037/e619',
      's038/e623',
      's038/e624',
      's048/e790',
      's048/e791',
      's048/e792',
      's048/e793',
      's048/e794',
      's077/e1488',
      's077/e1489',
      's077/e1490',
      's077/e1491',
    ].includes(address)
  ) {
    expect(entity.pages, address).toBeUndefined()
    expect(entity.initialPage, address).toBeUndefined()
    return {
      ...entity,
      // L12911 ran only after the doctor switched to his second behavior.
      pages: [
        { id: 'default', label: '默认模式', ...(address !== 's077/e1488' && { auto: 'default' }) },
      ],
      initialPage: 'default',
    }
  }
  // L11248 and L11399 now own these once-only entrances. The courtyard
  // guide can still select the departure walk, never an initial auto step.
  if (
    ['s056/e942', 's058/e960', 's058/e968', 's058/e969', 's058/e970', 's058/e971'].includes(address)
  ) {
    expect(entity.pages, address).toEqual([{ id: 'default', label: '默认模式' }])
    return { ...entity, pages: [{ id: 'default', label: '默认模式', auto: 'default' }] }
  }
  if (address === 's034/e581' || address === 's056/e943') {
    // L_8735 now owns Dongmei's entrance. Only the return runs after control resumes.
    const page = entity.pages?.[0]
    if (!page || entity.pages?.length !== 1) throw new Error('missing Dongmei page')
    expect(page.auto, address).toBeUndefined()
    const { triggerActivation, ...base } = page
    return { ...entity, pages: [{ ...base, auto: 'default', triggerActivation }] }
  }
  if (scene.id === 's036' && ['e604', 'e605', 'e606'].includes(entity.id)) {
    // Original event objects point left before their first 0x14 tick.
    expect(entity.facing, address).toBe('left')
    const { facing: _facing, ...original } = entity
    return original
  }
  if (address === 's004/e84') {
    // Original event object 84 starts facing up (direction 2), before L_1350 advances.
    expect(entity.facing, address).toBe('up')
    const { facing: _facing, ...original } = entity
    return original
  }
  if (scene.id === 's003' && ['e69', 'e72'].includes(entity.id)) {
    expect(entity.initialPage, address).toBe('open')
    expect(entity.pages, address).toEqual([
      {
        id: 'open',
        label: '常开',
        animation: { sprite: 'sprite-54', action: 'open', loop: false },
      },
    ])
    const { initialPage: _page, pages: _pages, ...original } = entity
    return original
  }
  if (!statue) return entity
  expect(entity.facing, address).toBe(statue.facing)
  expect(entity.initialPage, address).toBe('default')
  expect(entity.pages, address).toEqual([
    { id: 'default', label: '完整石像', trigger: 'break-with-hammer' },
  ])
  const { facing: _facing, initialPage: _initialPage, pages: _pages, ...original } = entity
  return original
}

function projectScene(scene: Scene) {
  const withoutScripts = {
    ...scene,
    hooks: undefined,
    entities: scene.entities.map((entity) => historicalEntity(scene, entity)),
  }
  if (scene.id === 's004') {
    const grain = withoutScripts.entities.find((entity) => entity.id === 'e88')
    if (!grain) throw new Error('missing landed-grain entity')
    expect(grain.initialPage).toBe('default')
    expect(grain.pages).toEqual([
      {
        id: 'default',
        label: '歇息',
        animation: { sprite: 'sprite-43', action: 'resting', loop: false },
      },
    ])
    // The independently approved idle page is checked above; every other field
    // still has to match the original non-script snapshot, including this entity.
    withoutScripts.entities = withoutScripts.entities.map((entity) => {
      if (entity.id !== grain.id) return entity
      const { pages: _pages, initialPage: _initialPage, ...original } = entity
      return original
    })
  }
  // GAME-SCRIPT-CORRECTIONS-1: narrow approved author fields, not a scene-wide exemption.
  if (scene.id === 's182') {
    withoutScripts.entities = withoutScripts.entities.map((entity) => {
      if (entity.id !== 'e2984') return entity
      expect(entity.hidden).toBe(true)
      const { hidden: _hidden, ...original } = entity
      return original
    })
  }

  restoreEntries(withoutScripts)
  return withoutScripts
}

function restoreEntries(withoutScripts: ReturnType<typeof projectScene>) {
  const { id } = withoutScripts
  if (id === 's226') {
    const entries = withoutScripts.entries
    if (!entries) throw new Error('missing trial arrivals')
    expect(entries['trial-center-east']).toEqual({
      label: '中央独立区东侧落点',
      pos: { col: 128, row: 59, height: 0 },
    })
    expect(entries['trial-center-west']).toEqual({
      label: '中央独立区西侧落点',
      pos: { col: 119, row: 57, height: 0 },
    })
    const { 'trial-center-east': _east, 'trial-center-west': _west, ...original } = entries
    withoutScripts.entries = original
  }
  if (['s249', 's260', 's285', 's286'].includes(id)) {
    const room = id === 's260' || id === 's286'
    const entryId = room ? 'palace-isolated-room' : 'palace-upper-return'
    const entries = withoutScripts.entries
    if (!entries) throw new Error('missing palace arrivals')
    expect(entries[entryId]).toEqual({
      label: room ? '独立宝箱房入口' : '独立宝箱房返回上层',
      pos: { col: room ? 80 : 82, row: room ? 22 : -5, height: 0 },
    })
    const { [entryId]: _arrival, ...original } = entries
    withoutScripts.entries = original
  }
}

function checkPalaceExit(scene: Scene) {
  expect(scene.entities.find((entity) => entity.id === 'e4841')).toEqual({
    id: 'e4841',
    pos: { col: 63, row: -5, height: 0 },
    sprite: 'sprite-548',
    collide: true,
    hostile: {
      chase: { range: 8, speed: 4 },
      onVictory: { kind: 'hide', ticks: 800 },
      onPlayerFlee: { kind: 'suspend', ticks: 15 },
      enemyTeamId: 'team-267',
    },
  })
  expect(scene.entities.filter((entity) => entity.id === 'palace-isolated-exit')).toEqual([
    {
      id: 'palace-isolated-exit',
      pos: { col: 80, row: 25, height: 0 },
      zone: true,
      pages: [
        {
          id: 'default',
          label: '独立房间出口',
          trigger: 'default',
          triggerActivation: { on: 'touch', range: 1 },
        },
      ],
      initialPage: 'default',
      behaviors: {
        trigger: {
          default: {
            label: '返回地下宫殿上层',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'initial',
              stages: [
                {
                  id: 'initial',
                  body: [
                    {
                      kind: 'loadScene',
                      scene: 's285',
                      entryId: 'palace-upper-return',
                      transition: {
                        kind: 'source',
                        outMs: 600,
                        inMs: 600,
                        color: 'black',
                        evidenceId: 'pal-script-correction-D10',
                      },
                    },
                  ],
                },
              ],
            },
          },
        },
      },
    },
  ])
}

function restoreVillageMusic(scene: Scene, withoutScripts: ReturnType<typeof projectScene>) {
  expect(scene.music).toBeUndefined()
  const tracks = Object.fromEntries(
    Object.entries(scene.hooks?.onEnter?.variants ?? {}).map(([id, hook]) => [
      id,
      hook.flow.stages.flatMap((stage) =>
        stage.body.flatMap((command) => (command.kind === 'playMusic' ? [command.asset] : [])),
      ),
    ]),
  )
  const { id, mapId, ...rest } = withoutScripts
  if (id === 's049') {
    // L11110: after the clinic discussion, keep track 55 instead of
    // briefly starting the village's default track 12 on entry.
    expect(scene.hooks?.onEnter?.initial).toBe('default')
    expect(tracks).toEqual({
      default: ['music.pal.012'],
      'c8-9d186873b205': ['music.pal.055'],
    })
    return { id, mapId, music: 'music.pal.012', ...rest }
  }
  // The early village entry scripts play track 49. On 012 the returning party retains track 8.
  expect(tracks).toEqual({
    default: ['music.pal.049'],
    'legacy-001': ['music.pal.049'],
    'legacy-002': [],
    'legacy-003': [],
  })
  // Restore the sole historical field at its source position for the full-scene digest.
  return { id, mapId, music: 'music.pal.049', ...rest }
}
// Check the new actor and zone captions as ordered (address, label)
// pairs before projecting the imported scene. Pre-existing names remain
// covered by the original complete per-scene hash.
const chapterCaptions = new Map([
  ['s079', 'ae84d283b06fef635f34d3456e92796ab1e51e6b766677909ad577ed8ce86c0f'],
  ['s081', 'e9977a9e9a0e809765268ebb002f2e1df0a560b8384f28d29940f14ffcde87aa'],
  ['s082', '7f7a2c01877b0689a8c15da9517797d9db13f7cef724b6cd0b873f2aa700f6ed'],
  ['s083', 'ece74abb3ac2f6b223573994b4be2e697fd064bc6c37425907624a4fe2adc81c'],
  ['s084', '27f647616915f17019b8fd7433b638e3edfa5955024d8f3a0b1a09e5334cdbd9'],
  ['s085', 'b1be18d1f07af912691bd6f81e6d987cf45723f9c09b98ff19d8fada1ab907c4'],
  ['s086', 'ec5b42577aeb96a98fbe105f15b4f7a0282b82c3db9747e7ca1dfa8a30a1f0f4'],
  ['s087', '77e7baf288f310049592b3cb93b7ac6e9e725d0a21774b76f04e2e51c443fcf9'],
  ['s088', 'ea803f57ab13c304d53ba2bec08d4dda1273b6fc1e8c715fb72b1e5275e28d8c'],
  ['s089', '9019b91dfa00462f9565ead97b46409512886979a55ba115e42f478de83488a6'],
  ['s090', '8f97fa89da6a0c5da28baf34dc76634c9499980e240e2889068fb4bcd3b11995'],
  ['s091', 'c9db8642266b117b64573334e8e15dc134e86bebde99e5f83298d733143bc8b2'],
  ['s092', 'a5bd1998ef922e150a8577f9a46f76f1c31c0e72bf9973e8f866449fe821e330'],
  ['s093', '502a3c023021e9732d7981056a913b8da0fea8c20dc80655c9aab4c7fdda0ec6'],
  ['s094', 'b796268308da3327fa4463d13b6ef15da9620705604436fa34787e127094372c'],
  ['s095', '8dd4076bfe36f61c4c5d49df85d1a35bd2762bb93263774f0004b9e20d8d703d'],
  ['s096', 'fc3c993276024daa42d5ee7410a1c75ea6aaf5e40c5ebbfca293bb0675e6a377'],
  ['s097', '21c9b346f443e649ca8b5065f94dce1e6c7959a567632d6cc1a9dffa23fc0aee'],
  ['s098', 'd3fb75ca311d7260d1e1942cf7e89cb881d4e520d0196d9a1458730525ac2aa2'],
  ['s099', 'b6aa8d224d34225e0aff51bde90bdc54d01bd2c159784bc280519b9234361c2c'],
  ['s101', '2b52f918a7415b3c3539e594c83de198500b2ecd0f94d31300e995f438934930'],
  ['s102', 'a13c1cf03ee365552f9bacc201f8ada5df053e23484e72d316a549a135f881b1'],
  ['s103', '6837b694417863b1af6022999eee22883cae513affe2956dd5fcf3f59e31a4a1'],
  ['s104', '7b443f0cc8fe4ce59e84097621b02c771b8edb5f87e281f9378c854909d24ed5'],
  ['s105', '84973e97191b6cf13a3a91db6c14bd5aff0227731e4e3296777637189f274ae1'],
  ['s106', '85e6d2dbfab8179e72fae2a0bc4905356a4a6a44715d71febf3445097906466d'],
  ['s107', '0dc33c07dab55e16d20594fe0739acc3d2bb943d18b2eb0b1814428d6a46c4be'],
  ['s109', 'a00b53f26afb3b990c506be3e8269f6f4527696ce8f3ba7e5b77e3c96565ad9d'],
  ['s110', '98952356fbe102ffc5555306fd616c6ec60b8689511c2aa57bc0610648fa9795'],
  ['s113', '82c60798ee8840cf2e02c68d0b72fd2897e0485c85504488e603e4bf46a212af'],
])
const earlierNames = new Set([
  'e1518-desk',
  'e1572',
  'e1583',
  'e1584',
  'e1740',
  'e1749',
  'e1750',
  'e1751',
  'e1752',
  'e1753',
  'e1754',
  'e1755',
  'e1756',
  'e1782',
])
async function checkYangzhou(projected: ReturnType<typeof projectScene>) {
  const { id, entities } = projected
  const expected = chapterCaptions.get(id)
  if (expected) {
    const captions = entities.filter((e) => e.label && !earlierNames.has(e.id))
    expect(await hash(captions.map((e) => [`${id}/${e.id}`, e.label])), id).toBe(expected)
    for (const e of captions) delete e.label
  }
  if (id === 's081') {
    // Collect the reward at the desk, without a distant interaction.
    const desk = entities.filter((e) => e.id === 'e1518-desk')
    expect(desk).toStrictEqual([
      {
        id: 'e1518-desk',
        label: '书案前领赏',
        zone: true,
        pos: { col: 115, row: 15, height: 0 },
        initialPage: 'default',
        pages: [
          {
            id: 'default',
            label: '走近书案',
            trigger: 'default',
            triggerActivation: { on: 'touch', range: 2 },
          },
        ],
      },
    ])
    projected.entities = entities.filter((e) => e.id !== 'e1518-desk')
    const official = entities.find((e) => e.id === 'e1518')
    if (!official) throw new Error('missing magistrate')
    const page = { id: 'default', label: '默认模式', trigger: 'default' }
    expect(official.pages).toStrictEqual([page])
    official.pages = [{ ...page, triggerActivation: { on: 'interact', range: 3 } }]
  }
  // L15456 sets the track at the north gate. L21287 and L21512
  // change the battle field but keep that track on both mountain maps.
  if (id === 's101' || id === 's102') {
    expect(projected.battleMusic).toBe('music.pal.041')
    if (id === 's101') projected.battleMusic = 'music.pal.045'
    else delete projected.battleMusic
  }
  if (id === 's092') {
    // The roof encounter (L13837) sets the ordinary battle track before the well opens.
    expect(projected.battleMusic).toBe('music.pal.048')
    delete projected.battleMusic
  }
  if (id === 's093') {
    const host = entities.find((e) => e.id === 'e1739')
    const animal = entities.find((e) => e.id === 'e1757')
    if (!host || !animal) throw new Error('missing inn actors')
    const page = { id: 'default', label: '默认模式', trigger: 'default' }
    const talk = { on: 'interact', range: 2 } as const
    const touch = { on: 'touch', range: 1 } as const
    expect(host.pages).toStrictEqual([{ ...page, triggerActivation: talk }])
    host.pages = [{ ...page, auto: 'default', triggerActivation: talk }]
    expect(animal.pages).toStrictEqual([{ ...page, triggerActivation: touch, auto: 'resting' }])
    animal.pages = [{ ...page, triggerActivation: touch }]
  }
}

// The historical ledger, Q2 data and reviewed non-script revisions are
// immutable inputs. An edited scene can never opt itself out of comparison.
test.each(
  scenes,
)('non-script definitions preserve the source and approved author edits in $id', async (scene) => {
  if (scene.id === 's286') checkPalaceExit(scene)
  const projected = structuredClone(projectScene(scene))
  await checkYangzhou(projected)
  if (scene.id === 's286')
    projected.entities = projected.entities.filter((e) => e.id !== 'palace-isolated-exit')
  // L11105 and L12931 set only the battlefield. Both exits to the
  // mountain lead to L12653, which selects 037 on the way back.
  if (scene.id === 's055') {
    expect(projected.battleMusic).toBe('music.pal.040')
    delete projected.battleMusic
  }
  if (scene.id === 's070') {
    expect(projected.battleMusic).toBe('music.pal.037')
    expect(projected.battleMusicStage).toEqual({
      entity: 'e1379',
      alsoOnTeleport: { hook: 'default', stage: 'initial' },
      behavior: 'default',
      stage: 'initial',
      otherwise: 'music.pal.040',
    })
    delete projected.battleMusic
    delete projected.battleMusicStage
  }
  if (scene.id === 's080') {
    // L12935 sets field 13 only. Ordinary encounters keep the exit track.
    expect(projected.battleMusic).toBe('music.pal.040')
    projected.battleMusic = 'music.pal.039'
  }
  if (scene.id === 's064') {
    // The party enters the cemetery carrying the current Blackwater battle track.
    expect(projected.battleMusic).toBe('music.pal.040')
    delete projected.battleMusic
    // L_11989 replaces the barrier with L_11864 on the same landing.
    // Prove the new contact is a single dormant zone before projecting the historical scene.
    expect(projected.entities.filter((e) => e.id === 'tomb-stairs')).toEqual([
      {
        id: 'tomb-stairs',
        label: '将军冢入口石阶',
        pos: { col: 34, row: -1, height: 0 },
        zone: true,
        hidden: true,
        pages: [
          {
            id: 'default',
            label: '默认模式',
            trigger: 'default',
            triggerActivation: { on: 'touch', range: 1 },
          },
        ],
        initialPage: 'default',
      },
    ])
    projected.entities = projected.entities.filter((e) => e.id !== 'tomb-stairs')
  }
  if (scene.id === 's059') {
    // L12160 selects 45. The boss selects 44 for itself, then L12412
    // changes ordinary encounters to 39 once its trigger has committed.
    expect(projected.battleMusicStage).toEqual({
      entity: 'e1048',
      behavior: 'default',
      stage: 'initial',
      otherwise: 'music.pal.045',
    })
    delete projected.battleMusicStage
  }
  if (scene.id === 's041') {
    // The original switches to 040 only after L_9493. Keep checking the
    // original track and every other field against the unmodified snapshot.
    expect(projected.battleMusicStage).toEqual({
      entity: 'e671',
      behavior: 'default',
      stage: 'legacy-002',
    })
    delete projected.battleMusicStage
  }
  const record =
    scene.id === 's004' || scene.id === 's049' ? restoreVillageMusic(scene, projected) : projected
  const expected =
    revisions.get(scene.id) ?? q2SceneMetadata.get(scene.id) ?? sourceHashes.get(scene.id)
  expect(await hash(record), scene.id).toBe(expected)
})

test('only the six ashura statues expose the hammer trigger', () => {
  const maze = scenes.find((scene) => scene.id === 's017')
  const hammerTargets = maze?.entities
    .filter((entity) => entity.behaviors?.trigger?.['break-with-hammer'])
    .map((entity) => entity.id)
  expect(hammerTargets).toEqual([...mazeAshuraStatues.keys()])
})
