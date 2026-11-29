# 当前进度

## 已完成

- 2026-11-29：完成“3.3–3.8 批次开发、审查与修复”，小学数学 195 个知识点全部完成。
  - 范围：8 个任务分支（`dev/phase3-lesson-measure`、`shapes-1`、`shapes-2`、`statistics`、`fraction-apply-1`、`fraction-apply-2`、`solids`、`review`）共 120 个知识点，由 antigravity 分工开发后合入 `develop`（课程目录的 3 处机械冲突已统一为只写 id）。
  - 维护人审查：四项检查全通过；120 个知识点 `check:lessons` 全部通过；逐个查看三种宽度截图，发现并在 `dev/phase3-lesson-fixes` 修复以下问题：
    - 零件与引擎：分数条/分数圆细分后涂色面积缩小（`take` 改为按原份数计）；文字上标前出现空隙（text、label、table 等共用的 `RichLine`）；钱币移入盘子时纸币和硬币叠在一起（按实际宽度依次排开）。
    - 内容错误：`cuboid-features` 正方体标注、`decimal-point-move` 算式不跟着变、`rect-perimeter` 正方形算式、`line-chart-single` 两段同为最快、`proper-improper` 数轴点不动、`compare-size-weight` 天平空盘、`parallel-perpendicular` 垂线不与直线相交、`angle-measure-1` 量角器未对准顶点、`ratio-meaning` 字幕露出标记、`sector-intro` 提示把“周角”写成“圆周角”。
    - 画面：`money-shopping-1`、`observe-directions`、`route-description` 的重叠。
    - 规格：复习知识点 `related` 改为关联 3.3–3.7 新知识点；30 句超长讲解缩短到约 30 字以内；18 个原先不能换题的知识点改为参数化并配 2–4 组预设（`fraction-mixed`、`elapsed-days`、`sub-div-properties`、`fraction-divide`、`sector-intro`、`decimal-meaning`、`composite-area`、`average-apply`、`bar-chart`、`pie-chart`、`line-chart-single`、`line-chart-double`、`mixed-apply`、`simplify-common-denominator`、`fair-game`、`possibility-certain`、`perimeter-on-grid`、`rotation-90`）。
  - 文档同步：《小学数学知识点开发文档》2.4 节与第 3 节 ✅、`packages/content/lessons/README.md` 已上线清单、《教学平台方案》0.3 节。

- 2026-11-27：完成“3.2 批次（乘除与竖式）收尾与发布”。
  - 范围覆盖《小学数学知识点开发文档》第 3 节中 3.2 批次的 15 个知识点：二年级 `times-table-2-5`、`times-table-6-9`、`times-table-map`、`remainder-column`，三年级 `mult-column-1`、`div-column-1`、`div-column-zero`，四年级 `mult-3x2`、`div-2digit`、`div-adjust`、`mult-laws`、`decimal-add-sub`，五年级 `decimal-times-int`、`decimal-div-decimal`、`quotient-round-repeating`。
  - 走查方式：全部 15 个知识点通过 `pnpm check:lessons` Playwright 自动走查，并在 1280（电脑）、820（iPad）、390（手机）三种宽度下截图核对“看一看 / 跟着做 / 自己做”（含“自己做”最小/最大参数边界与预设切换），补充核查深色黑板主题可读性、右下角 50×50 菜单避让与提问前遮盖情况。
  - 修复问题：
    - `columncalc` 零件修复：小数除数移位前补齐小数位并淡化所有前导 0（如 `0.6`、`0.85`）；支持显式 `decimals` 截断位数（`quotient-round-repeating` 除到第 4 位小数）；加大减法退位点与借位小字间距；支持 `{a % 10 == 0}` 传入 `trimZeros: 1`；整数商（如 `12.6 ÷ 0.18 = 70`）不渲染多余商小数点，并补充对应单元测试（40 项全过）。
    - 知识点与脚本修复：`decimal-times-int` 缩小格子并右移提示避免格字重叠；`decimal-div-decimal` 左移竖式拉开右侧横式间距；`mult-3x2` 第 4 步将 `calc.show: 99` 后移至 `ask` 之后避免提前露答案；`mult-column-1`、`div-column-1`、`div-column-zero`、`div-2digit` 末步“得数”移除多余提问与 `try`，并同步对应年级 C 脚本开发手册。
  - 全部 15 个知识点状态由 `reviewed` 更新为 `published`，同步更新《小学数学知识点开发文档》（2.4 节与第 3 节 ✅）、`packages/content/lessons/README.md` 及《教学平台方案》0.3 节。
  - 质量检查：`pnpm content:check`、`pnpm lint`、`pnpm test`、`pnpm build` 全量通过。
  - 维护人复核：重跑上述四项检查与 15 个知识点的 `check:lessons`（15/15 通过）并抽查截图后，合入 `develop`，并于 2026-11-27 合并到 `main` 上线。

- 2026-11-20：完成“3.1 批次收尾与发布”。
  - 范围覆盖《小学数学知识点开发文档》第 3 节中 3.1 批次的 37 个知识点及“随时”批次的 23 个知识点，共计 60 个知识点。
  - 逐个执行 Playwright 自动课程走查（`check:lessons`）与静态几何/交互自校，在 1280（电脑）、820（iPad）、390（手机）三种宽度下走通“看一看 / 跟着做 / 自己做”（自己做覆盖最小/最大参数边界探索）。
  - 重点检查项全部通过：提问前不提前出现答案（blank 正确遮盖）、零件与文字无异常重叠、右下角 50×50 菜单区域无遮挡（微调 `fraction-compare` 分数条坐标至安全范围）、深色主题文字与线条清晰可见。
  - 全部 60 个知识点状态由 `reviewed` 更新为 `published`。
  - 文档同步：《小学数学知识点开发文档》第 3 节对应行添加 ✅ 标记；`packages/content/lessons/README.md` 补充已上线知识点清单；《教学平台方案》0.3 节记录 3.1 完成进展。
  - 质量检查：`pnpm content:check`、`pnpm lint`、`pnpm test`、`pnpm build` 全量通过。

## 计划与检查点

- 科学：2026-11-29 完成规划，见《小学科学知识点开发文档》。按教科版单元共 99 个知识点（已上线 4 个，新增 95 个），分 S0 基础（目录骨架、素材）、S1 物质与能量（24）、S2 力与运动和机械（15）、S3 电与磁（8）、S4 生命科学（24）、S5 地球与宇宙（17）及随时（7）。需要新做 13 个零件（声波、光线、热传递、力的箭头、弹簧、摆、杠杆、滑轮、磁铁、日地月运动、剖面图、循环图、食物网）并扩展 particles 和电路零件。
- 检查点：3.3–3.8 上线后让孩子实际体验一周，收集动手方式与讲解深度反馈（3.1 后的检查点也一并补上）。
- “自己做”能换题：27 个原先只有固定一道题的知识点已全部参数化并配 2–4 组预设（2026-11-29 补完最后 9 个：`gcf`、`axis-symmetry`、`rotation-intro`、`route-description`、`tangram`、`cuboid-net`、`observe-reconstruct`、`possibility-size`、`inverse-proportion`，逐组预设截图核对）。

## 待办

- 3.3–3.8 批次已于 2026-11-29 合并到 `main` 上线；下一步是孩子试用和反馈。
