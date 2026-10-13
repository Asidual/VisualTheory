import { useEffect, useId, useRef } from 'react';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import { formatNumber } from '../../components/lab-kit/format';
import { px } from '../../components/lab-kit/svg-utils';
import { opSymbol, opNodes, plainName, type BackStep, type Graph, type NodeDef, type Values } from './model';

const NW = 108;
const NH = 64;
const COL = 140;
const ROW = 84;
const PAD = 18;
/** Below this width the graph scrolls horizontally instead of shrinking (the text must stay readable). */
const MIN_READABLE_WIDTH = 800;

export const graphSize = (graph: Graph): { width: number; height: number } => {
  const cols = Math.max(...graph.nodes.map((n) => n.col));
  const rows = Math.max(...graph.nodes.map((n) => n.row));
  return { width: PAD * 2 + cols * COL + NW, height: PAD * 2 + rows * ROW + NH };
};

const nodeX = (n: NodeDef) => PAD + n.col * COL;
const nodeY = (n: NodeDef) => PAD + n.row * ROW;

interface Props {
  graph: Graph;
  /** Values of every node (the full forward pass); only the computed ones are drawn. */
  values: Values;
  /** How many op nodes the forward pass has computed so far. */
  forwardDone: number;
  /** Gradients known so far. */
  grads: Values;
  /** How many backward steps are done, and the steps themselves. */
  backwardDone: number;
  backSteps: readonly BackStep[];
  ariaLabel: string;
  regionLabel: string;
  testId?: string;
}

/** Micrograd-style computational graph: nodes with value and gradient, edges with the local derivative. */
export default function GraphView({ graph, values, forwardDone, grads, backwardDone, backSteps, ariaLabel, regionLabel, testId }: Props) {
  const uid = useId().replace(/:/g, '');
  const arrowId = `arrow${uid}`;
  const arrowDoneId = `arrowdone${uid}`;
  const { width, height } = graphSize(graph);

  const ops = opNodes(graph);
  const computed = new Set<string>(graph.nodes.filter((n) => n.op === 'leaf').map((n) => n.id));
  ops.slice(0, forwardDone).forEach((n) => computed.add(n.id));
  const justComputed = backwardDone === 0 && forwardDone > 0 ? ops[forwardDone - 1].id : null;

  // Backward steps are indexed 0 (seed), 1.. (one per op node in reverse order).
  const currentStep = backwardDone > 0 ? backSteps[backwardDone - 1] : null;
  const stepIndexOf = new Map<string, number>();
  backSteps.forEach((s, i) => {
    if (s.kind === 'propagate') stepIndexOf.set(s.node, i);
  });
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));

  const edges = graph.nodes.flatMap((node) =>
    node.inputs.map((inputId, k) => {
      const from = byId.get(inputId) as NodeDef;
      const sx = nodeX(from) + NW;
      const sy = nodeY(from) + NH / 2;
      const ex = nodeX(node);
      const ey = nodeY(node) + NH / 2 + (k - (node.inputs.length - 1) / 2) * 14;
      const dx = (ex - sx) / 2;
      const stepIndex = stepIndexOf.get(node.id);
      const processed = stepIndex !== undefined && stepIndex < backwardDone;
      const active = currentStep?.kind === 'propagate' && currentStep.node === node.id;
      const local = processed ? backSteps[stepIndex].contributions[k].local : null;
      return { key: `${inputId}-${node.id}-${k}`, sx, sy, ex, ey, dx, processed, active, local };
    }),
  );

  // On narrow screens the graph scrolls: keep the node that is being computed (or back-propagated) in view.
  const scrollRef = useRef<HTMLDivElement>(null);
  const focusNode = currentStep?.node ?? justComputed;
  useEffect(() => {
    const box = scrollRef.current;
    if (!box || !focusNode || box.scrollWidth <= box.clientWidth + 1 || typeof box.scrollTo !== 'function') return;
    const target = box.querySelector(`[data-node="${focusNode}"]`);
    if (!target) return;
    const boxRect = box.getBoundingClientRect();
    const nodeRect = target.getBoundingClientRect();
    const delta = nodeRect.left + nodeRect.width / 2 - (boxRect.left + boxRect.width / 2);
    box.scrollTo({ left: box.scrollLeft + delta, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [focusNode]);

  return (
    <div ref={scrollRef} className="bp-scroll" tabIndex={0} role="region" aria-label={regionLabel}>
      <svg
        className="bp-graph"
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', minWidth: Math.min(width, MIN_READABLE_WIDTH), maxWidth: width }}
        role="img"
        aria-label={ariaLabel}
        data-testid={testId}
      >
        <defs>
          <marker id={arrowId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path className="bp-arrow" d="M0 0L10 5L0 10z" />
          </marker>
          <marker id={arrowDoneId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path className="bp-arrow-done" d="M0 0L10 5L0 10z" />
          </marker>
        </defs>
        <g aria-hidden="true">
          {edges.map((e) => (
            <g key={e.key}>
              <path
                className={`bp-edge${e.processed ? ' bp-edge-done' : ''}${e.active ? ' bp-edge-active' : ''}`}
                d={`M${px(e.sx)} ${px(e.sy)}C${px(e.sx + e.dx)} ${px(e.sy)} ${px(e.ex - e.dx)} ${px(e.ey)} ${px(e.ex - 1)} ${px(e.ey)}`}
                markerEnd={`url(#${e.processed ? arrowDoneId : arrowId})`}
              />
            </g>
          ))}
          {edges.map(
            (e) =>
              e.local !== null && (
                <text key={`${e.key}-label`} className="bp-edge-label" x={px((e.sx + e.ex) / 2)} y={px((e.sy + e.ey) / 2 - 5)}>
                  ×{formatNumber(e.local, 3)}
                </text>
              ),
          )}
          {graph.nodes.map((node) => {
            const x = nodeX(node);
            const y = nodeY(node);
            const known = computed.has(node.id);
            const isOp = node.op !== 'leaf';
            const grad = grads[node.id];
            const classes = [
              'bp-node',
              isOp ? 'bp-node-op' : '',
              node.param ? 'bp-node-param' : '',
              known ? '' : 'bp-node-pending',
              justComputed === node.id ? 'bp-node-forward' : '',
              currentStep?.node === node.id ? 'bp-node-backward' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <g key={node.id} data-node={node.id}>
                <rect className={classes} x={x} y={y} width={NW} height={NH} rx={isOp ? 16 : 4} />
                <text className="bp-name" x={x + 10} y={y + 18}>
                  {plainName(node.id)}
                </text>
                <text className="bp-glyph" x={x + NW - 10} y={y + 18}>
                  {isOp ? opSymbol[node.op] : node.param ? 'θ' : ''}
                </text>
                <text className={`bp-val${known ? '' : ' bp-val-pending'}`} x={x + NW - 10} y={y + 38}>
                  {known ? formatNumber(values[node.id], 3) : '?'}
                </text>
                <text className="bp-g-label" x={x + 10} y={y + 55}>
                  {grad === undefined ? '' : `∂L/∂${plainName(node.id)}`}
                </text>
                <text className="bp-g-val" x={x + NW - 10} y={y + 55}>
                  {grad === undefined ? '' : formatNumber(grad, 3)}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
