# 场景模板 scene：零件与动作

没有现成模板时，用 `template: scene`：先在 `objects` 里摆好零件，再在每一步的 `do` 里写对零件做什么。完整示例见 [math/g1/make-ten.yaml](./math/g1/make-ten.yaml)。

```yaml
template: scene
stage: { width: 800, height: 450 } # 舞台大小（坐标范围），默认 800 × 450
objects:
  - { id: left, type: counters, count: 9, layout: tenframe, at: [70, 112] }
steps:
  - say: 十格框里有 9 个，还空着 1 格。
    do:
      - highlight: left
```

- 画面只由“第几步 + 步内进度”决定：单步、拖进度条、刷新后回到某一步，看到的画面都一样。
- 每一步的动画时长 = 这一步最后一个动作结束的时间；朗读和动画同时开始，都结束后才进入下一步。
- `pnpm content:check` 会检查零件类型、属性拼写、动作写法、引用的零件是否存在，并指出行号。
- 讲解、零件、动作里都可以用 `{参数名}` 代入 `params` 和 `derived`。整个值就是 `"{a}"` 时保留数字类型，所以 `count: "{a}"`、`take: "{gap}"` 都行。
- 想让孩子换例子：把数字写成参数，用 `derived` 算出拆几个、剩几个、得数，再配 `explore` 和 `presets`（见 make-ten.yaml）。
- **舞台大小、零件默认属性、颜色名、动作默认时长、高亮样式、文字宽度估算都在 `packages/content/site.yaml` 的 `scene` 一节**，改它不用改代码；知识点里写了就用知识点的。

## 零件

零件自带的文字（方向、星期、数位名、单位、月份）放 `labels`，默认值在 `site.yaml`，知识点可以覆盖。

公共属性：`id`（必填）、`type`（必填）、`at: [x, y]`、`hidden: true`（开始时隐藏，用 `show` 让它出现）、`opacity`、`scale`、`rotate`（度）、`color`、`note`（备注，不显示）。

`at` 的含义：**计数块、十格框、方格、表格是左上角，数轴是最左端，其他零件是中心。**

颜色：`blue` `orange` `red` `green` `purple` `yellow` `pink` `brown` `gray` `white` `black`，跟随动画主题的 `ink` `dim` `accent` `line`，或 `#RRGGBB`。

| type                               | 零件                                                                | 属性                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`（别名 `number`、`formula`） | 文字、数字、算式                                                    | `text`、`size`（默认 36）、`weight`；`value` 会替换文字里的 `{value}`（配合“数字递增”）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `fraction`                         | 分数                                                                | `num`、`den`、`size`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `label`                            | 标注框                                                              | `text`、`size`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `counters`                         | 计数块（带边框，粗细和深浅在 `site.yaml` 的 `scene.counterBorder`） | `count`、`layout`（`row` 一排 / `column` 一列 / `grid` 点阵 / `tenframe` 十格框）、`cols`（点阵每行几个）、`shape`（`circle` 圆片 / `square` 方块 / `stick` 小棒）、`size`（格子大小，默认 44）、`capacity`（十格框至少画几格；点阵 `grid` 写了它就画一个能放下这么多个的盘子，平均分用）                                                                                                                                                                                                                                                                                                                                                           |
| `tenframe`                         | 十格框                                                              | 同计数块，默认按十格框排列、`count: 0`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `item-set`                         | 物品组（水果、文具、小动物、图形）                                  | `items`（每项 `asset` 或 `shape`，可选 `color`、`size`、`tags`、`value`、`label`）、`layout`（`row` / `grid` / `pile`，默认 `row`）、`cols`（默认 5）、`size`（格子大小，默认 56）、`gap`（间距，默认 12）、`color`（默认 `blue`）、`show`（连续属性，已出现物品数，小数为淡入淡出进度）、`hiddenItems`（隐藏的序号列表）；`at` 是左上角。子项：`<n>`（第 n 个物品的格子，如 `fruits.1`）。例见 [math/g1/count-to-10.yaml](./math/g1/count-to-10.yaml) |
| `number-bond`                       | 分合图（数的组成、想加算减、一图四式）                              | `whole`（整体）、`parts`（两个部分 `[p, q]`）、`dir`（`down` / `up`，默认 `down`）、`show`（连续属性，0–2，默认 2：0 只有整体，1 分叉线，2 两个部分；线长出，数字淡入）、`size`（字号，默认 44）、`blank`（空框子项列表，如 `[q]`）、`colors`（各数字颜色映射 `{ whole, p, q }`，默认 `{ whole: ink, p: blue, q: orange }`）；`at` 是整体数字的中心。子项：`whole`、`p`、`q`。例见 [math/g1/compose-10.yaml](./math/g1/compose-10.yaml) |
| `place-value`                      | 计数器 / 数位表                                                      | `value`（当前数值，可连续变化）、`places`（最高整数数位 0..8，默认 2 即百位）、`decimals`（小数位数，默认 0）、`style`（`abacus` 计数器 / `chart` 数位表，默认 `abacus`）、`groups`（布尔，true 时标出个级、万级、亿级并粗线分隔，默认 false）、`showDigits`（布尔，abacus 时是否在位名上方写数字，默认 true）、`blank`（挖空的子项名列表）、`labels`（位名与级名文字对象）、`color`（珠子主色，默认 `blue`，与 `orange` 交替）；`at` 是整体中心。子项：`d<k>`（第 k 位那一列，个位 `d0`、十位 `d1`、十分位 `d-1`）、`point`（小数点）。例见 [math/g1/place-value-100.yaml](./math/g1/place-value-100.yaml) |
| `base-ten`                         | 十进制块（小棒和捆、方块和条/片/大正方体）                          | `style`（`stick` 小棒 / `block` 方块，默认 `stick`）、`ones`、`tens`、`hundreds`、`thousands`（各单位个数，连续属性）、`columns`（布尔，默认 `true`，`true` 时按数位分列，`false` 时混排）、`labels`（列下文字，默认 `[个, 十, 百, 千]`）、`unit`（单位大小，默认 16）、`color`（主色，默认 `blue`）；`at` 是左上角。子项：`ones`、`tens`、`hundreds`、`thousands`（各列 box），`tens.<n>`（第 n 捆/条），`ones.<n>`（第 n 根/块）。例见 [math/g1/count-to-100.yaml](./math/g1/count-to-100.yaml) |
| `number-chart`                     | 百数表（数序、找规律、倍数特征、质数筛）                            | `from`（起始数，默认 1）、`to`（结束数，默认 100）、`cols`（每行列数，默认 10）、`cell`（格子边长，默认 38）、`marks`（列表，每项 `{ multiplesOf, color, style: circle / fill / cross, keepSelf }`）、`reveal`（连续属性，0 到组数：整数部分为已完全出现的组数，小数部分为当前组按从小到大出现的比例）、`size`（数字字号，默认 18）；`at` 是左上角。子项：`n.<数>`（`value` 为对应数值）、`row.<n>`、`col.<n>`。例见 [math/g1/order-compare-100.yaml](./math/g1/order-compare-100.yaml) |
| `ruler`                            | 直尺与测量                                                          | `from`（默认 0）、`to`（默认 10）、`unit`（`cm` / `mm` / `m` / `dm` / `km`，默认 `cm`）、`length`（默认 600）、`minor`（默认 10）、`zoomAt`、`zoomScale`（放大镜，`zoomScale > 1` 时在尺上方显示半径 70 局部放大圆形，对准 `zoomAt`）、`objectAsset` / `objectShape`（被测物体，画在尺上方 8px）、`objectFrom`（物体左端刻度，可连续）、`objectLength`（物体长度，刻度单位）、`objectColor`（默认 `orange`）；`at` 是左上角。子项：`tick.<数>`、`object`。把手：`objectFrom`（`drag`，拖动物体）。例见 [math/g2/length-units.yaml](./math/g2/length-units.yaml) |
| `direction`                        | 方向标 / 方位图                                                      | `mode`（`compass` 八方向 / `clock` 几点钟方向 / `bearing` 方位角，默认 `compass`）、`radius`（默认 140）、`pointer`（指针角度，默认 0 向北，顺时针为正）、`showPointer`（默认 true）、`bearing`（方位角度数，bearing 模式下画角弧并标度数）、`targets`（目标列表 `[{ bearing, distance, asset, label }]`）、`scaleBar`（线段比例尺 `{ km, px }`）、`labels`（方向与单位文字对象）；`at` 是中心。子项：`dir.N`…`dir.NW`、`dir.1`…`dir.12`、`target.<n>`。把手：`pointer`（`rotate`，顺时针旋转指针）。例见 [math/g3/directions-8.yaml](./math/g3/directions-8.yaml) |
| `money`                            | 人民币（示意）                                                      | `items`（面值列表，单位元：硬币 `0.01`、`0.02`、`0.05`、`0.1`、`0.5`、`1`；纸币 `'1n'`、`5`、`10`、`20`、`50`、`100`）、`layout`（`row` / `grid` / `pile`，默认 `row`）、`cols`（默认 5）、`size`（整体缩放，默认 1）、`gap`（间距，默认 12）、`show`（连续属性，已出现数量，小数为淡入淡出进度）、`hiddenItems`（隐藏的序号列表）、`labels`（文字对象，默认来自 `site.yaml`）、`colors`（面值颜色映射）；`at` 是左上角。子项：`<n>`（第 n 个钱币，`value` 为面值元）。例见 [math/g1/money-intro.yaml](./math/g1/money-intro.yaml) |
| `balance`                          | 天平 / 秤（托盘天平、跷跷板、台秤）                                  | `kind`（`beam` 托盘天平 / `seesaw` 跷跷板 / `dial` 台秤，默认 `beam`）、`left`、`right`（两边重量，dial 只用 left，连续属性）、`leftItems`、`rightItems`（素材 id 列表，默认 `[]`）、`max`（dial 量程，默认 1000）、`unit`（dial 盘面单位，默认 `克`）、`width`（整体宽，默认 360）、`maxTilt`（最大倾斜角，默认 15）；`at` 是底座中心底边。子项：`left`、`right`（两端托盘或木板端包围盒）。例见 [math/g1/compare-size-weight.yaml](./math/g1/compare-size-weight.yaml) |
| `numberline`                       | 数轴                                                                | `from`、`to`、`step`、`length`（像素）、`labelEvery`、`labels`（`integer` / `decimal` / `fraction` / `time`）、`layers`（多层刻度列表 `[{ labels, step, offset, color }]`）、`zoomFrom`、`zoomTo`、`zoomScale`（放大的局部数轴）、`marks`（标点的数）、`pointer`（指针位置）、`size`。子项：`tick.<值>`、`zoom` |
| `clock`                            | 钟面                                                                | `time`（`"3:30"` 或分钟数）、`radius`、`numbers`、`ticks`、`hands`（`both` / `hour` / `minute`）、`emphasis`（`none` / `hour` / `minute`，突出一根指针）、`seconds`（0–59.999，可连续；写了就画秒针：细线，red，比分针长 10%，尾部有短配重；时间连续变化时秒针由 `seconds` 单独控制）、`hour24`（true 在 12 个数字外圈再画一圈小号数字 13–24，字号 × 0.55，dim 色，24 写在 12 外面） |
| `digital-clock`                    | 电子钟                                                              | `time`（同钟面，可连续变化）、`size`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `fraction-circle`                  | 分数圆                                                              | `parts`（平均分成几份）、`take`（涂色几份）、`radius`、`wholes`（画几个整体，默认 1，横排，间距 = 半径 × 0.3）、`subdivide`（每份再细分几份，默认 1，连续变化时分割线逐渐长出；`take` 始终按原来的份数计，细分后涂色面积不变）。子项：`whole.<n>`、`part.<n>`（整体之间连续编号） |
| `fraction-bar`                     | 分数条                                                              | `parts`、`take`、`width`、`height`、`wholes`（画几个整体，默认 1，竖排，间距 = 高 × 0.4）、`subdivide`（每份再细分几份，默认 1，连续变化时分割线逐渐长出；`take` 始终按原来的份数计，细分后涂色面积不变）。子项：`whole.<n>`、`part.<n>`（整体之间连续编号） |
| `fraction-area`                    | 面积模型（分数乘法、小数乘法）                                      | `rows`、`cols`（正方形横分几行、竖分几列，默认 3、5）、`shadeRows`（连续属性，横着从上往下涂前几行，默认 0）、`shadeCols`（连续属性，竖着从左往右涂前几列，默认 0）、`size`（正方形边长，默认 300）、`color`、`color2`（行涂色与列涂色，默认 `blue`、`orange`，透明度 0.35）、`overlapColor`（重叠区域颜色，默认 `green`，透明度 0.75）、`grid`（布尔，是否画内部格线，默认 `true`）；`at` 是左上角。子项：`cell.<行>.<列>`、`overlap`（当前行列重叠区域）。例见 [math/g5/decimal-times-decimal.yaml](./math/g5/decimal-times-decimal.yaml) |
| `grid`                             | 方格                                                                | `rows`、`cols`、`cell`、`filled`（涂色几格，和 `cells` 二者写一个）、`cells`（指定涂色的格子 `[[行, 列], …]`，从 1 开始，和 `filled` 二者写一个）；子项：`row.<n>`、`col.<n>`、`cell.<行>.<列>`                                                                                                                                                                                                                                                                                                                                                           |
| `coordinate-grid`                  | 方格纸 / 数对格                                                    | `cols`（列数，默认 10）、`rows`（行数，默认 8）、`cell`（每格边长，默认 40）、`labels`（布尔，是否在底部写列号、在左侧写行号，默认 false）、`origin`（`bottom-left` 数对用 / `top-left`，默认 `bottom-left`）、`points`（在格点上画半径 7 实心圆与文本，`[{ at: [列, 行], label, color }]`）、`axisLabels`（`[列轴名, 行轴名]`，可选）、`color`（格线颜色，默认 `line`）；`at` 是左上角。子项：`pt.<列>.<行>`（格点）、`cell.<列>.<行>`（单元格）。例见 [math/g3/route-description.yaml](./math/g3/route-description.yaml) |
| `shape`                            | 几何图形                                                            | `shape`（`rect` / `circle` / `triangle` / `sector`）、`width`、`height`、`radius`、`angle`（扇形角度）、`from`（扇形起始边角度，0 向右逆时针为正，不写则从正上方顺时针）、`fill`（`false` 只画边）、`stroke`                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `line`、`arrow`                    | 线段、箭头                                                          | `from: [x, y]`、`to: [x, y]`、`width`、`dashed`、`draw`（画出多少，0–1）、`ends: [left, right]`（每端 `point` 画实心端点，半径 = 线宽 × 1.5，或 `open` 不画端点；不写默认都不画）、`extend`（0–1，`open` 端向外延长；为 1 时到舞台边缘且边缘 30px 渐隐）                                                                                                                                                                                                                                                       |
| `angle`                            | 角与旋转量度                                                        | `from`（起始边方向，默认 0 水平向右，逆时针为正）、`size`（角的大小 0–360，可连续，默认 60）、`length`（边长，默认 180）、`arc`（是否画角弧，默认 true，半径 36；size=90 时为直角符号、180 为半圆、360 为整圆带箭头）、`label`（角弧旁度数，默认 false）、`rays`（两边末端画射线箭头，默认 false）、`color`（边颜色）、`arcColor`（角弧颜色，默认 accent）、`kindLabel`（角种类标注：锐角、直角、钝角、平角、周角，默认 false）、`labels`（角的种类文字对象）；`at` 是顶点。子项：`vertex`（顶点）、`side1`（起始边）、`side2`（终止边）；把手：`size`（绕顶点拖转）；例见 [math/g2/angle-intro.yaml](./math/g2/angle-intro.yaml) |
| `protractor`                       | 量角器（量角、画角、方向与角度测量）                                | `radius`（半圆半径，默认 180）、`rotate`（绕中心点旋转角度，可连续，默认 0，逆时针为正）、`scale`（`inner` / `outer` / `both`，默认 `both`，显示哪圈刻度数字）、`highlight`（`none` / `inner` / `outer` / 0–180 的度数，默认 `none`：高亮一整圈刻度数字为 accent 色，或从中心向指定刻度画一条 accent 线）；`at` 是中心点（底边 0° 刻度线中点）。子项：`center`（中心点）、`zero.inner`（内圈 0° 左端点）、`zero.outer`（外圈 0° 右端点）；把手：`rotate`（弧最高点外侧 20px 旋转把手）、`at`（整体拖动）。例见 [math/g4/protractor-use.yaml](./math/g4/protractor-use.yaml) |
| `arc`                              | 圆弧、弧形箭头（循环示意图）                                        | `radius`、`start`、`end`（角度，**从正上方起顺时针**，0 在上、90 在右、180 在下；`end` 小于 `start` 则逆时针）、`width`、`dashed`、`draw`（从起点画出多少，0–1，可用 `set` 逐渐画出）、`arrow`（`false` 不画箭头，默认画在终点）；`at` 是圆心。例：5 张图排成圆，相邻两张之间各放一段 `start: 24, end: 48` 这样的弧，见 [science/g3/plant-life.yaml](./science/g3/plant-life.yaml)                                                                                                                                                                                                                                                                  |
| `image`                            | 图片素材                                                            | `asset`（`assets/manifest.yaml` 里的 id）、`width`、`height`；加载失败显示灰色占位                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `circle-cut`                       | 切圆拼图（圆的面积）                                                | `radius`（半径，像素）、`parts`（把圆平均切成几个扇形，1 = 整圆，偶数）、`t`（0–1，0 是围成圆，1 是扇形一上一下交错拼成近似长方形，用 `set` 连续变化）、`color`、`color2`（两种扇形的颜色）；`at` 是圆心（拼好后的一排中心也在这里）。拼好后长 ≈ 圆周长的一半，宽 ≈ 半径                                                                                                                                                                                                                                                                                                                                                                            |
| `circle-draw`                      | 圆规画圆 / 圆的认识                                                  | `radius`（默认 120）、`draw`（0–1 连续，圆规从正右方逆时针画出的比例，默认 1，为 1 时填充 0.15）、`compass`（布尔，是否画圆规，针脚在圆心、笔脚在当前画点，默认 false）、`center`（布尔，画圆心点并写 `labels.center`，默认 true）、`radii`（整数，均匀分布画几条半径，第一条向右，默认 0）、`radiusLabel`（布尔，第一条半径旁写 `labels.r`，默认 false）、`diameter`（布尔，画水平直径并写 `labels.d`，默认 false）、`roll`（0–1 连续，圆在下方水平线上向右滚动圈数比例，起点标红点，滚过距离画 `accent` 粗线并标 `labels.circumference`，默认 0）、`labels`（默认 `{ center: O, r: r, d: d, circumference: 周长 }`）、`color`（默认 `blue`）；`at` 是圆心（`roll > 0` 时为起始圆心，当前圆心右移 `2πr × roll`）。子项：`center`、`radius`、`diameter`。例见 [math/g6/circle-parts.yaml](./math/g6/circle-parts.yaml) |
| `particles`                        | 粒子示意（固态 / 液态 / 气态的小颗粒）                              | `width`、`height`（盒子大小）、`radius`（颗粒半径）、`count`（颗粒个数，默认 36）、`phase`（0 固态、1 液态、2 气态，可以连续变化，用 `set` 改）、`t`（动画时钟，秒；颗粒的抖动游动都是 `t` 的函数，用 `set` + `ease: linear` 让它匀速增大就一直在动）、`color`；`at` 是盒子中心。位置只由 `phase` 和 `t` 决定，暂停、拖进度条、导出都是同一帧                                                                                                                                                                                                                                                                                                       |
| `sun-shadow`                       | 光与影（杆的影子随时间变化）                                        | `time`（一天中的时刻，如 `"9:30"` 或分钟数，可以连续变化）、`latitude`（纬度，默认 35°N）、`declination`（太阳赤纬，默认 0 = 春秋分）、`radius`（俯视图半径）、`pole`（侧视图杆高）、`unit`（俯视图杆高）、`sideWidth`（侧视图宽）、`labels`（俯视图四个方向的字，依次是北、东、南、西）、`color`、`shadowColor`、`sunAsset`（太阳的图片素材 id，默认 `sun`，写不出图时退回圆片；以后可换成别的）、`objectAsset`（把杆换成图片，如 `tree` 小树、以后可以是小兔子；不写就画杆，图片底边中点站在杆脚、高度是杆高）；`at` 是整个图的中心。左边俯视图（北在上）画太阳的方向和影子，右边侧视图（对着太阳看）画太阳的高度和影子，两张图由同一个时间算出来 |
| `battery`                          | 电池                                                                | `width`、`height`、`color`（电池身体的颜色）；横着画，**右端是正极（＋）、左端是负极（－）**，两端的接线点是 `at` 左右各半个宽度；竖着放用 `rotate: 90`（绕中心转，转 90 度后正极在下）                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `bulb`                             | 灯泡                                                                | `radius`（玻璃泡半径）、`lead`（左右引出的接线长度）、`lit`（0 不亮 – 1 全亮，可以连续变化，用 `set` 改）、`color`（亮时的颜色）；灯丝接在左右两个接线点之间，两个接线点是 `at` 左右各 `radius + lead`                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `switch`                           | 开关                                                                | `width`、`on`（0 断开，刀片抬起 – 1 合上，刀片落在右边接线点上，可以连续变化）；两个接线点是 `at` 左右各半个宽度                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `wire`                             | 导线                                                                | `points`（折线的各个点，电流沿这个方向流动）、`breaks`（不画的路段，每项是线上的两个点 `[[x1, y1], [x2, y2]]`：要从电池、灯泡、开关“下面”穿过去的地方，或者导线断开的缺口；用 `set` 改 `breaks` 在动作中途换）、`width`、`flow`（0–1，电流的小圆点显示多少）、`t`（时钟，秒）、`speed`（电流速度，像素/秒）、`spacing`（小圆点间距）、`color`；画在电池等零件前面，零件会盖住导线                                                                                                                                                                                                                                                                   |
| `column-calc`                      | 竖式（乘法、加法、减法、长除法）                                    | `a`、`b`（两个数）、`op`（`×`、`+`、`−` 或 `÷`，也接受 `-` 和 `/`，默认 `×`）、`show`（已经写出多少步，0 起，可以连续变化，用 `set` 逐步显示；超过总步数就是全部写出）、`focus`（`false` 时不标出正在用的数字）、`size`、`accent`、`decimals: [da, db]`（显式指定 a、b 的小数位数，保留末尾 0 如 `[2, 0]` 表示 `2.50`；不写时自动从数字推断）、`trimZeros: true`（乘法简写：因数末尾 0 写在列外，先算非零部分，最后一步补落到积末尾）、`blank`（要孩子填的格子列表，如 `[r2c0]` 或 `[q0, step1.prod]`，所有 op 均支持画成空框）；`at` 是整个竖式的中心。乘法每一步是“乘数的某一位 × 被乘数的某一位”（进位用小数字写在上面），乘数是两位数时最后有相加的几步；小数乘法先按整数算右对齐，最后一小步点小数点，若位数不够在前面补 0（accent 色），末尾 0 呈 dim 色；加法是每一位相加，小数加法小数点对齐、位数不足末尾补灰色小 0、结果末尾 0 呈 dim 色；减法被减数在上、减数在下，右对齐，横线下写差：从个位起每一位一步，够减直接写差，不够减在被减数高一位上方画退位点（实心小圆，accent 色），这一位上方写小号“10 + 原数”提示（accent），再写差；高一位减时用“原数 − 1”（原数字上方写小号新值）；中间是 0 连续退位时 0 变 9（上方写小 9）再向更高位借；小数减法亦对齐小数点并补灰色小 0。除法（长除法）：除号为“厂”字形，左侧除数，横线下被减数，横线上方写商；除数是整数时商的小数点与被除数小数点对齐，除不尽时添 0 继续除（添的 0 呈 dim 色）；除数是小数时第 1 步除数和被除数小数点同时右移相应位数（画弧形移动箭头）；每轮商位有 4 个微步（①商、②乘、③减、④落下下一位并画向下细箭头；最后一轮无④；商中间或末尾为 0 时跳过乘与减微步直接落下或保留差）；支持 `trial: { place, value }` 试商调商（展示初商与初商积后划掉并在上方写出调商后的新商）。子项：乘除加减公共或加减乘 `r<行>c<列>`、`borrow.<列>`；除法子项 `q<列>`（商位，0 为个位）、`dividend.c<列>`、`divisor`、`step<n>.prod`（第 n 轮乘积，1 起，单轮亦可 `step0.prod`）、`step<n>.diff`（第 n 轮差/余数）。导出纯函数 `subtractionSteps(a, b)` 与 `divisionSteps(a, b)`。 |
| `thermometer`                      | 温度计                                                              | `value`（当前温度 ℃，可以连续变化：`count` 动作改的就是它，`set` 也行）、`min`（默认 -20）、`max`（默认 110）、`height`（管长）、`width`（管宽）、`step`（每隔多少画一条刻度）、`labelEvery`（每隔多少写数字）、`color`（玻璃管边框）、`cold`/`hot`（液柱颜色：不高于 `coldAt` 用 `cold`，不低于 `hotAt` 用 `hot`，中间渐变）、`coldAt`（默认 0）、`hotAt`（默认 100）、`showValue`（true 时在球泡下面写“{value} ℃”）；`at` 是整支（管 + 球泡）的中心；默认值在 `site.yaml` 的 `scene.parts.thermometer`                                                                                                                                            |
| `split-calc`                       | 拆分算式图（凑十法、破十法、借十法、平十法）                        | `a`、`op`、`b`（原题）、`split`（拆 `a` 还是 `b`）、`parts`（拆成的两部分）、`first`、`second`（两次合并：`{ join: [a, p], op: +, value: 10 }`，节点名 `a` `b` `p` `q` `m`，`m` 是第一次合并的结果）、`show`（0 原题、1 拆开、2 第一次合并、3 第二次合并、4 写出得数，用 `set` 逐步显示）、`size`、`partColor`、`accent`、`blank`（要孩子答的节点名列表 `[q]`，画成空框，见“题目说到的画出来”）、`colors`（各数字的颜色：`{ a, b, p, q, m, r }`，`r` 是得数，值可以是颜色名，也可以是 `"@零件id"` 跟着那个零件的颜色，那个零件高亮时这个数字也亮）；`at` 是原题那一行的中心                                                                         |
| `polygon`                          | 多边形（几乎全部平面几何）                                          | `points`（顶点坐标列表，封闭图形，可连续变化）、`fill`（默认 true）、`color`（默认 blue）、`sideLabels`（各边外侧文字）、`vertexLabels`（各顶点外侧字母）、`angles`（顶点序号列表，画角弧）、`angleLabels`（对应角弧度数）、`rightAngles`（画直角符号的顶点序号列表）、`heights`（`[{ from, to }]` 作高虚线与垂足直角符号）、`cut`（`[[x1, y1], [x2, y2]]` 剪开线与小剪刀）、`dashed`（虚线轮廓）；没有 `at`（顶点为绝对坐标，写了 `at` 会被作为平移量加到所有顶点上）；子项：`v<n>`（顶点）、`e<n>`（边）、`a<n>`（角）；把手：`v<n>`（拖动顶点变形）；例：`points: [[100, 300], [260, 300], [100, 140]], color: blue` |
| `path`                             | 路径与路线（周长、路线、折线、拉直）                                | `points`（坐标列表，可连续变化）、`closed`（布尔，默认 false，true 时末尾闭合回到起点）、`draw`（0–1，从起点画出的长度比例）、`marker`（`dot` 半径 8 实心圆点 / 素材 id 字符串 / `none`，走在已画部分最前端）、`markerSize`（素材大小，默认 40）、`lengths`（每段中点旁标注文字列表）、`width`（线宽，默认 5）、`color`（默认 `accent`）、`dashed`（布尔，默认 false）；无 `at`（顶点为绝对坐标）；设置 `rotatesPoints: true`；子项：`seg.<n>`（第 n 段线段包围盒）。例见 [math/g3/perimeter-meaning.yaml](./math/g3/perimeter-meaning.yaml) |
| `cube-stack`                       | 小正方体组合                                                        | `cubes`（格坐标列表 `[[x, y, z], …]`）或 `fill`（`[a, b, h]` 铺满）、`unit`（边长，默认 44）、`view`（视角：`iso` / `front` / `left` / `top` 或 0–3 连续值）、`project`（布尔，默认 false，右侧画三视图）、`count`（连续属性，已放下个数，小数为下落过程）、`color`（主色，默认 blue）、`labels`（三视图标题对象）；`at` 是底面前左角。连续属性：`view`、`count`。子项：`cube.<n>`（第 n 个方块在当前视图下的包围盒）、`layer.<z>`（第 z 层包围盒）。例见 [math/g4/observe-cubes.yaml](./math/g4/observe-cubes.yaml) |
| `solid`                            | 立体图形（长方体、正方体、圆柱、圆锥、球）                          | `kind`（`cuboid` / `cube` / `cylinder` / `cone` / `sphere`，默认 `cuboid`）、`a`、`b`、`h`（长宽高单位长度，默认 4、3、2）、`r`（底面半径，默认 2）、`unit`（1 单位长度像素，默认 40）、`view`（-1–1 连续，默认 0.5）、`faces`（各面颜色）、`faceLabels`（各面文字）、`edgeLabels`（棱长文字）、`hiddenEdges`（隐藏棱虚线，默认 true）、`unfold`（展开进度 0–1）、`net`（正方体 11 种展开图类型 1–11）、`water`（装水高度比例 0–1）、`sweep`（旋转扫出进度 0–1）、`cutParts`（圆柱切分份数，偶数，默认 16）、`cutT`（圆柱切拼长方体进度 0–1）、`labels`（面名称对象）；`at` 是底面前下棱的中点。子项：`face.<面名>`、`edge.<1–12>`、`v<1–8>`、`height`。例见 [math/g5/cuboid-features.yaml](./math/g5/cuboid-features.yaml) |
| `expr-steps`                       | 递等式（混合运算、简便运算、连加连减）                              | `expr`（算式文字，自动生成各行）或 `lines`（文字列表，手写每一行，第 2 行起自动在行首加“=”；二者写一个）、`show`（连续属性，已写出行数，小数为下一行淡入进度）、`underline`（布尔，默认 true，在每行先算部分画下划线）、`notes`（文字列表，每行右侧说明，字号 22）、`size`（字号，默认 36）；`at` 是第一行文字基线左端。子项：`line.<n>`（第 n 行包围盒）、`op.<n>`（第一行第 n 个运算符及其两边数的范围）。例见 [math/g1/continuous-add-sub.yaml](./math/g1/continuous-add-sub.yaml) |
| `table`                            | 表格 / 统计表                                                        | `rows`（二维文字数组，支持颜色、`blank`、`frac`、`sup`）、`header`（布尔，默认 `true`，第一行表头加粗底色）、`headerCol`（布尔，默认 `false`，第一列表头加粗底色）、`diagonal`（`[右上文字, 左下文字]`，左上角斜线表头）、`colWidth`（数字或数组，默认 96）、`rowHeight`（数字，默认 48）、`tally`（布尔，默认 `false`，非表头数字格画“正”字）、`show`（连续属性，已出现单元格数，默认 9999）、`tallyShow`（连续属性，正字已写笔画数，默认 9999）、`size`（字号，默认 24）；`at` 是左上角。子项：`cell.<行>.<列>`、`row.<n>`、`col.<n>`。例见 [math/g1/data-collect-1.yaml](./math/g1/data-collect-1.yaml) |
| `calendar`                         | 日历与时间周期（年月日、大月小月、平年闰年、星期排布）               | `year`（整数，默认 2026）、`month`（1–12 或 `'all'`，默认 1；数字为画当月月历，`'all'` 为画 12 个月的天数横条）、`marks`（`[[月, 日], …]`，圈出的日期，默认 `[]`）、`markColor`（默认 `red`）、`weekStart`（`0` 周日开头，`1` 周一开头，默认 0）、`show`（连续属性，`'all'` 模式下已翻出的月数，默认 12）、`cell`（月历单元格大小，默认 48）、`labels`（对象，包含 `weekdays`、`month`、`days`、`title`）；`at` 是左上角。子项：`day.<日>`（月历中的具体日期）、`month.<n>`（全年条中的各个月份行）。例见 [math/g3/year-month-day.yaml](./math/g3/year-month-day.yaml) |
| `chance`                           | 摸球 / 转盘 / 抛硬币（随机现象、可能性大小、游戏公平性）             | `kind`（`bag` 摸球袋 / `spinner` 转盘 / `coin` 抛硬币，默认 `bag`）、`items`（`[{ color, count }]`，袋里各色球个数或转盘各色份数，coin 不用）、`results`（每一次的结果列表，不写或不足时按 `seed` 与权重比例确定性补齐）、`seed`（整数，默认 1，mulberry32 种子）、`draw`（连续属性，默认 0，已摸/转/抛次数，小数部分为当前这一次动画过程）、`tally`（布尔，默认 false，右侧显示各结果累计次数面板）、`size`（整体缩放，默认 1）、`labels`（`{ heads, tails, times }`）；`at` 是主体中心。子项：`color.<颜色名>`（bag 为右侧已摸出该颜色球的包围盒，spinner 为该颜色扇形包围盒）。例见 [math/g5/possibility-certain.yaml](./math/g5/possibility-certain.yaml) |
| `chart`                            | 统计图（象形、单/复式条形、单/复式折线、扇形、坐标图）               | `kind`（`picto` / `bar` / `bar2` / `line` / `line2` / `pie` / `xy`，默认 `bar`）、`categories`（横轴类别文字列表；pie 为各部分名）、`values`（数列表，可连续变化）、`values2`（第二组数据，用于 `bar2`、`line2`）、`xs`（`xy` 模式的横坐标列表）、`names`（`[组1, 组2]` 图例名）、`colors`（颜色列表，默认 `[blue, orange]`；单式写满类别数按类别着色，pie 不写或不足自动按主题主色补齐）、`unit`（每格代表多少，默认 1）、`max`（纵轴最大值，默认自动向上取 `unit` 的整数倍）、`width`、`height`（绘图区大小，默认 480、300）、`legend`（是否画图例，有 `values2` 时默认 `true`）、`average`（是否画平均线，默认 `false`）、`icon`（`picto` 的图标素材 id 或列表，默认 `dot` 实心圆点）、`showValues`（是否标数值，默认 `false`）、`axisNames`（`[横轴名, 纵轴名]`）、`show`（0–1 连续出现进度，默认 1）、`line`（`xy` 是否连线/平滑曲线，默认 `true`）、`labels`（默认 `{ average: 平均 }`）、`blank`（`pie` 遮住指定扇形百分比，如 `[slice.1]`）；`at` 是绘图区左下角（原点）。子项：`bar.<n>`（复式 `bar.1.<n>`、`bar.2.<n>`）、`pt.<n>`（复式 `pt.1.<n>`、`pt.2.<n>`）、`slice.<n>`、`col.<n>`。例见 [math/g1/classify-count.yaml](./math/g1/classify-count.yaml) |
| `track`                            | 行程图（相遇问题、行程与速度和）                                    | `length`（舞台像素长度，默认 600）、`distance`（全程实际距离，默认 500）、`unitText`（距离单位，默认 `米`）、`ends`（两端地名 `[左端, 右端]`，默认 `[甲地, 乙地]`）、`movers`（运动者列表 `[{ from: 0 / 1, speed, asset, color, label }]`，`from: 0` 从左向右、`1` 从右向左，`speed` 为每分钟实际距离，相向两人到达相遇时刻 `distance / (s1 + s2)` 后停在相遇点）、`t`（经过分钟数，可连续变化，默认 0）、`showGap`（默认 `true`，画出各人已走彩色粗线与路程数值，未相遇时中间画虚线并写 `labels.gap`）、`marks`（时刻数列表，默认 `[]`，画各人在该分钟的竖标与 `labels.minute`）、`labels`（默认 `{ gap: '还差 {d} {u}', minute: '第 {n} 分' }`）；`at` 是跑道左端。子项：`mover.<n>`、`gap`。例见 [math/g4/meeting-problem.yaml](./math/g4/meeting-problem.yaml) |
| `tape-diagram`                     | 线段图（倍、和差、分数应用题、工程问题、比、百分数、运算定律）       | `lens`（二维数列表，每行各段相对长度，可连续变化，如 `[[3, 2], [5]]`）、`segLabels`（与 `lens` 同形状二维文字列表，支持颜色标记、`blank`、`frac`、`sup`）、`segColors`（同形状二维颜色列表，默认按 `blue`、`orange`、`green`… 依次取色）、`rowLabels`（每行左侧名称列表，右对齐于 `at.x - 16`）、`unit`（长度 1 对应的像素，默认 60）、`rowGap`（行距，默认 70）、`braces`（花括号列表 `[{ row, from, to, label, side: top / bottom }]`，行号与段序号从 1 开始）、`ticks`（每行等分份数列表，画短竖线）、`reveal`（连续属性，按行按段逐段长出，默认 9999）、`fill`（0–1 连续，第一行工程进度填色，默认 0）、`labelPos`（`above` / `inside`，默认 `above`）；`at` 是第一行线段左端。子项：`seg.<行>.<段>`、`brace.<n>`、`row.<n>`。例见 [math/g3/times-concept.yaml](./math/g3/times-concept.yaml) |

## 子项

零件里可以单独引用的部分叫做**子项**（如方格的某一行、某一列、某一个格子，图表的某一根条形）。

- **写法**：`零件id.子项名`。例如：
  - `myGrid.cell.2.3`（引用 `myGrid` 方格的第 2 行第 3 列）
  - `myGrid.row.1`（引用 `myGrid` 方格的第 1 行）
- **通配符 `*`**：支持在子项名中使用 `*` 匹配多个子项。例如：
  - `myGrid.row.*`（匹配 `myGrid` 的所有行）
  - `myGrid.cell.*`（匹配 `myGrid` 的所有格子）
- **作用**：
  - 高亮子项：在 `highlight` / `unhighlight` 动作中直接写子项名（如 `highlight: myGrid.cell.2.3`，或通配 `highlight: myGrid.row.*`），高亮框会精准框住该子项；支持 `keep: true` 跨步保留。
  - 子项变色：在 `color` 动作中直接写子项名（如 `color: { target: myGrid.row.2, to: red }`），仅改变对应子项的颜色。
  - 做错提示：在 `choose.show` 中可以写子项名（如 `show: [myGrid.row.2]`），孩子做错后高亮对应子项。
  - 动手做点选：在 `tap` 交互中，孩子可以直接点选子项。
- **各零件的子项名**：见上表及后续新零件规格。

## 动作

每个动作写成 `动作名: 参数`。参数只有目标零件时可以简写：`highlight: left`，或一次多个：`highlight: [left, left-num]`。

公共选项：`duration`（时长：`1s`、`500ms` 或秒数）、`delay`（先等一会儿）、`together: true`（和上一个动作同时开始；默认一个接一个）、`ease: linear`（匀速，适合指针转动这类连续变化；默认先快后慢；follow 动作默认匀速）。

| 动作                        | 作用                                                           | 参数                                                          | 默认时长 |
| --------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------- | -------- |
| `show` / `hide`             | 出现 / 隐藏                                                    | `target`                                                      | 0.5s     |
| `highlight` / `unhighlight` | 高亮 / 取消高亮。高亮只在这一步有效，`keep: true` 时一直保留   | `target`（零件 id 或 `id.子项`，支持 `*`）、`keep`、`color`   | 0.4s     |
| `move`                      | 移动。计数块移到另一组计数块时，会飞进它的空位并合并           | `target`、`to`（`[x, y]` 或零件 id）或 `by: [dx, dy]`         | 0.8s     |
| `split`                     | 拆分：从一组计数块末尾拿出几个，成为新的一组                   | `target`、`take`（默认 1）、`as`（新一组的 id）、`offset`     | 0.5s     |
| `merge`                     | 合并：一组计数块飞进另一组                                     | `target`、`into`                                              | 0.8s     |
| `set`                       | 改文字或数值：可以改零件的任意属性，数字、坐标、颜色、数组按元素连续变化 | `target` + 要改的属性，如 `text: 10 + 3 = 13`、`time: "4:00"` | 0.6s     |
| `rotate`                    | 旋转。支持绕指定点旋转：`around: [x, y]` 或子项 `'tri1.v2'`（按动作开始时的位置取）；多边形等顶点定位零件（`rotatesPoints`）直接旋转每个顶点，不改 `rotate` | `target`、`to`（转到多少度）或 `by`、`around`（坐标或子项） | 0.8s     |
| `scale`                     | 缩放                                                           | `target`、`to`（倍数）                                        | 0.5s     |
| `color`                     | 颜色变化                                                       | `target`（零件 id 或 `id.子项`，支持 `*`）、`to`              | 0.5s     |
| `count`                     | 数字递增（文字零件的 `value`）                                 | `target`、`from`、`to`                                        | 1s       |
| `hop`                       | 数轴上跳一跳（画一条弧线，有指针时指针跟着跳）                 | `target`、`from`、`to`、`label`、`color`                       | 0.8s     |
| `wait`                      | 停一会儿                                                       | `wait: 1s`                                                    | 0.5s     |
| `flip`                      | 翻折：沿对称轴翻折                                             | `target`、`axis`（`[[x1, y1], [x2, y2]]`）                    | 0.8s     |
| `follow`                    | 沿路径移动。匀速沿折线移动，零件的 `at` 对准路径点；可同步把路径零件的 `draw` 设为进度 | `target`、`path`（坐标列表如 `[[x1, y1], [x2, y2]]` 或路径零件 id）、`draw`（可选，同步画出的路径零件 id） | 路径总长/100 × 0.6s |

按时间连续变化的例子（钟面分针走一圈）：

```yaml
- set: { target: clock, time: '4:00', duration: 6s, ease: linear }
```

绕点旋转的例子（绕顶点或指定坐标旋转）：

```yaml
# 矩形绕指定坐标转 180°
- rotate: { target: rect1, by: 180, around: [0, 100], duration: 1s }
# 三角形绕自己的第一个顶点转 90°
- rotate: { target: tri1, by: 90, around: 'tri1.v1', duration: 1s }
```

翻折动作（`flip`）说明：
- `axis: [[x1, y1], [x2, y2]]` 是两点确定的对称轴（舞台坐标）。
- 过程参数 $e \in [0, 1]$：$e = 0$ 原样，$e = 0.5$ 垂直于轴方向压扁至 0（贴在轴上），$e = 1$ 完全镜像；实现为变换矩阵：沿轴方向不变，垂直于轴方向缩放 $\cos(\pi e)$。
- 翻折结束后：多边形等顶点零件（`rotatesPoints: true`）直接更新顶点为镜像后的坐标；其他零件记录 `mirrorAxis` 状态并在画面渲染时套用变换矩阵，保证后续步骤画面正确。
- 文字零件（`text`、`label`）翻折后文字会镜像，知识点配置中不要翻折文字（配置检查会报警告）。

## 颜色强对应（数字和图形同色）

算式里的数字和图形里代表它的东西要同色，孩子一眼就能对上（如 4 × 3：4 和蓝色圆点同色，3 和红色虚线行框同色）。

```yaml
objects:
  - { id: r1, type: counters, count: 4, color: blue, at: [40, 70] }
  - { id: mul, type: text, text: '[4](@r1) × [3](red @r3) = 12', at: [600, 190] }
steps:
  - do:
      - highlight: { target: [r1, r2, r3], color: red } # 高亮框的颜色
```

| 写法                           | 含义                                                                        |
| ------------------------------ | --------------------------------------------------------------------------- |
| `[4](blue)`                    | 文字里这几个字写死成蓝色（颜色名、`#RRGGBB`、`ink`/`accent` 都行）          |
| `[4](@r1)`                     | 颜色跟着零件 r1；r1 高亮时，这几个字底下衬一块同色的底，一起亮起来          |
| `[3](red @r3)`                 | 两样都要：写死红色，并且 r3 高亮时一起亮                                    |
| 零件 `color: "@id"`            | 任意零件的颜色跟着另一个零件                                                |
| `highlight: { target, color }` | 高亮框用这个颜色（默认是主题强调色）；高亮只在这一步有效，`keep: true` 保留 |
| split-calc 的 `colors`         | 见零件表                                                                    |
| `[15](blank)`                  | 要孩子答的数：不写字，画成同宽的虚线空框并缓慢闪烁（见下一节）              |
| `[2](sup)`                     | 上标（字号 × 0.6，基线上移），如 `cm[2](sup)`、`r[2](sup)`                   |
| `[3/4](frac)` / `[1 3/4](frac)`| 行内竖排分数、带分数（上下排列带分数线，可与颜色、`@id`、`blank` 组合）      |

用 `[ ]( )` 写在 YAML 的流式写法 `{ … }` 里时，整段文字要加引号。

## 提问点（ask）与不提前给答案

有 `try` 的步骤，**画面不能已经写着答案**。`do` 里写 `- ask: true` 标出“在这里提问”：

- 跟着做、自己做：先放 `ask` 之前的动作（图形先变好），等孩子做；答对后再放 `ask` 之后的动作（文字、数字、得数出现）。
- 看一看、看我做一遍：`ask` 不起作用，整段连着放。
- 不写 `ask` 时，等孩子答的时候这一步的动作一个都不放（画面停在这一步开头）。
- 分数模板（fraction）、钟表模板（clock）有 `try` 的步骤已经自动这样做：图形、钟面先摆好，文字、分数、时间答完再出。

```yaml
- title: 加热融化
  do:
    - show: fire # 先放：火出现，温度计还在 -10 ℃
    - ask: true
    - count: { target: th, from: -10, to: 0, duration: 3s } # 答完再放：升温
  try:
    task: 冰加热到几摄氏度，开始融化成水？
    choose: { answer: 0, options: [0, 10, 100] }
```

## 题目说到的画出来，要孩子答的才不画（blank）

提问（有 `try` + `ask`）时，舞台要把**题目里已经说到的东西画出来**，只把**要孩子答的那一个**空着，答对后再填上。例如问“把 6 拆成 1 和几？”：6 下面的分叉、左边的 1 要画出来，右边画成空框，孩子选对 5 才显示 5。拖动题同理：要拖的结果不画，其他照画。

- **拆分算式图**：`blank: [q]`，节点名列表（`a b p q m r`；r 是得数），这些节点不写数字，画成和数字一样大的虚线圆角空框并缓慢闪烁。`set: { target: calc, blank: [] }` 填上。
- **竖式**：`blank: [r2c0]`，子项名列表（`r<行>c<列>`，如 `r2c0` 差的个位），画成和数字同大小的虚线圆角空框并缓慢闪烁。答对后 `set: { target: calc, blank: [] }` 填上。
- **文字**：`[{rest}](blank)` 画成同宽的空框（可以和颜色一起写：`[15](red blank)`），配合 `set: { target: eq, text: ... }` 填上。
- 空框的线宽、虚线、透明度、闪烁周期在 `site.yaml` 的 `scene.blank`；“减少动态效果”时不闪；导出的静止帧里就是空框。
- 看一看、看我做一遍时 `ask` 不起作用：空框会先出现，随后马上填上。

```yaml
- title: 把小数拆开
  do:
    - set: { target: calc, show: 1, blank: [q], duration: 0.8s } # 画出分叉和左边的 {gap}，右边空着
    - ask: true
    - set: { target: calc, blank: [], duration: 0.5s } # 答对了，右边填上
  try:
    task: 把 {b} 拆成 {gap} 和几？
    choose: { answer: '{rest}', min: 1 }
```

检查每个知识点时问自己：题目里说出的每样东西，提问时舞台上都有了吗？

## 文字宽度、底块与高亮框的间距

算式里颜色标记的底块**每一段单独居中画**，所以一定和数字对齐。文字宽度是估算的（导出和测试都不依赖浏览器排版），各类字符的系数在 `site.yaml` 的 `scene.textMetrics`（数字、拉丁字母、空格、运算符、汉字），按最宽的动画主题字体取值，宁宽勿窄。

底块和虚线高亮框的内间距统一配置在 `scene.highlight`：`padX`、`padY` 是高亮框比零件包围盒外扩多少（横向留得多一些，不压到文字边缘），`markPadX`、`markPadY`、`markRadius` 是底块的内间距和圆角（字号的倍数）。所有零件、所有知识点共用，不在每处单独调。

## 手机上贴合内容（fit）

手机（≤767px）上，舞台的画面范围收到“这个动画所有步骤里所有零件包围盒的并集（含高亮框外扩）”再加边距，宽高比也跟着变，动画在窄屏上尽量放大；电脑、iPad 不变。配置在 `site.yaml` 的 `scene.fit`：`phone`（是否启用）、`margin`（边距）、`topPx`（顶部给左上角“时长 · 第几步”留的高度，像素）、`minRatio`（宽高比下限，内容太高时左右补空）。摆零件时不用管它；但**不要把零件摆在舞台很远的地方**（会把范围撑大）。左上角的“时长 · 第几步”会盖住舞台左上角一小块，别把重要内容放在那里。

## 一个一个分（deal）

```yaml
- deal: { target: pool, into: [pl1, pl2, pl3] } # 分一轮：每组放 1 个
- deal: { target: pool, into: [pl1, pl2, pl3], count: 7 } # 一共分 7 个，轮流放
```

从 `target`（一组计数块）的末尾一次拿一个，依次放进 `into` 的各组（轮流），每个飞一段弧线。默认时长 = 每个 0.45 秒（`site.yaml` 的 `scene.actionSeconds.deal`）× 个数。**余数**：个数不够放满最后一轮时，最后一轮分不满，前几组多 1 个，剩下的留在原处，可以讲“还剩几个，不够再分”。

孩子来做时用多目标拖动：`try: { drag: { from: pool, to: [pl1, pl2, pl3], count: 3, each: 1 } }`（`to` 是列表，`each` 是每个目标最多放几个），`do` 里对应的标准做法就是上面的 `deal`（`target` = `from`，`into` = `to`，顺序相同）。

## 重复（repeat）与算式

零件和动作都可以按次数复制，复制出来的每一份里 `{i}` 是第几份（从 1 开始）；`{…}` 里可以写算式，整个值就是 `"{算式}"` 时保留数字类型。不要嵌套。

### 算式支持的运算与函数

- **四则运算**：`+`、`-`、`*`、`/`、`%`（取余）、括号 `()`。
- **比较运算**：`>`、`<`、`>=`、`<=`、`==`、`!=`（结果为 1 或 0，优先级低于加减）。
- **逻辑运算**：`&&`、`||`、`!`（结果为 1 或 0）。
- **条件运算**：`c ? x : y`（最低优先级，右结合，支持短路）。
- **常用数学函数**：`min(...)`、`max(...)`、`floor(x)`、`ceil(x)`、`round(x)`、`abs(x)`。
- **小学数学扩展函数**：
  - `digit(n, k)`：取数字的第 k 位（`floor(abs(n) / 10^k) % 10`；k = 0 个位，k = 1 十位；k 为负时取小数位，如 `digit(3.45, -1)` = 4）。
  - `len(n)`：整数部分位数（`len(0)` = 1，`len(123)` = 3）。
  - `gcd(a, b)`：最大公因数（非负整数；有 0 时 `gcd(a, 0) = a`）。
  - `lcm(a, b)`：最小公倍数（非负整数；有 0 时 `lcm(a, 0) = 0`）。
  - `isPrime(n)`：质数判断（质数得 1，否则得 0；n < 2 为 0）。
  - `dec(n, k)`：四舍五入保留 k 位小数，返回数字（如 `dec(2.345, 2)` = 2.35）。
  - `pow(a, b)`：整数次幂（如 `pow(2, 3)` = 8）。

```yaml
objects: # 每分一轮，右边多一行减法：12 − 3 = 9、9 − 3 = 6……
  - {
      repeat: '{per}',
      id: 'sub{i}',
      type: text,
      text: '{total - 3 * i + 3} − 3 = {total - 3 * i}',
      at: [600, '{50 + 34 * i}'],
      hidden: true,
    }
steps:
  - do:
      - repeat: '{per - 2}'
        do:
          - deal: { target: pool, into: [pl1, pl2, pl3] }
          - show: 'sub{i + 2}'
```

零件内部的列表也可以按出题参数生成（如 `item-set` 的 `items`、`chart` 的 `values`）：
- 列表元素写 `repeat`：按次数展开，元素内的 `{i}` 从 1 开始，次数为 0 的项会被去掉。
- 数值序列用 `'{range(from, to, step)}'`：返回从 `from` 到 `to`、步长为 `step` 的数字列表（包含两端），只能作为整个属性值使用。

```yaml
- id: fruits
  type: item-set
  items:
    - { repeat: '{a}', asset: apple, tags: { kind: apple } }
    - { repeat: '{b}', asset: pear, tags: { kind: pear } }
- id: bars
  type: chart
  kind: bar
  values: '{range(2, 2 * n, 2)}' # n = 4 时为 [2, 4, 6, 8]
```

## 数字格式与文字函数

讲解和零件文字里用 `{参数}` 代入数字时，引擎会自动消除浮点误差（如 `0.1 + 0.2` 显示为 `0.3`），多余的末尾 0 会去掉（`2.50` 显示为 `2.5`），负号统一使用 `−`（U+2212）。

当需要指定小数位数、汉字读法、时间或条件选词时，可以在 `{}` 最外层使用**文字函数**（文字函数之间可以互相嵌套，但不能和算式混在一起运算，如 `{cn(a) + 1}` 会报错）：

| 函数 | 结果 | 例子 |
|---|---|---|
| `fixed(x, k)` | 保留 k 位小数，**保留**末尾 0 | `{fixed(2.5, 2)}` → `2.50` |
| `cn(n)` | 汉字读法（小学读数规则） | `3005` → 三千零五；`40020` → 四万零二十；`100000000` → 一亿；`1.25` → 一点二五；`−5` → 负五；`0` → 零；`10` → 十；`12` → 十二；`110` → 一百一十 |
| `time(m)` | 分钟数 → `h:mm`（超过 1440 取模） | `{time(185)}` → `3:05` |
| `hm(m)` | 分钟数 → `h 时 mm 分`；整点只写 `h 时` | `{hm(185)}` → `3 时 05 分`；`{hm(180)}` → `3 时` |
| `mixed(a, b)` | 假分数 a/b → 带分数标记 | `{mixed(7, 4)}` → `[1 3/4](frac)`；整除时得整数 `{mixed(8,4)}` → `2`；真分数 → `[3/4](frac)` |
| `sel(c, x, y)` | 条件选文字：c 为真（非 0）得 x，否则得 y；x、y 是用引号括起来的文字（单引号或双引号），也可以是另一个文字函数 | `{sel(a > b, '>', sel(a < b, '<', '='))}`；`{sel(carry, '要进位', '不用进位')}` |

```yaml
steps:
  - say: '一共是 {cn(total)} 元，也就是 {fixed(total, 2)} 元。'
  - say: '经过了 {hm(mins)}（{time(mins)}）。'
  - try:
      choose:
        answer: '{sel(a > b, ">", sel(a < b, "<", "="))}'
        options: ['>', '<', '=']
```

## 讲解与朗读

每一步的 `say` 会显示为字幕，同时由语音合成朗读。

- **`speak`**：当字幕和朗读需要不同时（例如字幕保留算式，而朗读需要特殊的读法），可以在步骤中单独写 `speak`。写了 `speak` 时，播放器朗读 `speak` 的内容，字幕仍显示 `say`。
- **自动读法规整（`readAs`）**：在朗读时，引擎会按 `site.yaml` 中的 `speech.readAs` 规则自动规整发音：
  - 分数：`[1 3/4](frac)` 读作 `1又4分之3`；`[3/4](frac)` 或 `3/4` 读作 `4分之3`；
  - 填空与标记：`[7](blank)` 读作 `几`；颜色标记 `[4](@r1)` 去掉标记只读数字 `4`；
  - 负数与时间：`−5` 读作 `负5`；`15:05` 读作 `15时05分`；
  - 运算符号：`≈` 读作 `约等于`，`×` 读作 `乘`，`÷` 读作 `除以`；
  - 单位：面积单位如 `cm[2](sup)` 读作 `平方厘米`，体积单位如 `cm[3](sup)` 读作 `立方厘米`，长度与质量单位 `km`、`dm`、`cm`、`mm`、`kg`、`g` 自动替换为对应汉字；
  - 百分数与度数：`25%` 读作 `百分之25`，`90°` 读作 `90度`，`π` 读作 `派`。

## 步骤复制与条件

步骤可以按次数复制，也可以根据条件决定是否出现。在步骤上写 `repeat` 或 `when`：

```yaml
steps:
  - repeat: '{len(a)}'           # a 有几位就复制几步
    title: 第 {i} 位
    say: '{digit(a, i - 1)} 加 {digit(b, i - 1)}……'
    do:
      - set: { target: calc, show: '{i}' }
```

- **`repeat`**：整数或 `'{算式}'`。
  - 按次数复制这一步，每份的作用域中包含 `{i}`（从 1 开始）。
  - 步骤里的 `title`、`say`、`do`、`try` 均可代入 `{i}`。
  - `repeat: 0`（或算式结果 ≤ 0）时，这一步消失。
  - 展开后步数不能为 0，且不能超过 `scene.maxSteps`（`site.yaml` 中配置，默认 20 步）。
- **`when`**：条件算式 `'{算式}'`。
  - 结果为 0 时跳过这一步；结果非 0 时保留。
  - 和 `repeat` 同时写时，每份根据其 `{i}` 单独判断；例如 `repeat: '{len(a)}'` 配 `when: '{digit(a, i - 1) > 0}'` 只保留非零位。
  - 算式写错在 `content:check` 时会报错。

## 多选（choose）

`choose.answer` 写成列表就是多选，`options` 最多 6 个：

```yaml
try:
  task: 种子发芽需要哪几个条件？把它们都选出来。
  choose:
    answer: [水分, 空气, 适宜的温度]
    options: [水分, 阳光, 空气, 土壤, 适宜的温度]
```

选对的留着变绿，选错的弹回并给提示；全部选出才算做对、才进入下一步；停下来超过 `site.yaml` 的 `player.handsOn.remindMs` 提示还差几个。

## 动手做（try）

在某一步加 `try`，这一步在“跟着做”“自己做”时由孩子来做；`do` 仍写标准做法（“看一看”时播放、“看我做一遍”、做对后的画面都用它）。示例见 [math/g1/make-ten.yaml](./math/g1/make-ten.yaml) 第 4 步。

```yaml
try:
  task: 把 {gap} 个橙色圆片拖进十格框。 # 轮到孩子时显示并朗读（不超过约 30 字）
  drag: { from: one, to: left, count: '{gap}' } # 把 from 这组计数块拖 count 个到 to 上
  hints: # 做错时依次给出；不写用通用提示
    - 要放进左边的十格框里哦。
    - 看，放到亮起来的十格框里。
```

| 动手方式 | 写法                                                                                           | 做对的条件                                                                                                             |
| -------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `drag`（计数） | `from`（计数块）、`to`（零件，或零件列表）、`count`、`each`（`to` 是列表时每个目标最多放几个） | 拖够 `count` 个到 `to` 上；`do` 里要有把 `from`（或从它拆出来的一组）移动/合并到 `to` 的动作，移过去的个数等于 `count` |
| `drag`（凑数） | `from`（money 或带 value 的 item-set）、`to`（目标零件）、`sum`（目标面值之和） | 柜台里面值之和等于 `sum` 算做对；大于 `sum` 提示“多了，拿回来一些”（不计做错，允许拖回）；停下超过 `remindMs` 提示还差几元；“看我做一遍”按面值从大到小贪心演示 |
| `turn`   | `target`（零件）、`prop`（把手属性，如 `time`）、`answer`（目标值，如 `'3:30'`）、`tolerance`（可选容差）、`step`（可选步长） | 旋转到目标位置，`\|value − answer\| ≤ tolerance` 算做对；松手时吸附到 `step`，偏差在 2 倍容差或步长内提示“快对了”，偏差过大时弹回并做错一次 |
| `sort`   | `from`（item-set 零件）、`by`（分类标签名）、`bins`（`{ 标签值: 筐零件id }`） | 把物品拖进对应的筐中，全部放对算做对；放错弹回并提示“它不属于这一类哦” |
| `place`  | `target`（零件）、`to`（坐标 `[x, y]` 或目标零件 id）、`rotate`（可选目标角度）、`tolerance`（可选容差）、`showGoal`（可选是否画目标虚线轮廓） | 松手时零件锚点到 `to` 的距离 ≤ `placeTolerance` 且角度（取模 360）与 `rotate` 相同算做对；位置对角度不对时停在原处并提示“转一转再放”（不计做错）；位置不对时弹回并做错一次；`do` 里要有对应的 `move`（和 `rotate`）动作 |

**按面值凑数（`drag sum`）**：从钱包（`money`）或物品组（`item-set`）中拖动人民币或带面值的物品到柜台（`to`）凑出指定金额。

```yaml
try:
  task: 付出正好 8 元。
  drag:
    from: wallet
    to: tray
    sum: 8
  hints:
    - 先放一张 5 元。
```

- 柜台里面值之和等于 `sum` 算做对；
- 面值之和大于 `sum` 时提示“多了，拿回来一些”（不计做错，柜台里的钱可以拖回钱包）；
- 停下超过 `remindMs` 且未凑满时提示“还差 n 元”；
- 字幕框任务文字后方实时显示“已付 n 元”；
- “看我做一遍”按面值从大到小贪心取数演示。

**转动把手（`turn`）**：零件上出现旋转或拨动把手（如钟面分针把手），孩子拖动把手转动到目标位置。

```yaml
try:
  task: 把钟面拨到 3:30。
  turn:
    target: clk
    prop: time
    answer: '3:30'
    tolerance: 5
    step: 5
  hints:
    - 拖动分针末端的把手。
    - 分针指到 6 就是 30 分。
```

| 字段        | 含义                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------- |
| `target`    | 目标零件 id，零件的 `handles()` 里必须包含对应的 `prop`                                    |
| `prop`      | 把手控制的属性名（如 `time`）                                                             |
| `answer`    | 目标值，数字或规范格式字符串（如 `'3:30'`），经零件 `normalize` 后在 `[min, max]` 内       |
| `tolerance` | 容差，默认 0。松手时与答案相差不超过此值算做对                                           |
| `step`      | 步长，松手时自动吸附到 `step` 的整数倍                                                   |

- 钟面 `clock` 提供三个把手：分针末端（`prop: time`）、时针末端（`prop: time`，按 1 分钟 = 0.5° 换算）、秒针末端（`prop: seconds`，按 1 秒 = 6° 换算，设置了 `seconds` 属性时提供）。

- 松手时先吸附到 `step` 的整数倍（带平滑动画）；误差在 `tolerance` 内判定做对；在 2 倍容差或 2 倍步长内提示“快对了”（不计做错）；超出则做错一次并弹回本步初始值。
- “看我做一遍”：属性从初始值平滑连续变化到 `answer`。
- `do` 里要有修改该零件对应属性的 `set` 动作（如 `set: { target: clk, time: '3:30', duration: 1s }`）。

**拖到位（`place`）**：拖动零件整体到目标位置；写了 `rotate` 时选中后在零件旁出现旋转把手，拖动把手吸附到 `rotateStep`（默认 45°）整数倍，点一下转一档，键盘 R 键转一档。

```yaml
try:
  task: 把三角形平移到右边，拼成长方形。
  place:
    target: piece
    to: ['{100 + b * 40 + s * 20}', '{300 - h * 20}']
    showGoal: true
  hints:
    - 向右平移，斜边对斜边。
```

| 字段        | 含义                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------- |
| `target`    | 拖动的零件 id                                                                            |
| `to`        | 目标位置，写坐标 `[x, y]`（支持表达式）或目标零件 id                                      |
| `rotate`    | 可选，目标旋转角度（度，支持表达式），取模 360 判定（如 -90 与 270 视为相同）            |
| `tolerance` | 可选容差（像素），默认用 `site.yaml` 的 `scene.tryIt.placeTolerance`（24px）              |
| `showGoal`  | 可选，是否在目标位置显示零件的虚线目标轮廓（`line` 色虚线，开发规范：题目说了放到哪里的才画） |

- 松手判定：零件锚点到 `to` 的距离 ≤ `tolerance` 且角度（模 360）与 `rotate` 相同 → 吸附到目标位置并做对；位置对角度不对 → 停在原处，提示“转一转再放”（不计做错）；位置不对 → 弹回初始位置并做错一次。
- `do` 里要有把 `target` 移动到目标坐标的 `move` 动作；若写了 `rotate`，还要有旋转到该角度的 `rotate`（或 `set: { rotate }`）动作。

**点选答案（`choose`）**：字幕框里出现几个大按钮，孩子点出答案；所有模板（场景、分数、钟表）都能用。

```yaml
try:
  task: 十格框里还空着几格？
  choose: { answer: '{gap}', min: 1, show: [left] }
  hints:
    - 数一数十格框里空着的格子。
```

| 字段        | 含义                                                                             |
| ----------- | -------------------------------------------------------------------------------- |
| `answer`    | 正确答案，数字或文字，可以写参数，如 `'{gap}'`、`'{take}/{parts}'`               |
| `options`   | 选项（2–6 个）。数字答案可以不写：自动生成“答案和离它最近的两个数”，顺序每次打乱 |
| `min`/`max` | 自动生成选项时数字的范围，如钟面最大是 12                                        |
| `show`      | 做错几次后高亮这些零件或子项（零件 id 或 `id.子项`，支持 `*`）                    |

- 画面停在这一步开头：问的内容要能从那时的画面上看出来；这一步的 `do` 是答案揭晓后放的动画和“看我做一遍”。
- 选项少于 2 个、答案不在选项里、文字选项重复，`content:check` 会按每种参数组合报错。

- 做错几次高亮目标、几次自动演示、放下的容差、按下范围，在 `site.yaml` 的 `player.handsOn` 和 `scene.tryIt`。
**点选零件（`tap`）**：在画面上直接点击零件或子项完成任务。

```yaml
try:
  task: 点出从左数第 3 个圆片。
  tap:
    answer: c3
    among: [c1, c2, c3, c4, c5]
  hints:
    - 从左边第一个开始数。
```

或按条件点选：

```yaml
try:
  task: 点出 3 个偶数。
  tap:
    pick: 3
    among: ['chart.n.*']
    valid: '{n % 2 == 0}'
```

| 字段 | 含义 |
| --- | --- |
| `answer` | 正确答案：零件 id 或子项名（如 `c3` 或 `grid1.row.2`），可写参数；写成列表时为多选，要全部点出 |
| `among` | 允许点击的范围（零件 id 或子项名，支持通配符 `*`）；不写时全部子项均可点击 |
| `pick` | 按条件点选时需要点出的个数 |
| `valid` | 按条件点选时的判断算式，如 `'{n % 2 == 0}'`，`{n}` 为子项或零件的数值 |

- 做对的条件：指定答案时点中全部 `answer`；按条件时点中 `pick` 个满足 `valid` 的不同项。
- 点对后显示描边；点错时抖动反馈并计入做错（`miss`），依次给出提示；重复点击已点对的项不计错。
- 逐级引导：做错达到 `targetAfterMisses` 次起答案高亮闪烁，达到 `demoAfterMisses` 次自动“看我做一遍”（依次点亮答案）。
- 键盘操作：通过 Tab 键聚焦子项/零件，按 Enter 或空格键点选。

**分类拖放（`sort`）**：把物品组（`item-set`）里的物品一个个拖进写着分类依据的各个筐（如矩形框、圆形框等零件）。

```yaml
try:
  task: 把水果按颜色放进筐里。
  sort:
    from: items
    by: color
    bins:
      red: binR
      yellow: binY
  hints:
    - 红色的放进左边红色的筐里。
    - 黄色的放进右边黄色的筐里。
```

| 字段 | 含义 |
| --- | --- |
| `from` | 来源物品组零件 id（类型必须为 `item-set`） |
| `by` | 分类所依据的物品标签名（如 `color`、`shape`） |
| `bins` | 分类筐映射字典：`{ 标签值: 筐零件id }` |

- 判定：落点在筐的包围盒内（外扩 `scene.tryIt.dropPadding` 判定）；多个筐嵌套时取包含落点的面积最小的筐。放进正确的筐则留下，并在筐内排成网格；放错则弹回原位并提示“它不属于这一类哦”；全部放完判定做对。
- 筐内网格排布：已放好的物品画在筐里，按筐内顺序排成网格，每行 `floor(筐宽 / 物品格子)` 个，水平和垂直居中。
- “看我做一遍”：按 `bins` 顺序依次将每个分类的物品放入对应的筐中。
- 逐级引导：做错第 `targetAfterMisses` 次起，拖起物品时对应的目标筐高亮亮起。
- 键盘操作：通过方向键或 Tab 聚焦物品，按 Enter 或空格直接放进目标筐。

- 拖到位（`place`）随后加。
