import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { FlowDiagram, FlowNode } from './kataDiagram.js';
import { gridCell, layoutFlow, type FlowLayout } from './flowLayout.js';
import {
  FLOW_GAP_REM,
  guttersOf,
  neededWidth,
  routeFlow,
  type Box,
  type Connector,
  type EdgeLabel,
} from './flowRoutes.js';

/**
 * A Kata flow, drawn from this page's own elements (docs/specs/kata-flowcharts.md KF10 to KF15,
 * ADR 0027).
 *
 * The nodes are always one ordered list, and each says in words where the flow goes from it, so a
 * screen reader and the narrow form need nothing else. Where the box is wide enough for the grid,
 * the same list items are placed on it and the connectors are drawn over them from their measured
 * boxes. The decision is measured rather than a container query because a flow's needed width
 * depends on its layout. Until the box has been measured, and wherever it cannot be (jsdom), the
 * flow stays a list.
 */
export function KataFlowRegion({
  diagram,
  label,
  describedBy,
}: {
  readonly diagram: FlowDiagram;
  /** The region's name, "Diagram <n>: Flowchart" and its place (KF15). */
  readonly label: string;
  readonly describedBy?: string | undefined;
}) {
  const layout = useMemo(() => layoutFlow(diagram), [diagram]);
  const figure = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  const [drawing, setDrawing] = useState<Drawing | null>(null);

  // Wide or narrow, from the width the figure is given. Switching form changes the page's height,
  // which can bring in or take away the window's scrollbar and so move the figure's width by that
  // much; going wide only with room to spare keeps the two forms from taking turns.
  useLayoutEffect(() => {
    const element = figure.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const decide = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const width = element.clientWidth;
      const needed = neededWidth(layout, diagram.direction, rem);
      setWide((was) => width > 0 && width >= needed + (was ? 0 : SPARE_PX));
    };
    decide();
    const observer = new ResizeObserver(decide);
    observer.observe(element);
    return () => observer.disconnect();
  }, [layout, diagram.direction]);

  // In the wide form, the connectors follow the boxes as laid out, and again whenever they move
  // (a font arriving late, a resize).
  useLayoutEffect(() => {
    const element = canvas.current;
    if (!wide || !element || typeof ResizeObserver === 'undefined') {
      setDrawing(null);
      return;
    }
    const measure = () => {
      const next = drawingOf(element, layout, diagram.direction);
      setDrawing((current) => (sameDrawing(current, next) ? current : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [wide, layout, diagram.direction]);

  const number = new Map(diagram.nodes.map((node, at) => [node.id, at + 1]));
  const grid = wide ? gridStyle(layout, diagram.direction) : undefined;

  return (
    <div
      className="kata-diagram"
      data-kind="flow"
      data-layout={wide ? 'wide' : 'narrow'}
      data-direction={diagram.direction}
      role="region"
      aria-label={label}
      aria-describedby={describedBy}
    >
      <figure className="kf-figure" ref={figure}>
        <div className="kf-canvas" ref={canvas}>
          {/* `role="list"`: with its markers styled off, Safari stops exposing a list as one. */}
          <ol className="kf-nodes" role="list" style={grid}>
            {diagram.nodes.map((node, at) => (
              <NodeItem
                key={node.id}
                node={node}
                number={at + 1}
                goes={goesFrom(node.id, layout, number)}
                style={wide ? placed(layout.cells.get(node.id)!, diagram.direction) : undefined}
              />
            ))}
          </ol>
          {wide && drawing ? <Connectors drawing={drawing} /> : null}
        </div>
        {diagram.caption ? (
          <figcaption className="kd-caption">
            <strong>{diagram.caption.lead}</strong> {diagram.caption.text}
          </figcaption>
        ) : null}
      </figure>
    </div>
  );
}

/** More than any scrollbar is wide: the margin a flow needs before it goes wide. */
const SPARE_PX = 24;

interface Drawing {
  readonly width: number;
  readonly height: number;
  readonly connectors: readonly Connector[];
  readonly labels: readonly EdgeLabel[];
}

/** Where each node's box is, relative to the canvas, and the routes between them. */
function drawingOf(
  canvas: HTMLElement,
  layout: FlowLayout,
  direction: FlowDiagram['direction'],
): Drawing {
  const origin = canvas.getBoundingClientRect();
  const boxes = new Map<string, Box>();
  for (const item of canvas.querySelectorAll<HTMLElement>('li.kf-node')) {
    const box = item.getBoundingClientRect();
    boxes.set(item.dataset.id!, {
      left: box.left - origin.left,
      top: box.top - origin.top,
      width: box.width,
      height: box.height,
    });
  }
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return {
    width: origin.width,
    height: origin.height,
    ...routeFlow(layout, direction, boxes, FLOW_GAP_REM * rem),
  };
}

function sameDrawing(a: Drawing | null, b: Drawing): boolean {
  return a !== null && JSON.stringify(a) === JSON.stringify(b);
}

/** The grid the nodes sit on in the wide form: one track per column (or per rank, going right). */
function gridStyle(layout: FlowLayout, direction: FlowDiagram['direction']): CSSProperties {
  const across = direction === 'down' ? layout.width : layout.ranks;
  const gutters = guttersOf(layout);
  return {
    '--kf-columns': across,
    '--kf-gutter-start': `${gutters.start}rem`,
    '--kf-gutter-end': `${gutters.end}rem`,
  } as CSSProperties;
}

function placed(cell: { rank: number; column: number }, direction: FlowDiagram['direction']) {
  const at = gridCell(cell, direction);
  return { gridRow: at.row, gridColumn: at.column } satisfies CSSProperties;
}

/** KF11: where the flow goes from one node, one entry per edge in the order written. */
function goesFrom(id: string, layout: FlowLayout, number: ReadonlyMap<string, number>): string[] {
  const out = layout.edges.filter((edge) => edge.from === id);
  if (out.length === 0) return ['End'];
  return out.map((edge) => {
    const step = `step ${number.get(edge.to)}`;
    const where = edge.kind === 'back' ? `back to ${step}` : step;
    return edge.label === undefined ? `→ ${where}` : `${edge.label} → ${where}`;
  });
}

function NodeItem({
  node,
  number,
  goes,
  style,
}: {
  readonly node: FlowNode;
  readonly number: number;
  readonly goes: readonly string[];
  readonly style: CSSProperties | undefined;
}) {
  return (
    <li
      className="kf-node"
      data-id={node.id}
      data-question={node.question ? '' : undefined}
      data-highlight={node.highlight ? '' : undefined}
      style={style}
    >
      {/* Read as "Step 3:", as a sequence's steps are: unstyled list numbers are not exposed. */}
      <span className="kf-number">
        <span className="kd-sr">Step </span>
        {number}
        <span className="kd-sr">: </span>
      </span>
      {node.question ? (
        <>
          <span className="kf-question">Question</span>
          <span className="kd-sr"> </span>
        </>
      ) : null}
      {node.highlight ? (
        <>
          <span className="kf-key">Key step</span>
          <span className="kd-sr"> </span>
        </>
      ) : null}
      <span className="kf-label">{node.label}</span>
      {node.note ? (
        <>
          <span className="kd-sr"> </span>
          <span className="kf-note">{node.note}</span>
        </>
      ) : null}
      <span className="kd-sr"> </span>
      <span className="kf-goes">
        {goes.map((entry, at) => (
          <span key={at} className="kf-go">
            {at > 0 ? <span className="kd-sr">; </span> : null}
            {entry}
          </span>
        ))}
      </span>
    </li>
  );
}

/** The connectors and their labels, over the grid. Decorative: each node's text says the same. */
function Connectors({ drawing }: { readonly drawing: Drawing }) {
  // One arrowhead per flow: an id shared by two flows on one page would point at the first's.
  const head = `kf-head-${useId().replace(/:/g, '')}`;
  return (
    <>
      <svg
        className="kf-connectors"
        aria-hidden="true"
        width={drawing.width}
        height={drawing.height}
        viewBox={`0 0 ${drawing.width} ${drawing.height}`}
      >
        <defs>
          <marker
            id={head}
            className="kf-head"
            viewBox="0 0 10 10"
            refX="10"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" />
          </marker>
        </defs>
        {drawing.connectors.map((connector) => (
          <path
            key={JSON.stringify([connector.from, connector.to])}
            className="kf-connector"
            data-from={connector.from}
            data-to={connector.to}
            data-kind={connector.kind}
            d={connector.points
              .map(([x, y], at) => `${at === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
              .join(' ')}
            markerEnd={`url(#${head})`}
          />
        ))}
      </svg>
      {drawing.labels.map((label) => (
        <span
          key={JSON.stringify([label.from, label.to])}
          className="kf-edge-label"
          aria-hidden="true"
          data-from={label.from}
          data-to={label.to}
          style={{ left: label.x, top: label.y }}
        >
          {label.lines.map((line, at) => (
            <span key={at} className="kf-edge-line">
              {line}
            </span>
          ))}
        </span>
      ))}
    </>
  );
}
