import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildIndex, findEntry, findLesson, highlightParts, searchLessons } from './catalog';
import { generateSchemas, CONTENT_ROOT } from './json-schema';
import { loadContent, sampleLessonCombos, stripRichMarks } from './load';
import { displayText } from '@flow-see/blocks';
import { evalExpr } from '@flow-see/core/params.ts';
import { TEMPLATE_IDS } from '@flow-see/templates';

const roots: string[] = [];
afterEach(() => roots.splice(0).forEach((r) => rmSync(r, { recursive: true, force: true })));

/** 复制一份真实的内容目录，再按需改写文件 */
function sandbox(files: Record<string, string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'flow-see-content-'));
  roots.push(root);
  for (const d of [
    'site.yaml',
    'help.yaml',
    'texts.yaml',
    'style.yaml',
    'examples',
    'curriculum',
    'lessons',
    'assets',
  ])
    cpSync(join(CONTENT_ROOT, d), join(root, d), { recursive: true });
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), text);
  }
  return root;
}

const LESSON = `
id: fraction-intro
title: 认识分数
summary: 把一个整体平均分，取其中的几份
status: published
reviewedAt: 2026-11-10
tags: [分数, 平均分]
recommended: true
template: message
params: { parts: 4, take: 3 }
explore:
  - { param: parts, control: slider, label: 平均分成几份, min: 2, max: 12 }
  - { param: take, control: slider, label: 取其中几份, min: 1, max: "{parts}" }
steps:
  - say: 这是一个完整的饼。
  - say: 把它平均分成 {parts} 份。
keyPoints: [一定要平均分, 分母表示分成几份]
`;

const errors = (root: string, templateIds: readonly string[] = TEMPLATE_IDS) =>
  loadContent(root, { templateIds }).issues.filter((i) => i.level === 'error');

describe('内容配置校验', () => {
  it('仓库里的配置全部通过，且 JSON Schema 是最新的', () => {
    const { bundle, issues } = loadContent(CONTENT_ROOT);
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(bundle?.site.site.name).toBeTruthy();
    for (const [name, json] of Object.entries(generateSchemas()))
      expect(readFileSync(join(CONTENT_ROOT, 'schemas', `${name}.schema.json`), 'utf8')).toBe(json);
  });

  it('site.yaml 类型写错时报错并指出行号', () => {
    const site = readFileSync(join(CONTENT_ROOT, 'site.yaml'), 'utf8').replace(
      /grade: 1\b/,
      'grade: 七',
    );
    const line = site.split('\n').findIndex((l) => l.includes('grade: 七')) + 1;
    const errs = errors(sandbox({ 'site.yaml': site }));
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ file: 'site.yaml', line });
    expect(errs[0].message).toContain('defaults.grade');
  });

  it('site.yaml 缺项时用默认值，未知字段报错；scene、player、explore 必须给全', () => {
    const real = readFileSync(join(CONTENT_ROOT, 'site.yaml'), 'utf8');
    // 去掉 contact 和 learning.continueCount：用默认值
    const trimmed = real
      .replace('name: 动画学堂', 'name: 测试学堂')
      .replace(/contact:[^\n]*\n( {2}[^\n]*\n)+/, '')
      .replace(/ {2}continueCount:[^\n]*\n/, '');
    const { bundle } = loadContent(sandbox({ 'site.yaml': trimmed }));
    expect(bundle?.site.site.name).toBe('测试学堂');
    expect(bundle?.site.contact.email).toBe('');
    expect(bundle?.site.learning.continueCount.desktop).toBe(3);
    expect(errors(sandbox({ 'site.yaml': real + 'colour: red\n' }))[0].message).toContain('colour');
    // 没有默认值的三节：缺了就报错
    expect(
      errors(sandbox({ 'site.yaml': 'site:\n  name: x\n' }))
        .map((e) => e.message)
        .join(),
    ).toMatch(/scene|player|explore/);
  });

  it('默认年级必须存在于 grades.yaml', () => {
    const site = readFileSync(join(CONTENT_ROOT, 'site.yaml'), 'utf8').replace(
      /grade: 1\b/,
      'grade: 9',
    );
    expect(errors(sandbox({ 'site.yaml': site }))[0].message).toContain('defaults.grade');
  });

  it('知识点：引用检查（模板、参数、目录位置）', () => {
    const ok = sandbox({ 'lessons/math/g3/fraction-intro.yaml': LESSON });
    expect(errors(ok)).toEqual([]);

    const bad = LESSON.replace('template: message', 'template: nope')
      .replace('max: "{parts}"', 'max: "{count}"')
      .replace('{parts} 份', '{n} 份');
    const msgs = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': bad })).map(
      (e) => e.message,
    );
    expect(msgs.some((m) => m.includes('模板不存在'))).toBe(true);
    expect(msgs.some((m) => m.includes('不存在的参数：count'))).toBe(true);
    expect(msgs.some((m) => m.includes('{n}'))).toBe(true);

    // 放错年级目录：和课程目录不一致
    const movedRoot = sandbox({ 'lessons/math/g1/fraction-intro.yaml': LESSON });
    rmSync(join(movedRoot, 'lessons/math/g3/fraction-intro.yaml'));
    const moved = errors(movedRoot);
    expect(moved.some((e) => e.message.includes('不一致'))).toBe(true);
  });

  it('派生值、点选例子的检查', () => {
    const withDerived = LESSON.replace(
      'explore:',
      'derived:\n  rest: parts - take\n  bad: parts - nope\n  wrong: 1 +\npresets:\n  - { label: 太多, params: { parts: 99 } }\n  - { label: 没这个参数, params: { zzz: 1 } }\nexplore:',
    );
    const msgs = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': withDerived })).map(
      (e) => e.message,
    );
    expect(msgs.some((m) => m.includes('用到了不存在的参数或派生值：nope'))).toBe(true);
    expect(msgs.some((m) => m.includes('算式写错了'))).toBe(true);
    expect(msgs.some((m) => m.includes('例子“太多”') && m.includes('超出了控件的范围'))).toBe(true);
    expect(msgs.some((m) => m.includes('参数 zzz'))).toBe(true);
  });

  it('E1/E2: 步骤重复与条件检查（展开后步数上限、0 步、算式报错）', () => {
    // 展开后超过 20 步报错
    const over20 = LESSON.replace(
      'steps:\n  - say: 这是一个完整的饼。\n  - say: 把它平均分成 {parts} 份。',
      'steps:\n  - repeat: 25\n    say: 步骤 {i}',
    );
    const msgsOver = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': over20 })).map(
      (e) => e.message,
    );
    expect(msgsOver.some((m) => m.includes('超过了上限 20 步'))).toBe(true);

    // 展开后步数为 0 报错
    const zeroSteps = LESSON.replace(
      'steps:\n  - say: 这是一个完整的饼。\n  - say: 把它平均分成 {parts} 份。',
      'steps:\n  - repeat: 0\n    say: 步骤消失',
    );
    const msgsZero = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': zeroSteps })).map(
      (e) => e.message,
    );
    expect(msgsZero.some((m) => m.includes('展开后步数为 0'))).toBe(true);

    // repeat 算式写错
    const badRepeat = LESSON.replace(
      'steps:\n  - say: 这是一个完整的饼。\n  - say: 把它平均分成 {parts} 份。',
      'steps:\n  - repeat: "1 >+"\n    say: 步骤',
    );
    const msgsBadRepeat = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': badRepeat })).map(
      (e) => e.message,
    );
    expect(msgsBadRepeat.some((m) => m.includes('repeat 算式写错了'))).toBe(true);

    // when 算式写错
    const badWhen = LESSON.replace(
      'steps:\n  - say: 这是一个完整的饼。\n  - say: 把它平均分成 {parts} 份。',
      'steps:\n  - when: "1 >+"\n    say: 步骤',
    );
    const msgsBadWhen = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': badWhen })).map(
      (e) => e.message,
    );
    expect(msgsBadWhen.some((m) => m.includes('when 算式写错了'))).toBe(true);

    // repeat / when 引用不存在的参数
    const badVar = LESSON.replace(
      'steps:\n  - say: 这是一个完整的饼。\n  - say: 把它平均分成 {parts} 份。',
      'steps:\n  - repeat: "{unknown_var}"\n    say: 步骤',
    );
    const msgsBadVar = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': badVar })).map(
      (e) => e.message,
    );
    expect(msgsBadVar.some((m) => m.includes('不存在的参数：unknown_var'))).toBe(true);

    // F2: 文字函数不在最外层（{cn(a) + 1}）时 content:check 报错
    const badTextFunc = LESSON.replace(
      'steps:\n  - say: 这是一个完整的饼。\n  - say: 把它平均分成 {parts} 份。',
      'steps:\n  - say: "{cn(parts) + 1}"',
    );
    const msgsBadFunc = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': badTextFunc })).map(
      (e) => e.message,
    );
    expect(msgsBadFunc.some((m) => m.includes('文字函数只能单独写在 {} 里'))).toBe(true);
  });

  it('F8: 检查覆盖所有分支（when 正反抽样、恒真/恒假报错、超过 20000 报错）', () => {
    // 2. 步骤 when: '{a % 10 + b % 10 >= 10}'：抽样集合里至少有一个使它为真、一个为假的组合
    const carryLesson = `
id: fraction-intro
title: 认识分数
summary: 进位加法演示
status: published
reviewedAt: 2026-11-10
tags: [加法, 进位]
template: message
params: { a: 8, b: 6 }
explore:
  - { param: a, control: slider, label: a, min: 1, max: 99 }
  - { param: b, control: slider, label: b, min: 1, max: 99 }
steps:
  - say: 开始计算。
  - when: "{a % 10 + b % 10 >= 10}"
    say: 个位满十进一。
keyPoints: [个位满十向十位进一, 算得数]
`;
    const checkedVariants: Record<string, unknown>[] = [];
    const root2 = sandbox({ 'lessons/math/g3/fraction-intro.yaml': carryLesson });
    const { issues: issues2 } = loadContent(root2, {
      templateIds: TEMPLATE_IDS,
      checkLesson: (l) => {
        checkedVariants.push(l.params);
        return [];
      },
    });
    expect(issues2.filter((i) => i.level === 'error')).toEqual([]);
    const hasTrue = checkedVariants.some(
      (p) => evalExpr('{a % 10 + b % 10 >= 10}', p) === 1,
    );
    const hasFalse = checkedVariants.some(
      (p) => evalExpr('{a % 10 + b % 10 >= 10}', p) === 0,
    );
    expect(hasTrue).toBe(true);
    expect(hasFalse).toBe(true);

    const directSample = sampleLessonCombos({
      id: 'fraction-intro',
      title: '认识分数',
      summary: '进位加法演示',
      template: 'message',
      params: { a: 8, b: 6 },
      explore: [
        { param: 'a', control: 'slider', label: 'a', min: 1, max: 99 },
        { param: 'b', control: 'slider', label: 'b', min: 1, max: 99 },
      ],
      steps: [
        { say: '开始计算。' },
        { when: '{a % 10 + b % 10 >= 10}', say: '个位满十进一。' },
      ],
      keyPoints: ['个位满十向十位进一', '算得数'],
    });
    expect(
      directSample.combos.some((p) => evalExpr('{a % 10 + b % 10 >= 10}', p) === 1),
    ).toBe(true);
    expect(
      directSample.combos.some((p) => evalExpr('{a % 10 + b % 10 >= 10}', p) === 0),
    ).toBe(true);

    // 3. when: '{a > 100}'（a 最大 99）报“恒为假”
    const alwaysFalse = carryLesson.replace(
      'when: "{a % 10 + b % 10 >= 10}"',
      'when: "{a > 100}"',
    );
    const errsFalse = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': alwaysFalse }));
    expect(
      errsFalse.some(
        (e) =>
          e.message.includes('在所有参数组合下都为假') ||
          e.message.includes('第 2 步的 when 在所有参数组合下都为假'),
      ),
    ).toBe(true);

    // 恒为真报错
    const alwaysTrue = carryLesson.replace(
      'when: "{a % 10 + b % 10 >= 10}"',
      'when: "{a > 0}"',
    );
    const errsTrue = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': alwaysTrue }));
    expect(
      errsTrue.some(
        (e) =>
          e.message.includes('在所有参数组合下都为真') ||
          e.message.includes('第 2 步的 when 在所有参数组合下都为真'),
      ),
    ).toBe(true);

    // 4. 组合超过 20000 报错并给出参数名
    const over20000 = carryLesson.replace(
      'min: 1, max: 99',
      'min: 1, max: 200',
    ).replace(
      'min: 1, max: 99',
      'min: 1, max: 150',
    );
    const errsOver = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': over20000 }));
    expect(
      errsOver.some(
        (e) =>
          e.message.includes('20000') &&
          e.message.includes('a') &&
          e.message.includes('b') &&
          (e.message.includes('缩小') || e.message.includes('范围')),
      ),
    ).toBe(true);
  });

  it('创作示例：引用的元素名、分类、列表都要对得上', () => {
    const ex = (file: string, edit: (s: string) => string) =>
      sandbox({
        [`examples/${file}.yaml`]: edit(
          readFileSync(join(CONTENT_ROOT, `examples/${file}.yaml`), 'utf8'),
        ),
      });
    expect(errors(ex('tcp-handshake', (s) => s))).toEqual([]);
    const msgs = (root: string) => errors(root).map((e) => e.message);
    expect(
      msgs(ex('tcp-handshake', (s) => s.replace('to: 服务器', 'to: 路由器'))).join(),
    ).toContain('“路由器”不在 elements 里');
    expect(
      msgs(ex('tcp-handshake', (s) => s.replace('category: 网络协议', 'category: 其他'))).join(),
    ).toContain('不在 examples/index.yaml 的 categories 里');
    expect(msgs(ex('bubble-sort', (s) => s.replace(/values:.*/, 'values: []'))).join()).toContain(
      'params.values',
    );
  });

  it('已发布的知识点要有校对日期', () => {
    const root = sandbox({
      'lessons/math/g3/fraction-intro.yaml': LESSON.replace('reviewedAt: 2026-11-10\n', ''),
    });
    expect(errors(root)[0]).toMatchObject({ file: 'lessons/math/g3/fraction-intro.yaml' });
  });

  it('素材：文件要存在，开源素材要写许可证', () => {
    const missing = sandbox({
      'assets/manifest.yaml': '- { id: b, file: nope.svg, source: 自绘 }',
    });
    expect(errors(missing)[0].message).toContain('nope.svg');

    const root = sandbox({
      'assets/manifest.yaml': [
        '- { id: a, file: brand/logo.svg, source: 自绘 }',
        '- { id: c, file: brand/logo.svg, source: 某图标库 }',
        '- { id: d, file: brand/logo.svg, source: AI 生成 }',
      ].join('\n'),
    });
    const msgs = errors(root).map((e) => e.message);
    expect(msgs.some((m) => m.includes('license'))).toBe(true);
    expect(msgs.some((m) => m.includes('tool'))).toBe(true);
  });
});

describe('目录索引与搜索', () => {
  const root = () =>
    sandbox({
      'lessons/math/g3/fraction-intro.yaml': LESSON,
      'lessons/math/g1/make-ten.yaml': LESSON.replace('id: fraction-intro', 'id: make-ten')
        .replace('title: 认识分数', 'title: 凑十法')
        .replace('status: published', 'status: draft'),
    });

  it('线上只显示已发布的；目录里没有文件的显示即将上线', () => {
    const r = root();
    // 去掉认识钟表的文件：目录里列了、文件不存在 → 即将上线
    rmSync(join(r, 'lessons/math/g1/clock-basics.yaml'));
    const g1Path = join(r, 'curriculum/math/grade1.yaml');
    writeFileSync(
      g1Path,
      readFileSync(g1Path, 'utf8').replace('- clock-basics', '- { id: clock-basics, title: 认识钟表 }'),
    );
    const { bundle } = loadContent(r);
    const index = buildIndex(bundle!, false);
    const g1 = index.catalog.find((c) => c.grade === 1 && c.subject === 'math')!;
    // 草稿在线上隐藏；目录里列了但没有文件的（认识钟表）→ 即将上线。只看这两件事，不依赖真实目录里还有哪些知识点
    const all = g1.units.flatMap((u) => u.lessons);
    expect(all.some((l) => l.id === 'make-ten')).toBe(false);
    expect(all.find((l) => l.id === 'clock-basics')?.available).toBe(false);
    expect(findLesson(index, 'fraction-intro')?.entry.grade).toBe(3);

    const dev = buildIndex(bundle!, true);
    expect(findLesson(dev, 'make-ten')?.lesson.meta?.status).toBe('draft');
  });

  it('搜索：多词同时匹配，当前年级在前', () => {
    const { bundle } = loadContent(root());
    const index = buildIndex(bundle!, true);
    const hits = searchLessons(index, '分数', 1, 50).map((h) => h.lesson.id);
    expect(hits[0]).toBe('make-ten');
    expect(hits).toContain('fraction-intro');
    expect(hits).toContain('fraction-unit-one');
    expect(hits).toContain('fraction-and-division');
    expect(searchLessons(index, '分数', 3, 50)[0].lesson.id).toBe('fraction-intro');
    expect(searchLessons(index, '分数 钟表', 3, 50)).toEqual([]);
    expect(searchLessons(index, '  ', 3, 50)).toEqual([]);
  });
});

describe('搜索高亮', () => {
  it('命中的字单独成段，不区分大小写', () => {
    expect(highlightParts('认识分数', ['分数'])).toEqual([
      { text: '认识', hit: false },
      { text: '分数', hit: true },
    ]);
    expect(highlightParts('Fraction 分数', ['fra', '分'])).toEqual([
      { text: 'Fra', hit: true },
      { text: 'ction ', hit: false },
      { text: '分', hit: true },
      { text: '数', hit: false },
    ]);
  });

  it('多个词重叠时合并；没有命中或没有词时是一整段', () => {
    expect(highlightParts('平均分成', ['平均', '均分'])).toEqual([
      { text: '平均分', hit: true },
      { text: '成', hit: false },
    ]);
    expect(highlightParts('钟表', ['分数'])).toEqual([{ text: '钟表', hit: false }]);
    expect(highlightParts('钟表', [])).toEqual([{ text: '钟表', hit: false }]);
    expect(highlightParts('', ['分'])).toEqual([]);
  });
});

describe('3.0 新字段校验与索引（D1）', () => {
  it('目录里一个单元写 term、另一个没写 → 报错，指出文件和单元', () => {
    const raw = readFileSync(join(CONTENT_ROOT, 'curriculum/math/grade1.yaml'), 'utf8').replace(
      /\n\s*term:\s*\d+/g,
      '',
    );
    // 在第一个单元加 term: 1，第二个单元不加
    const bad = raw.replace('id: add-within-20', 'id: add-within-20\n    term: 1');
    const errs = errors(sandbox({ 'curriculum/math/grade1.yaml': bad }));
    expect(
      errs.some(
        (e) =>
          e.file === 'curriculum/math/grade1.yaml' &&
          e.message.includes('单元 clock 缺少 term') &&
          e.message.includes('全写 term，要么全不写'),
      ),
    ).toBe(true);
  });

  it('domain: algebra（不在 domains 里）→ 报错', () => {
    const raw = readFileSync(join(CONTENT_ROOT, 'curriculum/math/grade1.yaml'), 'utf8').replace(
      /\n\s*domain:\s*\w+/g,
      '',
    );
    // 给所有单元都加上 domain，但其中一个写 algebra
    const bad = raw
      .replace('id: add-within-20', 'id: add-within-20\n    domain: algebra')
      .replace('id: clock', 'id: clock\n    domain: number');
    const errs = errors(sandbox({ 'curriculum/math/grade1.yaml': bad }));
    expect(
      errs.some(
        (e) =>
          e.file === 'curriculum/math/grade1.yaml' &&
          e.message.includes('algebra') &&
          e.message.includes('不在学科 math 的 domains 里'),
      ),
    ).toBe(true);
  });

  it('科学目录写 domain → 报错（科学没有 domains）', () => {
    const raw = readFileSync(join(CONTENT_ROOT, 'curriculum/science/grade3.yaml'), 'utf8');
    const bad = raw.replace('id: plant', 'id: plant\n    domain: biology');
    const errs = errors(sandbox({ 'curriculum/science/grade3.yaml': bad }));
    expect(
      errs.some(
        (e) =>
          e.file === 'curriculum/science/grade3.yaml' &&
          e.message.includes('学科 science 没有定义 domains') &&
          e.message.includes('plant'),
      ),
    ).toBe(true);
  });

  it('related: [make-ten, make-ten] 报重复；[自己] 报错；[not-exist] 报不存在；引用目录中 { id, title } 形式的 id 通过', () => {
    // 1. 重复
    const dup = LESSON.replace(
      'tags: [分数, 平均分]',
      'tags: [分数, 平均分]\nrelated: [make-ten, make-ten]',
    );
    const dupErrs = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': dup }));
    expect(dupErrs.some((e) => e.message.includes('related 里的知识点 id 重复：make-ten'))).toBe(true);

    // 2. 包含自己
    const self = LESSON.replace(
      'tags: [分数, 平均分]',
      'tags: [分数, 平均分]\nrelated: [fraction-intro]',
    );
    const selfErrs = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': self }));
    expect(selfErrs.some((e) => e.message.includes('related 不能包含自己：fraction-intro'))).toBe(true);

    // 3. 不存在
    const notExist = LESSON.replace(
      'tags: [分数, 平均分]',
      'tags: [分数, 平均分]\nrelated: [not-exist]',
    );
    const notExistErrs = errors(sandbox({ 'lessons/math/g3/fraction-intro.yaml': notExist }));
    expect(notExistErrs.some((e) => e.message.includes('related 引用的知识点不存在：not-exist'))).toBe(
      true,
    );

    // 4. 引用目录中 { id, title } 形式的 id：通过
    const mathG1 = readFileSync(join(CONTENT_ROOT, 'curriculum/math/grade1.yaml'), 'utf8').replace(
      '- make-ten',
      '- make-ten\n      - { id: placeholder-id, title: 预留知识点 }',
    );
    const validRelated = LESSON.replace(
      'tags: [分数, 平均分]',
      'tags: [分数, 平均分]\nrelated: [make-ten, placeholder-id]',
    );
    const ok = errors(
      sandbox({
        'curriculum/math/grade1.yaml': mathG1,
        'lessons/math/g3/fraction-intro.yaml': validRelated,
      }),
    );
    expect(ok.filter((e) => e.message.includes('related'))).toEqual([]);
  });

  it('索引里能读到 term、domain、related、domains', () => {
    const withRelated = LESSON.replace(
      'tags: [分数, 平均分]',
      'tags: [分数, 平均分]\nrelated: [make-ten]',
    );
    const r = sandbox({
      'lessons/math/g3/fraction-intro.yaml': withRelated,
    });
    const { bundle, issues } = loadContent(r);
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    const index = buildIndex(bundle!, true);

    // term, domain
    const g1 = findEntry(index, 1, 'math');
    expect(g1?.units[0].term).toBe(1);
    expect(g1?.units[0].domain).toBe('number');

    // related
    const lesson = findLesson(index, 'fraction-intro');
    expect(lesson?.lesson.meta?.related).toEqual(['make-ten']);

    // domains
    const math = index.subjects.find((s) => s.id === 'math');
    expect(math?.domains).toEqual([
      { id: 'number', name: '数与代数' },
      { id: 'geometry', name: '图形与几何' },
      { id: 'stats', name: '统计与概率' },
    ]);
  });
});

describe('讲解与提示字数检查（sayWarnLength）', () => {
  const sayWarnings = (lessonYaml: string, filePath = 'lessons/math/g3/fraction-intro.yaml') => {
    const r = sandbox({ [filePath]: lessonYaml });
    const { issues } = loadContent(r, { templateIds: TEMPLATE_IDS, sayWarnLength: 30 });
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    return issues.filter(
      (i) => i.level === 'warning' && i.file === filePath && i.message.includes('自校清单建议一句不超过约 30 字'),
    );
  };

  it('stripRichMarks 与 @flow-see/blocks 的 displayText 在颜色、@零件、blank、frac、sup 标记上完全一致', () => {
    const samples = [
      '把 [9](blue @left) 和 [1](orange @one) 凑成 [10](green)。',
      '面积是 12cm[2](sup)，体积是 8cm[3](sup)。',
      '带分数 [1 3/4](red frac) 加 [1/4](frac) 等于 [2](blank)。',
      '普通文字 [不带括号] 保持原样。',
    ];
    for (const text of samples) {
      expect(stripRichMarks(text)).toBe(displayText({ text }));
    }
  });

  it('含 sel 文字函数（如 compare-within-10）：代入参数后只数实际显示的字，不再误提醒', () => {
    const compareWithin10 = `
id: fraction-intro
title: 比大小
summary: 一个对一个，多出来的那边就多
status: draft
duration: 1分钟
tags: [比大小, 大于, 小于, 等于]
cover: { text: 5 > 3 }
template: scene
stage: { width: 800, height: 360 }
params: { a: 5, b: 3 }
explore:
  - { param: a, control: slider, label: 上面几个, min: 1, max: 9 }
  - { param: b, control: slider, label: 下面几个, min: 1, max: 9 }
objects:
  - { id: top, type: counters, count: '{a}', layout: row, size: 48, color: blue, at: [60, 70] }
  - { id: bottom, type: counters, count: '{b}', layout: row, size: 48, color: orange, at: [60, 190] }
  - { id: sign, type: text, text: '[{a}](@top) [>](blank) [{b}](@bottom)', size: 56, at: [640, 150] }
steps:
  - title: 哪边多
    say: 上面 {a} 个，下面 {b} 个，哪边多？
    do:
      - highlight: top
  - title: 多出来的
    say: "{sel(a == b, '一样多，用等号。', '多出来的那边多。')}"
    do:
      - highlight: sign
      - ask: true
    try:
      task: '{a} 和 {b} 中间填什么？'
      choose:
        answer: "{sel(a > b, '>', sel(a < b, '<', '='))}"
        options: ['>', '=', '<']
      hints:
        - "{sel(a == b, '两边数量相等时用等号。', '开口朝着多的那边。')}"
keyPoints: [一个对一个，多出来的那边多, 开口朝着大数]
`;
    expect(sayWarnings(compareWithin10)).toEqual([]);
  });

  it('含 cn 文字函数与 derived：按代入后的汉字读法统计实际字数', () => {
    const cnLesson = `
id: fraction-intro
title: 读数练习
summary: 读出算式得数
status: draft
template: message
params: { a: 8, b: 7 }
derived:
  sum: a + b
steps:
  - say: "{cn(a)}加{cn(b)}等于{cn(sum)}，大家一起大声读出来吧。"
keyPoints: [按数位读数, 认清十位和个位]
`;
    // 代入后为 "八加七等于十五，大家一起大声读出来吧。"（19 个字），原文 33 字符但实际不超过 30 字
    expect(sayWarnings(cnLesson)).toEqual([]);
  });

  it('含颜色、@零件、blank、frac、sup 标记（含 mixed 生成的 frac）：去掉标记后只数实际显示的字', () => {
    const markLesson = `
id: fraction-intro
title: 标记字数测试
summary: 去掉富文本标记后统计字数
status: draft
template: message
params: { a: 7, b: 4 }
steps:
  - say: "把 [9](blue @left) 和 [1](orange @one) 凑成 [10](green)，面积 5cm[2](sup)，得 [10](blank)。"
  - say: "假分数化成带分数是 {mixed(a, b)}，再加上 [1/4](red frac) 正好是 2。"
keyPoints: [凑成整十, 带分数化简]
`;
    // 第 1 步去标记后："把 9 和 1 凑成 10，面积 5cm2，得 10。"（27 个字 <= 30）
    // 第 2 步代入并去标记后："假分数化成带分数是 1 3/4，再加上 1/4 正好是 2。"（30 个字 <= 30）
    expect(sayWarnings(markLesson)).toEqual([]);
  });

  it('含 repeat / when 步骤：按展开后的每一步数，指出展开后的准确步号', () => {
    const repeatLesson = `
id: fraction-intro
title: 重复步骤字数测试
summary: 按展开后的每一步统计字数
status: draft
template: message
params: { n: 3 }
explore:
  - { param: n, control: slider, label: 轮数, min: 2, max: 3 }
steps:
  - say: 先看准备步骤。
  - when: "{n == 2}"
    say: 两轮时的简短过渡。
  - repeat: "{n}"
    say: "第 {i} 步：{sel(i == 3, '这一步展开后讲解文字写得非常非常长已经明显超过了三十个字的建议上限啦。', '简短讲解。')}"
keyPoints: [逐步观察, 总结规律]
`;
    // 当 n=3 时：第 1 步（准备步骤，7 字），when(n==2) 跳过，repeat 展开为第 2、3、4 步；
    // 其中 i=1、i=2 不超过 30 字，i=3（展开后第 4 步）为 41 字 > 30 字
    const warns = sayWarnings(repeatLesson);
    expect(warns).toHaveLength(1);
    expect(warns[0].message).toContain('第 4 步讲解有 41 个字');
  });

  it('配了 explore：按会被检查到的参数组合里最长的一种来数', () => {
    const exploreMaxLesson = `
id: fraction-intro
title: Explore 最长组合测试
summary: 标准取值不超长但 explore 某组合超长
status: draft
template: message
params: { n: 5 }
explore:
  - param: n
    control: buttons
    label: 选择数字
    options:
      - { value: 5, label: '5' }
      - { value: 20, label: '20' }
      - { value: 2468, label: '2468' }
steps:
  - say: "看这个数，它的汉字读法是“{cn(n)}”，请你先试着自己读一读吧！"
keyPoints: [分级读数, 万以内数的读法]
`;
    // n=5 -> cn(n)="五"（28 字 <= 30）；n=2468 -> cn(n)="两千四百六十八"（34 字 > 30）
    const warns = sayWarnings(exploreMaxLesson);
    expect(warns).toHaveLength(1);
    expect(warns[0].message).toContain('第 1 步讲解有 34 个字');
    expect(warns[0].message).toContain('n=2468');
  });

  it('配了 presets：按会被检查到的参数组合里最长的一种来数', () => {
    const presetMaxLesson = `
id: fraction-intro
title: Presets 最长组合测试
summary: 标准取值不超长但 preset 组合超长
status: draft
template: message
params: { n: 8 }
presets:
  - { label: 小数, params: { n: 8 } }
  - { label: 多位数, params: { n: 10203 } }
steps:
  - say: "看这个数，它的汉字读法是“{cn(n)}”，请你先试着自己读一读吧！"
keyPoints: [中间零的读法, 多位数读法]
`;
    // n=8 -> "八"（28 字 <= 30）；preset 多位数 n=10203 -> "一万零二百零三"（34 字 > 30）
    const warns = sayWarnings(presetMaxLesson);
    expect(warns).toHaveLength(1);
    expect(warns[0].message).toContain('第 1 步讲解有 34 个字');
    expect(warns[0].message).toContain('例子“多位数”');
  });

  it('真正超过 30 字的讲解、任务提示、错误提示仍会准确提醒', () => {
    const trulyLongLesson = `
id: fraction-intro
title: 超长讲解测试
summary: 真正超过三十字的句子仍会提醒
status: draft
template: message
params: { a: 6 }
steps:
  - say: 这是一句真正超过了三十个字的讲解内容，哪怕代入了参数 {a} 并去掉 [蓝色](blue) 标记依然有四十三个字。
    try:
      task: 这也是一句真正超过了三十个字的任务提示文字，需要提醒编写配置的人把句子改得更简短好懂一些。
      choose:
        answer: 6
        options: [5, 6, 7]
      hints:
        - 这是一条真正超过了三十个字的错误提示文字，孩子们读起来会觉得太长太费劲需要精简一下。
keyPoints: [一句不超过约三十字, 简明清晰]
`;
    const warns = sayWarnings(trulyLongLesson);
    expect(warns).toHaveLength(3);
    expect(warns[0].message).toMatch(/第 1 步讲解有 4\d 个字/);
    expect(warns[1].message).toMatch(/第 1 步任务提示有 4\d 个字/);
    expect(warns[2].message).toMatch(/第 1 步第 1 条提示有 4\d 个字/);
  });
});
