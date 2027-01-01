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
  ['s145/e2398', '赵灵儿（困在塔底）'],
  ['s151/e2467', '天鬼皇（逃出锁妖塔）'],
  ['s152/e2475', '入水处的水流'],
  ['s153/e2476', '林月如（面对群妖）'],
  ['s153/e2489', '书中仙（指点破塔之法）'],
  ['s169/e2849', '姥姥（仙灵岛回忆）'],
  ['s169/e2850', '赵灵儿（为逍遥求情）'],
  ['s169/e2851', '赵灵儿（清晨告别）'],
  ['s170/e2852', '赵灵儿（寻找衣裳）'],
  ['s171/e2853', '立誓时的剑'],
  ['s173/e2866', '林月如（梦中离去）'],
  ['s173/e2867', '李逍遥（昏睡中）'],
  ['s174/e2868', '圣姑家出门处'],
  ['s174/e2871', '李逍遥（醒来时）'],
  ['s174/e2873', '圣姑（守在逍遥床前）'],
  ['s193/e3330', '擂台挑战者'],
  ['s193/e3331', '擂台上的交手动作'],
  ['s194/e3333', '林月如（换上新衣）'],
  ['s194/e3334', '林家侍女（第一位）'],
  ['s194/e3335', '林家侍女（第二位）'],
  ['s194/e3336', '李逍遥（与月如谈婚事）'],
  ['s195/e3339', '李逍遥（等候灵儿的消息）'],
  ['s195/e3340', '寻人时的油灯'],
  ['s196/e3341', '林月如（拔剑）'],
  ['s196/e3342', '赵灵儿（拔剑回忆）'],
  ['s197/e3345', '林月如（独自叹息）'],
  ['s198/e3346', '李逍遥（相约游山玩水）'],
  ['s198/e3347', '林月如（相约吃到老、玩到老）'],
  ['s199/e3349', '逍遥与灵儿（塔底相拥）'],
  ['s199/e3350', '林月如（约定永不分开）'],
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

// L24891, L24931 and L28624 use separate groups of consecutive event objects.
for (const [scene, first, count, title] of [
  ['s149', 2456, 8, '廊中群妖'],
  ['s151', 2468, 5, '逃出塔的小妖'],
  ['s193', 3318, 12, '擂台看客'],
] as const) {
  for (let i = 0; i < count; i++) {
    storyEntityLabels.set(`${scene}/e${first + i}`, `${title}（第${sectionNumber(i + 1)}位）`)
  }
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

// Guards, maids and dancers already had captions. Check their new roles
// separately and retain the imported names in the full-scene digest.
const revisedCaptions = new Map<string, readonly [string, string]>([
  ['s100/e1812', ['尚书府门卫（报道士离府）', '守卫']],
  ['s108/e1998', ['厢房门旁婢女（谈夫妻）', '婢女']],
  ['s130/e2276', ['怡红院舞女（后排中央）', '交替动作物件']],
  ['s130/e2278', ['怡红院舞女（前排右侧）', '交替动作物件']],
  ['s130/e2280', ['怡红院舞女（前排左侧）', '交替动作物件']],
])

function historicalEntity(
  scene: Scene,
  { behaviors: _behaviors, ...entity }: Scene['entities'][number],
): typeof entity {
  const address = `${scene.id}/${entity.id}`
  const names = revisedCaptions.get(address)
  if (names) {
    expect(entity.label, address).toBe(names[0])
    // The three old dancer captions followed initialPage in the imported record.
    if (scene.id === 's130') delete entity.label
    entity.label = names[1]
  }
  const statue = scene.id === 's017' ? mazeAshuraStatues.get(entity.id) : undefined
  // A reviewed label may coexist with an animation migration (s041/e682).
  const label = statue?.label ?? storyEntityLabels.get(address)
  if (label) {
    expect(entity.label, address).toBe(label)
    // The cemetery barrier was already named before the handoff audit.
    if (address === 's064/e1219') entity.label = '玉佛珠门禁'
    else delete entity.label
  }
  // L28639 alternates frames 2 and 3, then stops on 4. The auto script
  // now owns this sequence. Reconstruct only its former one-shot page.
  if (address === 's193/e3331') {
    const page = { id: 'default', label: '默认模式' }
    expect(entity.pages, address).toStrictEqual([{ ...page, auto: 'default' }])
    const animation = { sprite: 'sprite-242', action: 'pal-auto-v1-0cea4891241e76a8', loop: false }
    return { ...entity, pages: [{ ...page, animation }] }
  }
  const start = stripStart.get(`${address}/default`)
  if (start !== undefined) {
    // Verify each phase before projecting the old uniform 100 ms offset.
    const page = entity.pages?.[0]
    if (!page?.animation || entity.pages?.length !== 1) throw new Error(`missing strip ${address}`)
    // The bridge wheels retain an explicit zero. Earlier strips omit the zero offset.
    const offset = start === 0 && scene.id !== 's156' ? undefined : start * 100
    expect(page.animation.startAtMs, address).toBe(offset)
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
  // The six dancers now share one clock (L17104 and L17140). Only
  // e2275 starts the ensemble. Reconstruct the three old page animations.
  if (['s130/e2275', 's130/e2277', 's130/e2279'].includes(address)) {
    const page = { id: 'default', label: '默认模式' }
    expect(entity.pages, address).toEqual([
      address === 's130/e2275' ? { ...page, auto: 'default' } : page,
    ])
    const animation = { sprite: 'sprite-439', action: 'pal-auto-v1-dc0f05226493868f', loop: true }
    return { ...entity, pages: [{ ...page, animation }] }
  }
  // L23503 first turns Wan'er up. Until then the event object faces right.
  if (address === 's147/e2409') {
    expect(entity.facing).toBe('right')
    entity.facing = 'up'
  }
  // L22538 starts facing up before turning right. L22445 now directs the entrance.
  if (address === 's155/e2517') {
    expect(entity.facing).toBe('up')
    entity.facing = 'right'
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
  // Once-only entrances and flashbacks are owned by the foreground.
  // Restore their old bindings only after asserting the dormant pages are gone.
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
      's139/e2347',
      's140/e2376',
      's140/e2377',
      's140/e2378',
      's141/e2379',
      's141/e2380',
      's142/e2382',
      's142/e2384',
      's147/e2409',
      's148/e2434',
      's155/e2517',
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
    [
      's056/e942',
      's058/e960',
      's058/e968',
      's058/e969',
      's058/e970',
      's058/e971',
      's108/e2003',
      's108/e2004',
      's108/e2006',
      's111/e2074',
      's111/e2075',
      's111/e2076',
      's124/e2206',
      's126/e2220',
      's130/e2276',
      's130/e2278',
      's130/e2280',
      's133/e2316',
    ].includes(address)
  ) {
    expect(entity.pages, address).toEqual([{ id: 'default', label: '默认模式' }])
    return { ...entity, pages: [{ id: 'default', label: '默认模式', auto: 'default' }] }
  }
  // The trigger still works after the actor's entrance is taken over.
  if (['s034/e581', 's056/e943', 's108/e2002', 's131/e2294'].includes(address)) {
    const page = entity.pages?.[0]
    if (!page || entity.pages?.length !== 1) throw new Error(`missing trigger page ${address}`)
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

function restoreArrivalMusic(scene: Scene, withoutScripts: ReturnType<typeof projectScene>) {
  expect(scene.music).toBeUndefined()
  const variants = Object.entries(scene.hooks?.onEnter?.variants ?? {})
  const tracks = Object.fromEntries(
    variants.map(([id, hook]) => [
      id,
      hook.flow.stages.flatMap((stage) =>
        stage.body.flatMap((command) => (command.kind === 'playMusic' ? [command.asset] : [])),
      ),
    ]),
  )
  const { id, mapId, ...rest } = withoutScripts
  if (id === 's114') {
    // L15737, L17192 and L19793 choose different courtyard tracks.
    // The first-visit music must not interrupt subsequent arrivals.
    expect(scene.hooks?.onEnter?.initial).toBe('default')
    const prepared = Object.fromEntries(
      variants.map(([name, hook]) => [
        name,
        hook.flow.stages.flatMap((stage) => stage.entry?.prepare ?? []),
      ]),
    )
    expect(prepared).toEqual({
      default: [{ kind: 'playMusic', asset: 'music.pal.073' }],
      'legacy-001': [{ kind: 'playMusic', asset: 'music.pal.052' }],
      'legacy-002': [
        { kind: 'setScreenWave', level: 2, progression: 0 },
        { kind: 'playMusic', asset: 'music.pal.032' },
      ],
      'legacy-003': [],
    })
    expect(tracks).toEqual({
      default: [],
      'legacy-001': [],
      'legacy-002': [],
      'legacy-003': ['music.pal.032'],
    })
    return { id, mapId, music: 'music.pal.073', ...rest }
  }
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
  ['s100', 'b80a41ae054fb1179d734215c465e6a8e31beb5b26abb7f25780f13174ca1b61'],
  ['s108', '0a3d8b0452065dff76bee8a29c645b00e269432508d34a095bf7d77471c02c78'],
  ['s111', '63c30df61aadccb89e7b298e47be8e36f86e8efb8f143a74e770601e804f55a2'],
  ['s112', 'd012f9a354af921c4397c7f4bf0dd8334552c09580adbd7a1f101b206b0e18c8'],
  ['s114', '9451a76c5cf88c43a858d0786e79408044900170f904acc9c65a7fb4ed4b4f8b'],
  ['s115', 'eae8c048e22c9a138f7f89aeaaaaf6a7df40ff4312349ee040b3154ee3b46590'],
  ['s116', '9ef9d2a83c3377be3436e227a78c8a853a473651bcbf97d428366193a3e056d5'],
  ['s117', '8f83077352970775c2b3d193a7563dcf7e22bdd5dca2a7340a46152dd5d02504'],
  ['s118', '759698c4f4b7d26af39d849a80344184a224f2f273d4f7f4418e95b0b1e85942'],
  ['s119', '16d344f0a066a82dea850b579f988d08ee932e459c571b2a4cb99333f82ba884'],
  ['s120', 'f4dba9100fb9e8fe47d9df2be3087da00b3a2ceb4a0ebbc9a353454b721ec23d'],
  ['s121', '211a2b10774b31cd295e66fa8d976f8086c947212eb6084f2c361d71df22593d'],
  ['s122', '16681466a68f6c196805f8d9efa6c26b3df20f1569e275a59c1d11a76b053a37'],
  ['s123', 'f24d815b0607f4c7f99f5f7f3cc475329f67f3aa518e170257ef663216594ab2'],
  ['s124', '3e7a431c2eca8ed6a80d2052e68f5d120a01d0b2e2020655dd3b945103b845a3'],
  ['s125', '7c401b5e3e48720e091723f586a8f4f4830551c866cf2b75cd538fd4ba80bc75'],
  ['s126', 'f16af5c935ebc5921cc3a19b738db3020bd4dafccc92e37b2d256d0abe357d8f'],
  ['s127', 'ec0b4bd3bdf918145b8b4bb91b3bcbf128921c18a9bba26d31c80c5356784c87'],
  ['s128', 'b1bd0d64bac9e11ea79eb9820b2019b3c42b697bade72d09108bf651b5dceeb8'],
  ['s129', 'c6b7ad07e23c390e984238c17a8b1906ceb6712a90d2c60e14b9ccea93773888'],
  ['s130', '041868c8a8097177473009d6bc4b72749be9bce6a188c928fca21fb8696c4667'],
  ['s131', '9b68c05a3d77c47aaa364c43cc39f5739eb9a0c434077c99dcedca7ecc8eb2a3'],
  ['s132', '08fd1da7bd14872cbc62e5fcf5bbc039996be12a0776611a5f85224ffa940ab7'],
  ['s133', '558b281ddaa6569462e5b265f0523c73f614734cba54fb31fd557508fbe05762'],
  ['s134', '7c64055c25e213b75756caeb9cec304d8cac6c2e06d8808f1840dfc5c1bd5af4'],
  ['s135', '08c8cf7bfdf92972793965048337723f631c89a8cc713a5a12daf435d2dea523'],
  ['s136', '381112126b1f96a4db797d51b699bdfcc94a2aebaa843c004eab72cd1c56c638'],
  ['s137', 'cdfe672ff146c8f9a6f7bcccf316ed6bae2ca72ae74d07436abcec51011989fd'],
  ['s138', '1ce8cf869e2851cb424fada6ceaf2418bf89686fb7d2c78460043259ad5be781'],
  ['s139', 'ff60e7cb9800dfe77a23611842b94415119e55c5daaed8cbeaf94fdb544472f1'],
  ['s140', '07f6aba0d96c2503d75a2f917ce45d4066872500221e7bcf0e7a3dab2e135167'],
  ['s141', 'c52dd9583da01fba61a8feaa7338abf2b785027779ff48099ad9f3cc9a36d5b1'],
  ['s142', '943d145f49611f5f0e0f29d65592513c37a9257e4ac364bc13f3a680af7ee748'],
  ['s143', '3094d3388461e7ca3651e5bfbf557c2e16373ea03702943c3bfcfa687a87d181'],
  ['s144', 'ffa109a5d7cd4fb1394550e7f24be03bada652142364cdf75871872faca656f8'],
  ['s145', '18f10fe9387473cba3c075056e757c306551ed620bb1e238b9994299c42ba605'],
  ['s146', '6d592f65842e25299b535b603c70c4a915337c73e22262c725c06d1971f2b64b'],
  ['s147', 'a792a696343255c008234de6d29bed61c4365cefd54627037fa4af8f878c49c2'],
  ['s148', '881e12941300fcc3bd797732c3192d4c2e8b51da2029a9c42a00d706914f8dc3'],
  ['s150', '8dc74a4fa55eafc944ad74d6831671c0ef9a0dd8d4aa6c10d3a5363f34f7d1bf'],
  ['s152', '9a9984b8955561bb0285060463caf261b13e1526c9557eb55ea6ce78cc29aeff'],
  ['s153', '1accda3bb5ab70b7635f9de3729073baec8c0663ecbf6487ab4d62ee4e58880b'],
  ['s154', '6b63164f45e9e5f502eb9270b9cc14af6fd9555a4d7e46badfca64c01602d3c0'],
  ['s155', '4da89473672baab2dbd25f2aaf4d6c16dcdd038d8c98dc130b652aa01cab8996'],
  ['s156', '44191fb629c6780cc8716b6e5db1a7f57c599d1253430c19dc23b2a8b6802b6e'],
  ['s157', 'a9eb03b03819e32c77dfb051851ecafae0abefadd0605ad85f99d646bfe2f133'],
  ['s158', '16eba5d16165da29527f740fe371ca0e0f37fdb5ac67483e3eab5c8d4dd85e25'],
  ['s159', 'a35d2ac103aa9add86cb3c20d692f2aab0ee8d2406f0eaec4de4c5c355f34673'],
  ['s160', 'cf265f527136bded8b1391329f519af4ad62a42fe2c0246c4b81f56795f755b5'],
  ['s161', 'dac3789c85044a3a8ab5b38f5c2bacfa5abaaa0b240dfea90ba0846754cf3f2b'],
  ['s162', 'a15e6f537d9ef8072d9ea575e35c5c8d73c999d725c0cc2685879a312be7bb79'],
  ['s163', '7975b56ca736ee576a842d02c8ae12ab433750e5e9c535460bba9c90dfecb1e6'],
  ['s165', 'e8c9ec1f04269f77b05e8d5a69f67a470c2af58bfe0dab1957d88efefa955d12'],
  ['s166', '6cb314f8a4cc88041c677a4e9230f918db5e0d00b599ff26dd92abac837fe7be'],
  ['s167', '5670d0e561dcd6ca95b677aa0be335a0cb18d18ecf36b14f6864f2799d42b162'],
  ['s168', '8223f37d20ef430227e0a9068a0fa192a638877a19b0e4d6970c809dab793fd5'],
  ['s174', '27eccc38f9b78a1380c127617b4700e5fc8051d4bfcbc76d05e4d5a5235e77fb'],
  ['s175', 'f7b000081ad24128e175b1bb7de39d15c87897b015fca044bc2219caa654cedc'],
  ['s176', '056531e204e9eb663541ecee311600ae1d84c6531239bfe34b2c9812bba294dd'],
  ['s177', '4f3d4ad11ed266ef224ee18bb4787d95d86f4a08964bce5498577a5ef47a5a25'],
  ['s178', 'bc5503afc017f0ed8f77fc09ff5b330e81f19c7c07de928763e30f8cc6e94f28'],
  ['s179', 'a89b0e0a388da38ad03f547f45166f7799071f055af141fd254b4ea597a65032'],
  ['s180', '7740c20738de4ba021384e2e141302e2824a996ec9cdb80d3e10a26b4e0b376c'],
  ['s181', '12eb17503d798872fb6b874970d67b0d3c583e1f52b8d91b8efc1923ff70ab51'],
  ['s182', '42e63d7f2a99e4bca719195999bb70b6f665c981cb36df739e7688d0be98d8a9'],
  ['s183', '58512c8603ea98c00e489116c87c564dc31053a85a972d3dbde3c2a5fe7b1fd2'],
  ['s184', 'c8a2b83b13be47ad46354779f5b5fd8365d71f860f449028e5b305eb8467024f'],
  ['s185', '13d949bab138c77fb0c7a19222ed5e4f0f74cdfb8e9947ba928b42c8c73e1993'],
  ['s186', '084ceb7e0ec5900ee88e4c5e7754bc8e11c46ed81ffd0923880acf9459d7cc45'],
  ['s187', '54d57486505215430628f62d1c78d4fe91c6e554ed378a1cc15f0455d63e037c'],
  ['s188', 'c3b0bb627fe7a189f2fc12acb20999d05f46beaff0d2bc365838ee887c19d5d9'],
  ['s189', '7adb17d0f6d2ced12db5cf32fd3e747360f93c8dc19eb1edab054b066cdbcdb7'],
  ['s190', '16ff7be3d3818a18589483f940d67673306767d12c156b9ee0839992cbb97851'],
  ['s191', '5412a7f689d825296db78033b39f8e170154255b26b6dfae68c43b64f002fc73'],
  ['s192', '2c8ddd4083bf956f10f407192c74988b77572cfa67b0fbcdf74dacdf2edf3c1a'],
  ['s193', '1d2afedbfc62a001ff8c2a656d563b3922eec8d90380e6d8dae1ba901932b959'],
  ['s195', 'f83771a6b109dd12ba7a8176bd428e33b2604795982f4f566608f2f9980d03ec'],
  ['s196', '8db481b4b2bb54a48fc6e40f5ab25a53987d16240ec0c956b4f49b70ee00e2ad'],
  ['s198', '550500db4ade280649d41c81ac73be3a118ef7ab975c8e8bbb393b2455d71664'],
  ['s201', '88db38b01490af0a7ac1fbfff3af7e8a42a40d0d6fe66762a0ec0db444b1422c'],
  ['s202', 'd7ed7a04d3aed8db62c0f25d7f6330fde76ceb16efa6f4232ef8212a02825bde'],
  ['s205', '6207efd4464e97d8d5c691bdf552c7b1fd7bf43802ac9555cc08bce84e325e96'],
  ['s206', '7073a0dac65d5a6606f17130261249fce29189680ede373d42d9cdc42db4d3ad'],
  ['s207', 'b88fc3beff3ecd4235c82d3cd9f35b10402e157bdb29ad2d472e96b1177d4b72'],
  ['s208', '2836c60ba953a85ce5f3df8c385ac4b15966116b0e3d621a31b4400b87833346'],
  ['s209', 'b358576e95ff2fbda6c33bd810806ce8760779883b90b092ef4063083aa31595'],
  ['s210', 'eddb31352bd3eb341539851268091e17c14b8f7c1f54698d5b1afcd4ea564991'],
  ['s211', '8c88b76a9da57c754cb5554856c4b1d8e7e93808d02a0f2d4b8d7dc845459347'],
  ['s212', '123a6afe50acf3b602d4d8163b0f376495f14830dc316171ff46d6b34a9bd9cd'],
  ['s214', 'e4cf3f22cea8a0a01cd06a52480422c18ac05d4fd2274c0c9d8863a091368a6b'],
])
// Only the labels of these named arrivals changed. Keep the original
// addresses, coordinates, order and every other field in the scene check.
const arrivalCaptions = new Map([
  ['s175', 'd8e36d3f8b7a0aa025865a496acbf81411a84a423ecc78ad73970732552efee2'],
  ['s178', '108b51f38151aa51daaa36dd28ad74d790b2a236d65a88399e4e1d4db2107c0f'],
  ['s179', '7886ac60af760823e6eed4144c848211f6ec801840aa6db1a6cad84b4da73d48'],
  ['s180', 'ed6d30be92b7c306cf0414b1bad00dc6503a7101c6528e1eda3f5f020b9930d1'],
  ['s182', 'd465f08340d93c0b37412f814bdf74f66fd01ef76c4324e75d36460bba221704'],
  ['s189', '9051f6e34491189220ab8884112ad7ca23d4539885e016a1d19ef49ca1475d80'],
  ['s190', '471cfd6be9af8740990d048cadf860cbeb13be29a8e3c1fe99d98f29cfd81109'],
  ['s191', '20f3ae0efa72cd34c198408495e86d5ddb0da21cea3ced51322ccf21de834d55'],
  ['s201', 'ac88a355b3e5dcc763ac897283c399f77b0ddded61253492cf15c5383f39075c'],
  ['s202', '5d6cc0944a603aee81fcf17042f6036b54d787fc749b49752a0d248216f762e4'],
  ['s205', '69913df6592923939d76cffc0c39b5674191dd5c4db18567ad89c17506406d69'],
  ['s206', '637792dc3143bb5712d38b538d9df98fec9f3efd8dc2b5b6531b92a4b185cfba'],
  ['s207', '303121f29bfb15f12645ca5ab3d141d7d38ffad708229da681d8a16e8e6f64f8'],
  ['s208', '918b08ec13160911e4fc49bb9f87bdc45f49772e190f8fd41bea5f14db986778'],
  ['s209', '8e5d6a6125c932f03e51656a29ff4a7c6216952f638e9ce1359df05af01a2bf9'],
  ['s210', '23b9a0cca684ed75ba22f5a41caf9f29497f7255a0c1eae4bc8a2cf4ab3e8e38'],
  ['s211', '196e0e7f66c5b2b547e579ba19ae393feb9c4d40037689d238cc785a40aef1a1'],
  ['s212', '13774aa4fefc58580de42dac4b98791e9d294e2b78c7f08ed5770b62f21b22f9'],
  ['s214', 'b6e1305ff58325ef0faf262bf6436a34eae6ca0ca8533293aa0aac2fd1f7de33'],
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
  'e1812',
  'e1824',
  'e1825',
  'e1838',
  'e1998',
  'e2085',
  'e2219',
  'e2224',
  'e2228',
  'e2276',
  'e2278',
  'e2280',
  'e2292',
  'e2293',
  'e2313',
  'e2319',
  'e2464',
  'e2465',
  'e2875',
])
async function checkChapterMetadata(projected: ReturnType<typeof projectScene>) {
  const { id, entities } = projected
  const arrivals = arrivalCaptions.get(id)
  if (arrivals) {
    const labels = Object.entries(projected.entries ?? {}).filter(
      ([, entry]) => !entry.label?.startsWith('原版落点'),
    )
    expect(await hash(labels.map(([key, entry]) => [key, entry.label])), id).toBe(arrivals)
    for (const [, entry] of labels) {
      const { col, row, height } = entry.pos
      entry.label = `原版落点 (${col}, ${row}, ${height})`
    }
  }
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
  await checkChapterMetadata(projected)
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
  // Forest and mountain encounters use the entry field and track.
  // Dali's cave changes tracks once the guardian encounter has committed.
  if (scene.id === 's185') {
    expect(projected.battleMusic).toBe('music.pal.041')
    projected.battleMusic = 'music.pal.039'
  }
  if (scene.id === 's190') {
    expect(projected.battleFieldId).toBe(47)
    delete projected.battleFieldId
  }
  if (scene.id === 's201') {
    expect(projected.battleMusicStage).toStrictEqual({
      entity: 'e3353',
      behavior: 'default',
      stage: 'initial',
      otherwise: 'music.pal.038',
    })
    delete projected.battleMusicStage
  }
  if (scene.id === 's156') {
    // L22391 selects battlefield 53 on entry to the bridge floor.
    expect(projected.battleFieldId).toBe(53)
    projected.battleFieldId = 40
  }
  if (['s161', 's162', 's163'].includes(scene.id)) {
    expect(projected.battleFieldId).toBe(33)
    expect(projected.battleMusic).toBe('music.pal.038')
    delete projected.battleMusic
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
  const record = ['s004', 's049', 's114'].includes(scene.id)
    ? restoreArrivalMusic(scene, projected)
    : projected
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
