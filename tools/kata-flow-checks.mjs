/**
 * The Kata-flow half of the screenshot gate: criterion KF16 in docs/specs/kata-flowcharts.md,
 * checked in real Chromium because only a browser lays the grid out and only the measured boxes say
 * where the connectors go.
 *
 * What a flow should connect is read from its own source (the fence behind "Show diagram source"),
 * not from the component's output, so a connector the component forgets is missed here too.
 */
import { contrast, rgb } from './diagram-checks.mjs';

/** Everything the page can say about its one Kata flow, read in one evaluation. */
async function readFlow(page) {
  return page.evaluate(() => {
    const diagram = document.querySelector('.kata-diagram[data-kind="flow"]');
    if (!diagram) return null;
    const visible = (element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 1;
    };
    const paperOf = (element) => {
      for (let at = element; at; at = at.parentElement) {
        const colour = getComputedStyle(at).backgroundColor;
        if (colour && colour !== 'rgba(0, 0, 0, 0)' && colour !== 'transparent') return colour;
      }
      return getComputedStyle(document.body).backgroundColor;
    };
    const boxOf = (element) => {
      const box = element.getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    };

    const pre = diagram.closest('.diagram')?.querySelector('.diagram-source pre');
    const svg = diagram.querySelector('svg.kf-connectors');
    const origin = svg ? svg.getBoundingClientRect() : null;
    const toPage = ([x, y]) => [x + (origin?.left ?? 0), y + (origin?.top ?? 0)];

    return {
      source: pre?.textContent ?? '',
      layout: diagram.getAttribute('data-layout'),
      nodes: [...diagram.querySelectorAll('li.kf-node')].map((node) => ({
        id: node.dataset.id,
        box: boxOf(node),
      })),
      connectors: [...diagram.querySelectorAll('path.kf-connector')].map((path) => ({
        from: path.dataset.from,
        to: path.dataset.to,
        points: [...(path.getAttribute('d') ?? '').matchAll(/[ML]\s*([-\d.]+)\s+([-\d.]+)/g)].map(
          (match) => toPage([Number(match[1]), Number(match[2])]),
        ),
      })),
      labels: [...diagram.querySelectorAll('.kf-edge-label')].map((label) => ({
        from: label.dataset.from,
        to: label.dataset.to,
        text: label.textContent ?? '',
        box: boxOf(label),
      })),
      marker: (() => {
        const key = diagram.querySelector('[data-highlight] .kf-key');
        return key ? visible(key) : false;
      })(),
      // KF16, as KD12: every kind of text the flow writes, each on its own paper.
      inks: [
        '.kf-label',
        '.kf-note',
        '.kf-goes',
        '.kf-question',
        '.kf-key',
        '.kf-edge-label',
        'figcaption',
      ].flatMap((selector) => {
        const element = diagram.querySelector(selector);
        if (!element || !visible(element)) return [];
        return [{ selector, ink: getComputedStyle(element).color, paper: paperOf(element) }];
      }),
    };
  });
}

/** Whether two page boxes share more than a pixel of area. */
function overlap(a, b) {
  return (
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
  );
}

/** Whether an axis-aligned segment runs through the inside of a box (its edge is allowed). */
function crosses([x1, y1], [x2, y2], box) {
  const inner = {
    left: box.left + 2,
    top: box.top + 2,
    right: box.right - 2,
    bottom: box.bottom - 2,
  };
  const left = Math.min(x1, x2);
  const right = Math.max(x1, x2);
  const top = Math.min(y1, y2);
  const bottom = Math.max(y1, y2);
  return right >= inner.left && left <= inner.right && bottom >= inner.top && top <= inner.bottom;
}

/**
 * Whether two axis-aligned segments run along the same line for more than a couple of pixels.
 * Crossing is fine; lying on top of each other makes two routes read as one.
 */
function collinear([ax1, ay1], [ax2, ay2], [bx1, by1], [bx2, by2]) {
  const along = (a1, a2, b1, b2) =>
    Math.min(Math.max(a1, a2), Math.max(b1, b2)) - Math.max(Math.min(a1, a2), Math.min(b1, b2)) > 2;
  const flatA = Math.abs(ay1 - ay2) < 0.5;
  const flatB = Math.abs(by1 - by2) < 0.5;
  if (flatA && flatB) return Math.abs(ay1 - by1) < 1.5 && along(ax1, ax2, bx1, bx2);
  const uprightA = Math.abs(ax1 - ax2) < 0.5;
  const uprightB = Math.abs(bx1 - bx2) < 0.5;
  if (uprightA && uprightB) return Math.abs(ax1 - bx1) < 1.5 && along(ay1, ay2, by1, by2);
  return false;
}

/** Whether a point lies on an axis-aligned segment, ends included, within 1.5px. */
function touches([x, y], [x1, y1], [x2, y2]) {
  const within = (value, a, b) => value >= Math.min(a, b) - 1.5 && value <= Math.max(a, b) + 1.5;
  if (Math.abs(y1 - y2) < 0.5) return Math.abs(y - y1) < 1.5 && within(x, x1, x2);
  if (Math.abs(x1 - x2) < 0.5) return Math.abs(x - x1) < 1.5 && within(y, y1, y2);
  return false;
}

/** Whether a point lies on a box's outline, within `slack` px. */
function onEdge([x, y], box, slack = 3) {
  const inX = x >= box.left - slack && x <= box.right + slack;
  const inY = y >= box.top - slack && y <= box.bottom + slack;
  const nearX = Math.abs(x - box.left) <= slack || Math.abs(x - box.right) <= slack;
  const nearY = Math.abs(y - box.top) <= slack || Math.abs(y - box.bottom) <= slack;
  return (inX && nearY) || (inY && nearX);
}

/**
 * Pairs of connectors a reader could mistake for one route: two that share neither their source
 * nor their target, yet run along the same line or meet at a corner of either. Crossing is fine.
 * Sharing is fine from one source (its branches) or into one target (a merge). Each connector is
 * `{ from, to, points }` with axis-aligned segments between its points.
 */
export function connectorClashes(connectors) {
  const segments = (c) => c.points.slice(1).map((end, i) => [c.points[i], end]);
  const cornerOn = (c, d) =>
    c.points.slice(1, -1).some((corner) => segments(d).some(([p, q]) => touches(corner, p, q)));
  const clashes = [];
  for (const [at, a] of connectors.entries()) {
    for (const b of connectors.slice(at + 1)) {
      if (a.from === b.from || a.to === b.to) continue;
      const shared = segments(a).some(([p, q]) =>
        segments(b).some(([r, t]) => collinear(p, q, r, t)),
      );
      if (shared || cornerOn(a, b) || cornerOn(b, a)) {
        clashes.push([`${a.from}>${a.to}`, `${b.from}>${b.to}`]);
      }
    }
  }
  return clashes;
}

/**
 * Every claim KF16 makes of one route's flow, at one width and scheme. The fit checks KD10 shares
 * with sequences are made by the caller. `wideAt` and `narrowAt` are the widths at which the flow
 * must be in each form.
 */
export async function checkKataFlow(page, where, size, { wideAt, narrowAt }, failures) {
  const flow = await readFlow(page);
  if (!flow) {
    failures.push(`${where} has no Kata flow to measure`);
    return;
  }

  let source;
  try {
    source = JSON.parse(flow.source);
  } catch {
    failures.push(`${where} shows no readable Kata flow source to check the drawing against`);
    return;
  }
  const pairs = new Set(source.edges.map((edge) => `${edge.from}>${edge.to}`));

  if (!flow.marker) failures.push(`${where} shows no marker on the Kata flow's key step`);
  if (size.width === narrowAt && flow.layout !== 'narrow') {
    failures.push(`${where} draws the Kata flow ${flow.layout}, expected one row per node`);
  }
  if (size.width === wideAt && flow.layout !== 'wide') {
    failures.push(`${where} draws the Kata flow ${flow.layout}, expected its grid at full width`);
  }

  if (flow.layout === 'wide') {
    const box = new Map(flow.nodes.map((node) => [node.id, node.box]));
    for (const [at, a] of flow.nodes.entries()) {
      for (const b of flow.nodes.slice(at + 1)) {
        if (overlap(a.box, b.box))
          failures.push(`${where} draws Kata flow nodes ${a.id} and ${b.id} overlapping`);
      }
    }

    const drawn = new Set(flow.connectors.map((connector) => `${connector.from}>${connector.to}`));
    for (const pair of pairs) {
      if (!drawn.has(pair)) failures.push(`${where} draws no connector for Kata flow edge ${pair}`);
    }
    if (flow.connectors.length !== pairs.size) {
      failures.push(
        `${where} draws ${flow.connectors.length} Kata flow connector(s) for ${pairs.size} edge(s)`,
      );
    }

    for (const connector of flow.connectors) {
      const name = `${connector.from}>${connector.to}`;
      const points = connector.points;
      const target = box.get(connector.to);
      if (points.length < 2 || !target) {
        failures.push(`${where} draws Kata flow connector ${name} with no route`);
        continue;
      }
      if (!onEdge(points.at(-1), target)) {
        failures.push(`${where} ends Kata flow connector ${name} off its target's box`);
      }
      for (const node of flow.nodes) {
        if (node.id === connector.from || node.id === connector.to) continue;
        for (let at = 1; at < points.length; at += 1) {
          if (crosses(points[at - 1], points[at], node.box)) {
            failures.push(`${where} draws Kata flow connector ${name} through node ${node.id}`);
            break;
          }
        }
      }
    }

    for (const [a, b] of connectorClashes(flow.connectors)) {
      failures.push(
        `${where} draws Kata flow connectors ${a} and ${b} along one line or joined at a corner`,
      );
    }

    // A label on another route's line reads as that route's label.
    for (const label of flow.labels) {
      for (const connector of flow.connectors) {
        if (connector.from === label.from || connector.to === label.to) continue;
        const on = connector.points
          .slice(1)
          .some((end, i) => crosses(connector.points[i], end, label.box));
        if (on) {
          failures.push(
            `${where} puts Kata flow label "${label.text}" on connector ${connector.from}>${connector.to}`,
          );
        }
      }
    }

    for (const [at, label] of flow.labels.entries()) {
      for (const node of flow.nodes) {
        if (overlap(label.box, node.box)) {
          failures.push(`${where} puts Kata flow label "${label.text}" over node ${node.id}`);
        }
      }
      for (const other of flow.labels.slice(at + 1)) {
        if (overlap(label.box, other.box)) {
          failures.push(
            `${where} puts Kata flow labels "${label.text}" and "${other.text}" over each other`,
          );
        }
      }
    }
  }

  if (!flow.inks.some((one) => one.selector === '.kf-label')) {
    failures.push(`${where} shows no Kata flow text to measure`);
  }
  for (const { selector, ink: inkValue, paper: paperValue } of flow.inks) {
    const ink = rgb(inkValue);
    const paper = rgb(paperValue);
    if (!ink || !paper) {
      failures.push(`${where} cannot measure Kata flow ${selector}: ${inkValue} on ${paperValue}`);
    } else if (contrast(ink, paper) < 4.5) {
      failures.push(
        `${where} draws Kata flow ${selector} at ${contrast(ink, paper).toFixed(2)}:1 ` +
          `(${inkValue} on ${paperValue}), below 4.5:1`,
      );
    }
  }
}
