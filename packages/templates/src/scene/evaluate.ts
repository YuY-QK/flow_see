// 场景求值：画面 = Stage(场景, 第几步, 步内进度 t)。
// 纯函数：从初始零件出发，把前面各步的动作做完，再把当前步的动作做到 t 对应的时刻。
import {
  counterColors,
  counterItems,
  counterSlot,
  findSubitem,
  getPart,
  isColor,
  isCounters,
  isPoint,
  itemSetLayout,
  mixColor,
  moneyLayout,
  namedColors,
  num,
  numList,
  sceneStyle,
  type Box,
  type Point,
  type Props,
} from '@flow-see/blocks';
import { binItemPosition } from '@flow-see/core';
import type { StageTry, TrySpec } from '@flow-see/runtime/template.ts';
import {
  dealCount,
  parseAction,
  parseTargetRef,
  planStep,
  type SceneAction,
  type StepPlan,
} from './actions';

export interface SceneDef {
  stage: { width: number; height: number };
  objects: Props[];
  /** 每一步的动作列表（配置里的 do） */
  steps: (readonly unknown[] | undefined)[];
  /** 每一步的动手做（配置里的 try），没有的为 undefined */
  tries?: (TrySpec | undefined)[];
}

export interface SceneObject {
  id: string;
  type: string;
  /** 零件属性（已补上默认值），另有 opacity、highlight（0–1）、scale、rotate */
  props: Props;
}

export interface SubHighlight {
  id: string;
  name: string;
  box: Box;
  color?: string;
  value?: number;
}

export interface SubColor {
  id: string;
  name: string;
  color: string;
}

export interface SceneFrame {
  objects: SceneObject[];
  subHighlights: SubHighlight[];
  subColors?: SubColor[];
}

/** 先快后慢（进出都平滑） */
const smooth = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** 零件的初始状态：默认属性 + 配置（经零件的 normalize 整理） */
export function initialObject(raw: Props): SceneObject | undefined {
  const id = typeof raw.id === 'string' ? raw.id : undefined;
  const type = typeof raw.type === 'string' ? raw.type : undefined;
  const part = type ? getPart(type) : undefined;
  if (!id || !type || !part) return undefined;
  const props: Props = { ...part.defaults, ...(part.normalize?.(raw) ?? raw) };
  props.opacity = raw.hidden === true ? 0 : num(raw.opacity, 1);
  if (part.props.includes('highlight')) {
    props._hl = 0;
  } else {
    props.highlight = 0;
  }
  return { id, type: part.type, props };
}

type World = Map<string, SceneObject>;

/** 两个值之间插值：数字、坐标、颜色、数组可以连续变化，其他值过半时切换 */
export function blend(from: unknown, to: unknown, t: number, key = '', depth = 0): unknown {
  if (t >= 1) return to;
  if (
    typeof from === 'number' &&
    Number.isFinite(from) &&
    typeof to === 'number' &&
    Number.isFinite(to)
  )
    return lerp(from, to, t);
  if (isPoint(from) && isPoint(to)) return lerpPt(from, to, t);
  const isCol =
    (key === 'color' && typeof from === 'string' && typeof to === 'string') ||
    (isColor(from) && isColor(to));
  if (isCol && typeof from === 'string' && typeof to === 'string') {
    const hex = (c: string) => namedColors()[c] ?? c;
    return mixColor(hex(from), hex(to), t);
  }
  if (Array.isArray(from) && Array.isArray(to)) {
    if (depth < 3 && from.length === to.length) {
      return from.map((v, i) => blend(v, to[i], t, key, depth + 1));
    }
    return t < 0.5 ? from : to;
  }
  return t < 0.5 ? from : to;
}

/** 判定是否是对称轴（两点确定的直线，两点不能重合） */
export function isAxis(v: unknown): v is [Point, Point] {
  return (
    Array.isArray(v) &&
    v.length === 2 &&
    isPoint(v[0]) &&
    isPoint(v[1]) &&
    (v[0][0] !== v[1][0] || v[0][1] !== v[1][1])
  );
}

/**
 * 沿两点确定的对称轴变换点坐标
 * s = cos(πe)：
 * e = 0 时 s = 1（原样）；
 * e = 0.5 时 s = 0（垂直于轴的方向压扁到 0，投影在轴上）；
 * e = 1 时 s = -1（镜像）。
 */
export function transformPointByAxis(p: Point, axis: [Point, Point], s: number): Point {
  const [[x1, y1], [x2, y2]] = axis;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len === 0) return p;
  const C = dx / len;
  const S = dy / len;
  const m11 = C * C + s * S * S;
  const m12 = (1 - s) * C * S;
  const m21 = m12;
  const m22 = S * S + s * C * C;
  const px = p[0] - x1;
  const py = p[1] - y1;
  return [x1 + m11 * px + m12 * py, y1 + m21 * px + m22 * py];
}

/**
 * 沿两点确定的对称轴生成仿射变换矩阵参数 [a, b, c, d, e, f]
 * 满足 SVG matrix(a, b, c, d, e, f)
 */
export function axisTransformMatrix(
  axis: [Point, Point],
  s: number,
): [number, number, number, number, number, number] {
  const [[x1, y1], [x2, y2]] = axis;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len === 0) return [1, 0, 0, 1, 0, 0];
  const C = dx / len;
  const S = dy / len;
  const a = C * C + s * S * S;
  const b = (1 - s) * C * S;
  const c = b;
  const d = S * S + s * C * C;
  const e = x1 - a * x1 - c * y1;
  const f = y1 - b * x1 - d * y1;
  return [a, b, c, d, e, f];
}

/** 目标位置：坐标，或另一个零件的位置 */
function resolvePoint(world: World, v: unknown): Point | undefined {
  if (isPoint(v)) return v;
  if (typeof v === 'string') {
    const at = world.get(v)?.props.at;
    return isPoint(at) ? at : undefined;
  }
  return undefined;
}

/** 按折线总长度参数化，取进度 e（0–1）处的坐标 */
export function pointOnPolyline(pts: Point[], e: number): Point {
  if (pts.length === 0) return [0, 0];
  if (pts.length === 1 || e <= 0) return pts[0];
  if (e >= 1) return pts[pts.length - 1];

  let total = 0;
  const lens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    lens.push(d);
    total += d;
  }
  if (total <= 0) return pts[0];

  let targetDist = e * total;
  for (let i = 0; i < lens.length; i++) {
    const d = lens[i];
    if (targetDist <= d || i === lens.length - 1) {
      const t = d > 0 ? Math.min(1, Math.max(0, targetDist / d)) : 0;
      return [
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t,
      ];
    }
    targetDist -= d;
  }
  return pts[pts.length - 1];
}

/** 路径点列表：坐标列表，或引用的路径零件的 points */
function resolvePath(world: World, v: unknown): Point[] | undefined {
  if (Array.isArray(v) && v.every(isPoint)) return v;
  if (typeof v === 'string') {
    const o = world.get(v);
    const pts = o?.props.points;
    if (Array.isArray(pts) && pts.every(isPoint)) {
      if (o?.props.closed && pts.length > 0) {
        return [...pts, pts[0]];
      }
      return pts;
    }
  }
  return undefined;
}

/** 整体平移一个零件（线段、箭头的两端，计数块的每一块也一起动） */
function translate(o: SceneObject, d: Point) {
  const add = (q: unknown) => (isPoint(q) ? ([q[0] + d[0], q[1] + d[1]] as Point) : q);
  o.props.at = add(o.props.at ?? [0, 0]);
  if (isPoint(o.props.from)) o.props.from = add(o.props.from);
  if (isPoint(o.props.to)) o.props.to = add(o.props.to);
  if (Array.isArray(o.props.items)) o.props.items = o.props.items.map(add);
}

/** 计数块飞进另一组计数块的空位；到达后合并（目标个数增加，来源消失） */
function flyInto(world: World, src: SceneObject, dest: SceneObject, e: number) {
  const from = counterItems(src.props);
  const base = Math.round(num(dest.props.count, 0));
  src.props.items = from.map((q, i) => lerpPt(q, counterSlot(dest.props, base + i), e));
  if (e >= 1) {
    dest.props.colors = [...counterColors(dest.props), ...counterColors(src.props)];
    dest.props.count = base + from.length;
    delete dest.props.items;
    world.delete(src.id);
  }
}

/** 将点 p 绕 center 顺时针旋转 deg 度 */
function rotatePoint(p: Point, center: Point, deg: number): Point {
  if (deg === 0) return [p[0], p[1]];
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p[0] - center[0];
  const dy = p[1] - center[1];
  const rx = center[0] + dx * cos - dy * sin;
  const ry = center[1] + dx * sin + dy * cos;
  return [Number(rx.toFixed(6)), Number(ry.toFixed(6))];
}

/** 旋转中心：坐标，或子项（'tri1.v2'），或另一个零件的位置 */
function resolveAround(world: World, around: unknown): Point | undefined {
  if (isPoint(around)) return around;
  if (typeof around !== 'string') return undefined;
  const dot = around.indexOf('.');
  if (dot > 0) {
    const targetId = around.slice(0, dot);
    const subName = around.slice(dot + 1);
    const targetObj = world.get(targetId);
    if (!targetObj) return undefined;
    const partDef = getPart(targetObj.type);
    if (partDef) {
      const sub = findSubitem(partDef, targetObj.props, subName);
      if (sub && !Array.isArray(sub)) {
        return [sub.box.x + sub.box.w / 2, sub.box.y + sub.box.h / 2];
      }
    }
    const m = subName.match(/^v(\d+)$/);
    if (m && Array.isArray(targetObj.props.points)) {
      const idx = parseInt(m[1], 10) - 1;
      const pt = targetObj.props.points[idx];
      if (isPoint(pt)) return pt;
    }
    return undefined;
  }
  const targetObj = world.get(around);
  if (!targetObj) return undefined;
  if (isPoint(targetObj.props.at)) return targetObj.props.at;
  const partDef = getPart(targetObj.type);
  if (partDef) {
    const box = partDef.bbox(targetObj.props);
    return [box.x + box.w / 2, box.y + box.h / 2];
  }
  return undefined;
}

function cloneWorld(world: World): World {
  const next: World = new Map();
  for (const [id, o] of world.entries()) {
    next.set(id, {
      id: o.id,
      type: o.type,
      props: structuredClone(o.props),
    });
  }
  return next;
}

function apply(world: World, a: SceneAction, p: number, current: boolean, startWorld?: World) {
  const e = a.linear ? p : smooth(p);
  const objs = a.targets.map((id) => world.get(id)).filter((o): o is SceneObject => !!o);
  const one = objs[0];
  const args = a.args;
  switch (a.verb) {
    case 'show':
    case 'hide': {
      const to = a.verb === 'show' ? 1 : 0;
      for (const o of objs) o.props.opacity = lerp(num(o.props.opacity, 1), to, e);
      return;
    }
    case 'highlight':
      // 高亮只在这一步有效；keep: true 时一直保留
      if (!current && args.keep !== true) return;
      for (const t of a.targets) {
        const { id, sub } = parseTargetRef(t);
        const o = world.get(id);
        if (!o) continue;
        if (sub) {
          const part = getPart(o.type);
          if (!part) continue;
          const found = findSubitem(part, o.props, sub);
          const items = Array.isArray(found) ? found : found ? [found] : [];
          const shMap = ((o.props._subHighlights as Record<
            string,
            { color?: string; hl: number }
          >) ??= {});
          const hlColor = typeof args.color === 'string' ? args.color : undefined;
          for (const it of items) {
            const prev = shMap[it.name]?.hl ?? 0;
            shMap[it.name] = {
              hl: Math.max(prev, e),
              color: hlColor,
            };
          }
        } else {
          const part = getPart(o.type);
          const hlKey = part?.props.includes('highlight') ? '_hl' : 'highlight';
          o.props[hlKey] = Math.max(num(o.props[hlKey], 0), e);
          // color：这一次高亮框的颜色（不写用动画主题的强调色）
          if (typeof args.color === 'string') o.props.hlColor = args.color;
          else delete o.props.hlColor;
        }
      }
      return;
    case 'unhighlight':
      for (const t of a.targets) {
        const { id, sub } = parseTargetRef(t);
        const o = world.get(id);
        if (!o) continue;
        if (sub) {
          const part = getPart(o.type);
          if (!part) continue;
          const found = findSubitem(part, o.props, sub);
          const items = Array.isArray(found) ? found : found ? [found] : [];
          const shMap = o.props._subHighlights as
            | Record<string, { color?: string; hl: number }>
            | undefined;
          if (shMap) {
            for (const it of items) {
              if (shMap[it.name]) {
                shMap[it.name].hl = (shMap[it.name].hl ?? 1) * (1 - e);
                if (shMap[it.name].hl <= 0.001) {
                  delete shMap[it.name];
                }
              }
            }
          }
        } else {
          const part = getPart(o.type);
          const hlKey = part?.props.includes('highlight') ? '_hl' : 'highlight';
          o.props[hlKey] = num(o.props[hlKey], 0) * (1 - e);
        }
      }
      return;
    case 'merge':
    case 'move': {
      if (!one) {
        if (a.targets.length > 0) {
          const { id, sub } = parseTargetRef(a.targets[0]);
          const parent = world.get(id);
          const destId = a.verb === 'merge' ? args.into : args.to;
          const dest = typeof destId === 'string' ? world.get(destId) : undefined;
          if (parent && (parent.type === 'item-set' || parent.type === 'money') && sub && dest) {
            const subIdx = Number(sub);
            if (Number.isFinite(subIdx) && subIdx >= 1) {
              const destPart = getPart(dest.type);
              const binBox = destPart ? destPart.bbox(dest.props) : { x: 0, y: 0, w: 200, h: 200 };
              const binMovedList: number[] = ((dest.props._binItems as number[] | undefined) ??= []);
              let idxInBin = binMovedList.indexOf(subIdx);
              if (idxInBin === -1) {
                idxInBin = binMovedList.length;
                binMovedList.push(subIdx);
              }
              const hidden = numList(parent.props.hiddenItems);
              if (!hidden.includes(subIdx)) {
                parent.props.hiddenItems = [...hidden, subIdx];
              }
              if (parent.type === 'item-set') {
                const itemSize = Math.max(1, num(parent.props.size, 56));
                const targetPos = binItemPosition(binBox, itemSize, idxInBin);
                const layout = itemSetLayout(parent.props);
                const slot = layout.slots.find((s) => s.index === subIdx);
                if (slot) {
                  const startBox = slot.box;
                  const curX = startBox.x + (targetPos.box.x - startBox.x) * e;
                  const curY = startBox.y + (targetPos.box.y - startBox.y) * e;
                  world.set(`${id}__moved_${sub}`, {
                    id: `${id}__moved_${sub}`,
                    type: 'item-set',
                    props: {
                      ...parent.props,
                      items: [slot.item],
                      layout: 'row',
                      cols: 1,
                      size: itemSize,
                      at: [curX, curY],
                      show: 1,
                      hiddenItems: [],
                    },
                  });
                }
              } else if (parent.type === 'money') {
                const layout = moneyLayout(parent.props);
                const slot = layout.slots.find((s) => s.index === subIdx);
                if (slot) {
                  // 按放进来的先后从左往右排，每张用它自己的实际宽度累加（纸币和硬币混放也不重叠），一行放不下就换行
                  let targetX = binBox.x + 10;
                  let targetY = binBox.y + 12;
                  let rowH = 0;
                  for (let k = 0; k <= idxInBin; k++) {
                    const s2 = layout.slots.find((x) => x.index === binMovedList[k]);
                    if (!s2) continue;
                    if (targetX + s2.box.w > binBox.x + binBox.w - 4 && targetX > binBox.x + 10) {
                      targetX = binBox.x + 10;
                      targetY += rowH + 10;
                      rowH = 0;
                    }
                    if (k === idxInBin) break;
                    targetX += s2.box.w + 10;
                    rowH = Math.max(rowH, s2.box.h);
                  }
                  const startX = slot.box.x;
                  const startY = slot.box.y;
                  const curX = startX + (targetX - startX) * e;
                  const curY = startY + (targetY - startY) * e;
                  world.set(`${id}__moved_${sub}`, {
                    id: `${id}__moved_${sub}`,
                    type: 'money',
                    props: {
                      ...parent.props,
                      items: [slot.rawItem],
                      layout: 'row',
                      cols: 1,
                      at: [curX, curY],
                      show: 1,
                      hiddenItems: [],
                    },
                  });
                }
              }
              return;
            }
          }
        }
        return;
      }
      const destId = a.verb === 'merge' ? args.into : args.to;
      const dest = typeof destId === 'string' ? world.get(destId) : undefined;
      if (dest && isCounters(one.type) && isCounters(dest.type))
        return flyInto(world, one, dest, e);
      const at = (one.props.at ?? [0, 0]) as Point;
      const target = isPoint(args.by)
        ? ([at[0] + args.by[0], at[1] + args.by[1]] as Point)
        : resolvePoint(world, destId);
      if (!target) return;
      translate(one, [(target[0] - at[0]) * e, (target[1] - at[1]) * e]);
      return;
    }
    case 'split': {
      if (!one || !isCounters(one.type) || typeof args.as !== 'string') return;
      const items = counterItems(one.props);
      const take = Math.max(0, Math.min(items.length, Math.round(num(args.take, 1))));
      const size = num(one.props.size, 44);
      const off = isPoint(args.offset)
        ? args.offset
        : ([0, -size * sceneStyle().splitLift] as Point);
      const d: Point = [off[0] * e, off[1] * e];
      const moved = items
        .slice(items.length - take)
        .map((q) => [q[0] + d[0], q[1] + d[1]] as Point);
      // 从末尾拿走 take 个，剩下的留在原位
      const colors = counterColors(one.props);
      one.props.colors = colors.slice(0, items.length - take);
      one.props.count = items.length - take;
      if (Array.isArray(one.props.items)) one.props.items = items.slice(0, items.length - take);
      const first = moved[0] ?? [0, 0];
      world.set(args.as, {
        id: args.as,
        type: 'counters',
        props: {
          ...one.props,
          layout: 'row',
          count: take,
          capacity: 0,
          items: moved,
          colors: colors.slice(items.length - take),
          at: [first[0] - size / 2, first[1] - size / 2],
          highlight: 0,
        },
      });
      return;
    }
    case 'set':
      for (const o of objs) {
        const part = getPart(o.type);
        const patch: Props = {};
        for (const [k, v] of Object.entries(args))
          if (!['target', 'duration', 'delay', 'together', 'ease'].includes(k)) patch[k] = v;
        const next = part?.normalize?.(patch) ?? patch;
        for (const [k, v] of Object.entries(next)) o.props[k] = blend(o.props[k], v, e, k);
        if ('count' in next) delete o.props.items;
        if ('color' in next && e >= 1) delete o.props.colors;
      }
      return;
    case 'rotate': {
      const aroundPt = resolveAround(startWorld ?? world, args.around);
      for (const o of objs) {
        const part = getPart(o.type);
        const startObj = startWorld?.get(o.id);
        const from = num(startObj?.props.rotate ?? o.props.rotate, 0);
        const to = typeof args.to === 'number' ? args.to : from + num(args.by, 0);
        const delta = to - from;
        const currentDelta = delta * e;

        if (part?.rotatesPoints) {
          // 对 polygon、path 等用 points 定位的零件，直接把每个顶点绕 around 转（不改 rotate）
          let center = aroundPt;
          if (!center) {
            const box = part.bbox(startObj?.props ?? o.props);
            center = [box.x + box.w / 2, box.y + box.h / 2];
          }
          const basePts = (startObj?.props.points ?? o.props.points) as unknown[];
          if (Array.isArray(basePts) && basePts.every(isPoint)) {
            o.props.points = basePts.map((pt) => rotatePoint(pt, center, currentDelta));
          }
        } else {
          // 普通零件：rotate 属性照常变化（绕自身中心转），同时把 at 绕 around 转同样的角度
          o.props.rotate = lerp(from, to, e);
          if (aroundPt) {
            const at = (startObj?.props.at ?? o.props.at ?? [0, 0]) as Point;
            o.props.at = rotatePoint(at, aroundPt, currentDelta);
          }
        }
      }
      return;
    }
    case 'scale': {
      for (const o of objs) {
        const from = num(o.props.scale, 1);
        const to = typeof args.to === 'number' ? args.to : from;
        o.props.scale = lerp(from, to, e);
      }
      return;
    }
    case 'color':
      for (const t of a.targets) {
        const { id, sub } = parseTargetRef(t);
        const o = world.get(id);
        if (!o) continue;
        if (sub) {
          const part = getPart(o.type);
          if (!part) continue;
          const found = findSubitem(part, o.props, sub);
          const items = Array.isArray(found) ? found : found ? [found] : [];
          const scMap = ((o.props._subColors as Record<string, string>) ??= {});
          for (const it of items) {
            const fromCol = scMap[it.name] ?? o.props.color;
            scMap[it.name] = blend(fromCol, args.to, e, 'color') as string;
            if (e >= 1) scMap[it.name] = String(args.to);
          }
        } else {
          o.props.color = blend(o.props.color, args.to, e, 'color');
          if (e >= 1) delete o.props.colors;
        }
      }
      return;
    case 'count': {
      if (!one || typeof args.to !== 'number') return;
      const from = typeof args.from === 'number' ? args.from : num(one.props.value, 0);
      one.props.value = lerp(from, args.to, e);
      return;
    }
    case 'hop': {
      if (!one || typeof args.from !== 'number' || typeof args.to !== 'number') return;
      const hops = Array.isArray(one.props.hops) ? one.props.hops : [];
      const label = typeof args.label === 'string' ? args.label : undefined;
      const color = typeof args.color === 'string' ? args.color : undefined;
      one.props.hops = [...hops, { from: args.from, to: args.to, label, color, p: e }];
      // 有指针时，指针跟着跳
      if (typeof one.props.pointer === 'number') one.props.pointer = lerp(args.from, args.to, e);
      return;
    }
    case 'deal':
      return deal(world, a, p);
    case 'flip': {
      if (!isAxis(args.axis)) return;
      const axis = args.axis;
      const s = Math.cos(Math.PI * e);
      for (const o of objs) {
        const part = getPart(o.type);
        if (part?.rotatesPoints && Array.isArray(o.props.points)) {
          o.props.points = (o.props.points as Point[]).map((pt) =>
            transformPointByAxis(pt, axis, s),
          );
        } else {
          o.props.mirrorAxis = axis;
          if (e < 1) {
            o.props.flipScale = s;
          } else {
            delete o.props.flipScale;
          }
        }
      }
      return;
    }
    case 'follow': {
      if (!one) return;
      const pts = resolvePath(world, args.path);
      if (pts && pts.length >= 1) {
        const pt = pointOnPolyline(pts, e);
        const cur = (one.props.at ?? [0, 0]) as Point;
        translate(one, [pt[0] - cur[0], pt[1] - cur[1]]);
      }
      if (typeof args.draw === 'string') {
        const target = world.get(args.draw);
        if (target) target.props.draw = e;
      }
      return;
    }
    case 'wait':
    case 'ask':
      return;
  }
}

/**
 * 一个一个分：从 target（一组计数块）的末尾一次拿一个，依次放进 into 里的各组
 * （第 1 个放进第 1 组，第 2 个放进第 2 组……一轮放完再从第 1 组放起），每一个都飞一小段弧线。
 */
function deal(world: World, a: SceneAction, p: number) {
  const src = world.get(a.targets[0] ?? '');
  const into = (Array.isArray(a.args.into) ? a.args.into : [a.args.into])
    .map((id) => (typeof id === 'string' ? world.get(id) : undefined))
    .filter((o): o is SceneObject => !!o && isCounters(o.type));
  if (!src || !isCounters(src.type) || !into.length) return;
  const n = Math.min(dealCount(a.args), Math.round(num(src.props.count, 0)));
  if (n <= 0) return;
  const size = num(src.props.size, 44);
  // 每一个占 1/n 的时间；每一个自己先快后慢
  const pos = p * n;
  for (let k = 0; k < n; k++) {
    const q = Math.max(0, Math.min(1, pos - k));
    if (q <= 0) break;
    const items = counterItems(src.props);
    const colors = counterColors(src.props);
    const last = items.length - 1;
    if (last < 0) return;
    const dest = into[k % into.length];
    const from = items[last];
    const c = colors[last];
    const base = Math.round(num(dest.props.count, 0));
    // 拿走这一个
    src.props.count = last;
    src.props.colors = colors.slice(0, last);
    if (Array.isArray(src.props.items)) src.props.items = items.slice(0, last);
    if (q >= 1) {
      dest.props.colors = [...counterColors(dest.props), c];
      dest.props.count = base + 1;
      delete dest.props.items;
      continue;
    }
    // 正在飞的这一个：画在最上面
    const e = smooth(q);
    const to = counterSlot(dest.props, base);
    const at: Point = [
      lerp(from[0], to[0], e),
      lerp(from[1], to[1], e) - Math.sin(Math.PI * e) * size * 0.8,
    ];
    const id = `${src.id}~deal`;
    world.delete(id);
    world.set(id, {
      id,
      type: 'counters',
      props: {
        ...src.props,
        layout: 'row',
        count: 1,
        capacity: 0,
        items: [at],
        colors: [c],
        at: [at[0] - size / 2, at[1] - size / 2],
        highlight: 0,
      },
    });
    return;
  }
}

const planCache = new WeakMap<SceneDef, StepPlan[]>();
const solvedCache = new WeakMap<SceneDef, StepPlan[]>();

export function plans(def: SceneDef): StepPlan[] {
  let p = planCache.get(def);
  if (!p) {
    p = def.steps.map((list) => planStep(list));
    planCache.set(def, p);
  }
  return p;
}

/**
 * 动手做的拖动对应 do 里的哪些动作：从 from 拆出来（split）、把 from（或拆出来的那组）
 * 移动或合并到 to。孩子做对以后，这些动作已经由孩子做掉了。
 */
export function coveredActions(list: readonly unknown[] | undefined, spec?: TrySpec): Set<number> {
  const out = new Set<number>();
  if (spec?.turn) {
    const turn = spec.turn;
    (list ?? []).forEach((raw, i) => {
      const a = parseAction(raw);
      if (!a) return;
      if (a.verb === 'set' && a.args.target === turn.target && a.args[turn.prop] !== undefined) {
        out.add(i);
      }
    });
  }
  if (spec?.sort) {
    const sort = spec.sort;
    const binIds = new Set(Object.values(sort.bins));
    (list ?? []).forEach((raw, i) => {
      const a = parseAction(raw);
      if (!a) return;
      if (a.verb === 'move') {
        const dest = a.args.to;
        const target = a.args.target ?? a.targets[0];
        const targetStr = typeof target === 'string' ? target : '';
        const { id } = parseTargetRef(targetStr);
        if (
          (id === sort.from || targetStr === sort.from) &&
          typeof dest === 'string' &&
          binIds.has(dest)
        ) {
          out.add(i);
        }
      }
    });
  }
  if (spec?.place) {
    const place = spec.place;
    const target = place.target;
    (list ?? []).forEach((raw, i) => {
      const a = parseAction(raw);
      if (!a) return;
      if (a.targets.includes(target)) {
        if (a.verb === 'move') {
          out.add(i);
        } else if (a.verb === 'rotate' && place.rotate !== undefined) {
          out.add(i);
        } else if (a.verb === 'set' && place.rotate !== undefined && a.args.rotate !== undefined) {
          out.add(i);
        }
      }
    });
  }
  const drag = spec?.drag;
  if (!drag) return out;
  const ids = new Set([drag.from]);
  const targets = dragTargets(drag);
  const sameTargets = (v: unknown) => {
    const list = Array.isArray(v) ? v : [v];
    return list.length === targets.length && list.every((x, k) => x === targets[k]);
  };
  (list ?? []).forEach((raw, i) => {
    const a = parseAction(raw);
    if (!a) return;
    const targetStr =
      typeof (a.args.target ?? a.targets[0]) === 'string'
        ? ((a.args.target ?? a.targets[0]) as string)
        : '';
    const { id } = parseTargetRef(targetStr);
    if (!ids.has(id) && !ids.has(targetStr)) return;
    if (a.verb === 'split' && typeof a.args.as === 'string') {
      ids.add(a.args.as);
      out.add(i);
    } else if (
      (a.verb === 'move' && sameTargets(a.args.to)) ||
      (a.verb === 'merge' && sameTargets(a.args.into)) ||
      (a.verb === 'deal' && sameTargets(a.args.into))
    )
      out.add(i);
  });
  return out;
}

/** 拖动的目标（一个或几个零件 id） */
export function dragTargets(drag: NonNullable<TrySpec['drag']>): string[] {
  return Array.isArray(drag.to) ? drag.to : [drag.to];
}

/** 拖到多个目标时，每个目标最多放几个（不写时平均分） */
export function dragEach(drag: NonNullable<TrySpec['drag']>): number {
  const n = dragTargets(drag).length;
  const each = Number(drag.each);
  if (Number.isFinite(each) && each > 0) return Math.round(each);
  return Math.max(1, Math.ceil(Number(drag.count) / n));
}

/** 孩子做对以后的各步计划：被孩子做掉的动作时长为 0（直接到位），其余照常 */
function solvedPlans(def: SceneDef): StepPlan[] {
  let p = solvedCache.get(def);
  if (!p) {
    p = def.steps.map((list, i) => {
      const covered = coveredActions(list, def.tries?.[i]);
      // 提问之前的动作在孩子做之前已经放过了
      const ask = (list ?? []).findIndex((raw) => parseAction(raw)?.verb === 'ask');
      if (def.tries?.[i]) for (let j = 0; j < ask; j++) covered.add(j);
      if (!covered.size) return plans(def)[i];
      return planStep(
        (list ?? []).map((raw, j) => {
          const a = covered.has(j) ? parseAction(raw) : undefined;
          return a ? { [a.verb]: { ...a.args, duration: 0, delay: 0 } } : raw;
        }),
      );
    });
    solvedCache.set(def, p);
  }
  return p;
}

/** 第 index 步动画段的时长（毫秒）；孩子做对以后（solved）去掉被孩子做掉的动作 */
export function stepMotionMs(def: SceneDef, index: number, phase?: StageTry['phase']): number {
  if (phase === 'doing') {
    const plan = plans(def)[index];
    return plan ? preludeMs(plan) : 0;
  }
  return (phase === 'solved' ? solvedPlans(def) : plans(def))[index]?.total ?? 0;
}

function buildWorld(
  def: SceneDef,
  index: number,
  progress: number,
  phase?: StageTry['phase'],
): World {
  const world: World = new Map();
  for (const raw of def.objects) {
    const o = initialObject(raw);
    if (o) world.set(o.id, o);
  }
  const all = phase === 'solved' ? solvedPlans(def) : plans(def);
  const last = Math.min(index, all.length - 1);
  for (let s = 0; s <= last; s++) {
    const plan = all[s];
    const current = s === last;
    // 等孩子动手时：前面各步做完；这一步只放提问（ask）之前的动作，progress 是这一段的进度
    const doing = current && phase === 'doing';
    const actions = doing ? plan.actions.slice(0, plan.askAt) : plan.actions;
    const total = doing ? preludeMs(plan) : plan.total;
    const t = current ? Math.max(0, Math.min(1, progress)) * total : total;
    const startSnapshots = new Map<number, World>();
    for (const a of actions) {
      if (!startSnapshots.has(a.start)) {
        startSnapshots.set(a.start, cloneWorld(world));
      }
      let p = 1;
      if (current && total > 0) p = a.dur > 0 ? (t - a.start) / a.dur : t >= a.start ? 1 : 0;
      apply(world, a, Math.max(0, Math.min(1, p)), current, startSnapshots.get(a.start));
    }
  }
  linkRefs(world);
  return world;
}

/** 提问（ask）之前那一段动作的时长 */
function preludeMs(plan: StepPlan): number {
  return plan.actions.slice(0, plan.askAt).reduce((m, a) => Math.max(m, a.start + a.dur), 0);
}

/**
 * 颜色对应（强对应）：属性里写 "@零件id" 的颜色跟着那个零件走；
 * 文字里 [4](@r1) 这样标出来的字，颜色是 r1 的颜色，r1 高亮时这几个字也一起亮起来。
 * 这里把用到的零件的颜色、高亮程度记进 props.refs，零件画的时候查它。
 */
function linkRefs(world: World) {
  const colorOf = (id: string, depth = 0): unknown => {
    const c = world.get(id)?.props.color;
    return typeof c === 'string' && c.startsWith('@') && depth < 4
      ? colorOf(c.slice(1), depth + 1)
      : c;
  };
  for (const o of world.values()) {
    const ids = new Set<string>();
    JSON.stringify(o.props, (k, v) => {
      if (k === 'refs') return undefined;
      if (typeof v === 'string') for (const m of v.matchAll(/@([A-Za-z_][\w-]*)/g)) ids.add(m[1]);
      return v;
    });
    if (!ids.size) continue;
    const refs: Record<string, { color: unknown; highlight: number }> = {};
    for (const id of ids) {
      const refObj = world.get(id);
      const refPart = refObj ? getPart(refObj.type) : undefined;
      const refHlKey = refPart?.props.includes('highlight') ? '_hl' : 'highlight';
      refs[id] = { color: colorOf(id), highlight: num(refObj?.props[refHlKey], 0) };
    }
    o.props = { ...o.props, refs };
    if (typeof o.props.color === 'string' && o.props.color.startsWith('@'))
      o.props.color = colorOf(o.props.color.slice(1));
    if (o.props._subColors && typeof o.props._subColors === 'object') {
      const sc = o.props._subColors as Record<string, string>;
      for (const [k, v] of Object.entries(sc)) {
        if (typeof v === 'string' && v.startsWith('@')) {
          sc[k] = String(colorOf(v.slice(1)) ?? v);
        }
      }
    }
  }
}

export function extractSubHighlights(world: World): SubHighlight[] {
  const subHighlights: SubHighlight[] = [];
  for (const o of world.values()) {
    const shMap = o.props._subHighlights as
      | Record<string, { color?: string; hl?: number }>
      | undefined;
    if (!shMap) continue;
    const part = getPart(o.type);
    if (!part) continue;
    for (const [subName, info] of Object.entries(shMap)) {
      if (info.hl !== undefined && info.hl <= 0.001) continue;
      const sub = findSubitem(part, o.props, subName);
      const item = Array.isArray(sub) ? sub[0] : sub;
      if (item) {
        subHighlights.push({
          id: o.id,
          name: item.name,
          box: item.box,
          color: info.color,
          value: item.value,
        });
      }
    }
  }
  return subHighlights;
}

export function extractSubColors(world: World): SubColor[] {
  const subColors: SubColor[] = [];
  for (const o of world.values()) {
    const scMap = o.props._subColors as Record<string, string> | undefined;
    if (!scMap) continue;
    for (const [name, colorVal] of Object.entries(scMap)) {
      subColors.push({
        id: o.id,
        name,
        color: String(colorVal),
      });
    }
  }
  return subColors;
}

/** 求第 index 步、步内进度 progress（0–1）时的画面；phase 见 StageTry */
export function sceneFrame(
  def: SceneDef,
  index: number,
  progress = 1,
  phase?: StageTry['phase'],
): SceneFrame {
  // Map 保持插入顺序：配置里靠后的、拆分出来的零件画在上面
  const world = buildWorld(def, index, progress, phase);
  const objects = [...world.values()];
  const subHighlights = extractSubHighlights(world);
  const subColors = extractSubColors(world);
  return { objects, subHighlights, subColors };
}

export interface DragItemInfo {
  index: number;
  at: Point;
  box?: Box;
  color?: string;
  item?: unknown;
  value?: number;
  toId?: string;
}

/** 动手做（拖动）时的画面：能拖的计数块和目标零件 */
export interface DragFrame extends SceneFrame {
  /** 还能拖的计数块/面额：原来的序号、位置、颜色/box */
  items: DragItemInfo[];
  /** 已经拖进目标零件的面额/物品（可拖回） */
  placedItems?: DragItemInfo[];
  /** 被拖那一组原来每一块的颜色（按原来的序号） */
  colors: string[];
  /** 被拖的那一组（已去掉拖走的）、目标零件（一个或几个） */
  from?: SceneObject;
  to: SceneObject[];
}

/**
 * 拖动中的画面：这一步提问时的画面，再把孩子已经拖对的计数块（moved，原来的序号；
 * placed 是各自放进的目标）从 from 挪到目标的空位；正在拖的那一个（lifted）先从 from 里拿掉，
 * 由舞台画在手指下。
 */
export function dragFrame(
  def: SceneDef,
  index: number,
  moved: readonly number[],
  lifted?: number,
  placed?: readonly string[],
): DragFrame {
  const world = buildWorld(def, index, 1, 'doing');
  const subHighlights = extractSubHighlights(world);
  const subColors = extractSubColors(world);
  const drag = def.tries?.[index]?.drag;
  const src = drag ? world.get(drag.from) : undefined;
  const ids = drag ? dragTargets(drag) : [];
  const dests = ids.map((id) => world.get(id)).filter((o): o is SceneObject => !!o);

  if (!drag || !src) {
    return { objects: [...world.values()], subHighlights, subColors, items: [], colors: [], to: dests };
  }

  // 按面值凑数（drag sum）：from 为 money 或带 value 的 item-set
  if (drag.sum !== undefined && (src.type === 'money' || src.type === 'item-set')) {
    const dest = dests[0];
    const gone = new Set(moved);

    if (src.type === 'money') {
      const layout = moneyLayout(src.props);
      const slots = layout.slots;

      const keepSlots = slots.filter((s) => !gone.has(s.index));
      const items: DragItemInfo[] = keepSlots
        .filter((s) => s.index !== lifted)
        .map((s) => ({
          index: s.index,
          at: [s.box.x + s.box.w / 2, s.box.y + s.box.h / 2] as Point,
          box: s.box,
          item: s.rawItem,
          value: s.value,
        }));

      const existingHidden = numList(src.props.hiddenItems);
      src.props.hiddenItems = [
        ...existingHidden,
        ...moved,
        ...(lifted !== undefined && !gone.has(lifted) ? [lifted] : []),
      ];

      const placedItems: DragItemInfo[] = [];
      const destMoved = moved.filter((idx) => idx !== lifted);
      const placedSlots = destMoved
        .map((idx) => slots.find((s) => s.index === idx))
        .filter((s): s is NonNullable<typeof s> => !!s);

      if (dest && placedSlots.length > 0) {
        const destPart = getPart(dest.type);
        const destBox = destPart ? destPart.bbox(dest.props) : { x: 0, y: 0, w: 200, h: 200 };
        const size = num(src.props.size, 1);
        const gap = num(src.props.gap, 10);
        const cols = destBox.w >= 300 && placedSlots.length > 4 ? 4 : Math.max(1, placedSlots.length);
        const destProps: Props = {
          ...src.props,
          items: placedSlots.map((s) => s.rawItem),
          layout: destBox.h > 150 && placedSlots.length > 4 ? 'grid' : 'row',
          cols,
          size,
          gap,
          at: [destBox.x + 12, destBox.y + 12],
          show: placedSlots.length,
          hiddenItems: [],
        };
        world.set(`${dest.id}__items`, {
          id: `${dest.id}__items`,
          type: 'money',
          props: destProps,
        });
        const destLayout = moneyLayout(destProps);
        destLayout.slots.forEach((ds, k) => {
          placedItems.push({
            index: placedSlots[k].index,
            at: [ds.box.x + ds.box.w / 2, ds.box.y + ds.box.h / 2] as Point,
            box: ds.box,
            item: placedSlots[k].rawItem,
            value: placedSlots[k].value,
            toId: dest.id,
          });
        });
      }

      return {
        objects: [...world.values()],
        subHighlights,
        subColors,
        items,
        placedItems,
        colors: [],
        from: src,
        to: dests,
      };
    }

    if (src.type === 'item-set') {
      const layout = itemSetLayout(src.props);
      const slots = layout.slots;

      const keepSlots = slots.filter((s) => !gone.has(s.index));
      const items: DragItemInfo[] = keepSlots
        .filter((s) => s.index !== lifted)
        .map((s) => ({
          index: s.index,
          at: [s.box.x + s.box.w / 2, s.box.y + s.box.h / 2] as Point,
          box: s.box,
          item: s.item,
          value: typeof s.item.value === 'number' ? s.item.value : 0,
        }));

      const existingHidden = numList(src.props.hiddenItems);
      src.props.hiddenItems = [
        ...existingHidden,
        ...moved,
        ...(lifted !== undefined && !gone.has(lifted) ? [lifted] : []),
      ];

      const placedItems: DragItemInfo[] = [];
      const destMoved = moved.filter((idx) => idx !== lifted);
      const placedSlots = destMoved
        .map((idx) => slots.find((s) => s.index === idx))
        .filter((s): s is NonNullable<typeof s> => !!s);

      if (dest && placedSlots.length > 0) {
        const destPart = getPart(dest.type);
        const destBox = destPart ? destPart.bbox(dest.props) : { x: 0, y: 0, w: 200, h: 200 };
        const itemSize = Math.max(1, num(src.props.size, 56));
        const cols = Math.max(1, Math.floor(destBox.w / itemSize));
        const destProps: Props = {
          ...src.props,
          items: placedSlots.map((s) => s.item),
          layout: 'grid',
          cols,
          size: itemSize,
          gap: num(src.props.gap, 8),
          at: [destBox.x + 8, destBox.y + 8],
          show: placedSlots.length,
          hiddenItems: [],
        };
        world.set(`${dest.id}__items`, {
          id: `${dest.id}__items`,
          type: 'item-set',
          props: destProps,
        });
        const destLayout = itemSetLayout(destProps);
        destLayout.slots.forEach((ds, k) => {
          placedItems.push({
            index: placedSlots[k].index,
            at: [ds.box.x + ds.box.w / 2, ds.box.y + ds.box.h / 2] as Point,
            box: ds.box,
            item: placedSlots[k].item,
            value: typeof placedSlots[k].item.value === 'number' ? placedSlots[k].item.value : 0,
            toId: dest.id,
          });
        });
      }

      return {
        objects: [...world.values()],
        subHighlights,
        subColors,
        items,
        placedItems,
        colors: [],
        from: src,
        to: dests,
      };
    }
  }

  if (!isCounters(src.type)) {
    return { objects: [...world.values()], subHighlights, subColors, items: [], colors: [], to: dests };
  }
  const at = counterItems(src.props);
  const colors = counterColors(src.props);
  const gone = new Set(moved);
  const keep = at.map((_, i) => i).filter((i) => !gone.has(i));
  const items = keep
    .filter((i) => i !== lifted)
    .map((i) => ({ index: i, at: at[i], color: colors[i] }));
  // 已经拖对的放进目标的空位（目标也是计数块时）
  moved.forEach((i, k) => {
    const dest = world.get(placed?.[k] ?? ids[0]);
    if (!dest || !isCounters(dest.type)) return;
    dest.props.colors = [...counterColors(dest.props), colors[i]];
    dest.props.count = Math.round(num(dest.props.count, 0)) + 1;
    delete dest.props.items;
  });
  src.props.items = items.map((it) => it.at);
  src.props.colors = items.map((it) => it.color);
  src.props.count = items.length;
  return { objects: [...world.values()], subHighlights, subColors, items, colors, from: src, to: dests };
}

/** 动手做（分类拖放 sort）中的物品信息 */
export interface SortItemInfo {
  index: number;
  at: Point;
  box: Box;
  item: Record<string, unknown>;
  binId?: string;
}

/** 动手做（分类拖放 sort）时的画面：能拖的物品、各个筐以及已放好的物品 */
export interface SortFrame extends SceneFrame {
  /** 还在原来的组里、可以拖的物品：序号、手指该放上去的点、box、item 定义 */
  items: SortItemInfo[];
  /** 已经放进各个筐里的物品：序号、在筐里的位置、item 定义、放进的筐 id */
  placedItems: SortItemInfo[];
  /** 被拖的那一组（已去掉拖走的和正在拖的） */
  from?: SceneObject;
  /** 目标筐零件列表 */
  to: SceneObject[];
}

/**
 * 分类拖放中的画面：这一步提问时的画面，已放好的物品画在筐里，按筐内顺序排成网格，
 * 每行 floor(筐宽 / 物品格子) 个；正在拖的那一个（lifted）先从 from 里隐藏，
 * 由舞台画在手指下。
 */
export function sortFrame(
  def: SceneDef,
  index: number,
  moved: readonly number[],
  lifted?: number,
  placed?: readonly string[],
): SortFrame {
  const world = buildWorld(def, index, 1, 'doing');
  const subHighlights = extractSubHighlights(world);
  const subColors = extractSubColors(world);
  const sort = def.tries?.[index]?.sort;
  const src = sort ? world.get(sort.from) : undefined;
  const binIds = sort ? Object.values(sort.bins) : [];
  const dests = binIds.map((id) => world.get(id)).filter((o): o is SceneObject => !!o);

  if (!sort || !src || src.type !== 'item-set') {
    return {
      objects: [...world.values()],
      subHighlights,
      subColors,
      items: [],
      placedItems: [],
      to: dests,
    };
  }

  const layout = itemSetLayout(src.props);
  const slots = layout.slots;
  const gone = new Set(moved);

  // 还在原来的组里、可以拖的物品（未放好且未被提起的）
  const keepSlots = slots.filter((s) => !gone.has(s.index));
  const items: SortItemInfo[] = keepSlots
    .filter((s) => s.index !== lifted)
    .map((s) => ({
      index: s.index,
      at: [s.box.x + s.box.w / 2, s.box.y + s.box.h / 2] as Point,
      box: s.box,
      item: s.item as Record<string, unknown>,
    }));

  // 被拖的那一组把已经拖走的以及正在拖的那一个隐藏掉
  const existingHidden = numList(src.props.hiddenItems);
  src.props.hiddenItems = [
    ...existingHidden,
    ...moved,
    ...(lifted !== undefined ? [lifted] : []),
  ];

  // 已经放进筐里的物品按筐分组
  const placedItems: SortItemInfo[] = [];
  const itemsByBin = new Map<string, { slot: (typeof slots)[0]; index: number }[]>();

  moved.forEach((itemIdx, k) => {
    const slot = slots.find((s) => s.index === itemIdx);
    if (!slot) return;
    const tagVal = (slot.item as Record<string, unknown>).tags
      ? ((slot.item as Record<string, unknown>).tags as Record<string, string>)[sort.by]
      : undefined;
    const binId = placed?.[k] ?? (tagVal !== undefined ? sort.bins[tagVal] : binIds[0]);
    if (!binId) return;
    let list = itemsByBin.get(binId);
    if (!list) {
      list = [];
      itemsByBin.set(binId, list);
    }
    list.push({ slot, index: itemIdx });
  });

  const itemSize = Math.max(1, num(src.props.size, 56));

  // 将已放好的物品排入各自的筐中
  dests.forEach((dest) => {
    const binItems = itemsByBin.get(dest.id) ?? [];
    if (!binItems.length) return;
    const destPart = getPart(dest.type);
    const binBox = destPart ? destPart.bbox(dest.props) : { x: 0, y: 0, w: 200, h: 200 };
    const cols = Math.max(1, Math.floor(binBox.w / itemSize));
    const padX = (binBox.w - cols * itemSize) / 2;
    const maxRows = Math.max(1, Math.floor(binBox.h / itemSize));
    const padY = (binBox.h - maxRows * itemSize) / 2;

    binItems.forEach((it, j) => {
      const pos = binItemPosition(binBox, itemSize, j);
      placedItems.push({
        index: it.index,
        at: pos.at,
        box: pos.box,
        item: it.slot.item as Record<string, unknown>,
        binId: dest.id,
      });
    });

    world.set(`${dest.id}__items`, {
      id: `${dest.id}__items`,
      type: 'item-set',
      props: {
        items: binItems.map((b) => b.slot.item),
        layout: 'grid',
        cols,
        size: itemSize,
        gap: 0,
        at: [binBox.x + padX, binBox.y + padY],
      },
    });
  });

  return {
    objects: [...world.values()],
    subHighlights,
    subColors,
    items,
    placedItems,
    from: src,
    to: dests,
  };
}
