# 当前进度

## 已完成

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

- 3.1 批次完成后的检查点验证（让孩子实际体验一周，收集新动手方式与讲解深度反馈）尚未记录结果，建议在大批量开发 3.3 之后的批次前补上。
- 剩余 3.3–3.8 共 120 个知识点（其中 21 个已有草稿），所需零件均已在 `develop`，拆成 8 个任务分波并行：
  - 第一波：A 3.3 常见的量（`dev/phase3-lesson-measure`，20）、B 3.4 一至四年级（`dev/phase3-lesson-shapes-1`，23）、C 3.4 五六年级（`dev/phase3-lesson-shapes-2`，13）、D 3.5 统计与概率（`dev/phase3-lesson-statistics`，16）。
  - 第二波：E 3.6 三至五年级（`dev/phase3-lesson-fraction-apply-1`，15）、F 3.6 六年级（`dev/phase3-lesson-fraction-apply-2`，10）、G 3.7 立体图形（`dev/phase3-lesson-solids`，13）。
  - 最后：H 3.8 收尾与总复习（`dev/phase3-lesson-review`，10），等前面全部合入 `develop` 后再做。
- 各任务分支做完即单独验收、合入 `develop`；共享文档（本文件、《教学平台方案》、《小学数学知识点开发文档》、`packages/content/lessons/README.md`）由维护人在合并时统一更新。每个批次验收完后视情况把 `develop` 合到 `main` 上线。

## 待办

- 启动第一波任务 A–D。
