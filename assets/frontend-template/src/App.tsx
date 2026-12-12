import {
  Background,
  Controls,
  Edge,
  Handle,
  getBezierPath,
  getSmoothStepPath,
  MarkerType,
  MiniMap,
  Node,
  NodeProps,
  Position,
  ReactFlow,
  type ReactFlowInstance,
  useUpdateNodeInternals,
  useNodesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import clsx from 'clsx';
import { Download, EyeOff, Network, RotateCcw, Search, Undo2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import codeboarding from './examples/codeboarding.json';
import library from './examples/library.json';
import { decisionText, discover, restoreHistory, reviewStep, type Excerpt, type History, type ReviewAction } from './review';

type ConceptData = {
  title: string;
  layer: string;
  summary: string;
  examples: string[];
  sourceUrl?: string;
  excerpt?: Excerpt;
  group?: string;
  active?: boolean;
  dimmed?: boolean;
  connected?: boolean;
};

type ConceptNode = Node<ConceptData, 'concept'>;
type NodePosition = { x: number; y: number };
type SavedPositions = Record<string, NodePosition>;
type LayoutScope = 'global' | 'view';
type ViewId = 'global' | 'workflow';

type WorkbenchState = {
  version: 3;
  globalPositions: SavedPositions;
  viewPositions: Partial<Record<ViewId, SavedPositions>>;
  hiddenNodeIdsByView: Partial<Record<ViewId, string[]>>;
  history?: History;
  showAllLabels?: boolean;
};

const example = new URLSearchParams(window.location.search).get('example');
const isCodeBoardingExample = example === 'codeboarding';
const isLibrary = example === 'library';
const groupNames = isLibrary ? library.groups : isCodeBoardingExample ? ['入口与调度', '分析与回退', '产物与导出'] : ['目标', '协作', '执行'];
function loadMatches() {
  if (!isLibrary) return { matches: [] };
  try {
    return { matches: discover(library.excerpts, library.rules) };
  } catch (err) {
    return { matches: [], error: err instanceof Error ? err.message : '请检查材料和规则' };
  }
}
const { matches, error: libraryError } = loadMatches();
const entrance = matches.find(m => m.ruleId === 'gate');
const sourceRoot = `https://github.com/CodeBoarding/CodeBoarding/blob/${codeboarding.commit}/`;
const legacyCodeKey = `concept-map-webapp-builder:v3:codeboarding:${codeboarding.commit}`;
const workbenchStateKey = isLibrary ? `concept-map-webapp-builder:v3:${library.id}` : isCodeBoardingExample
  ? `${legacyCodeKey}:layout-2`
  : 'concept-map-webapp-builder:v3:workbench-state';
const nodeBox = isLibrary ? { width: 256, height: 144, gap: 32 } : { width: 280, height: 190, gap: 72 };
const noHiddenNodes: string[] = [];

const views: Array<{ id: ViewId; label: string; description: string }> = isLibrary ? [
  { id: 'global', label: '全部线索', description: '比较夜读留言和馆内规定。' },
  ...(entrance ? [{ id: 'workflow' as const, label: '入口对照', description: '只核对入口时段。' }] : []),
] : [
  { id: 'global', label: '全局图', description: '所有节点共享的默认空间。' },
  { id: 'workflow', label: '流程图', description: '示例独立视图，可保存自己的节点位置。' },
];

const viewNodeIds: Record<ViewId, string[]> = isLibrary ? {
  global: libraryError ? [] : library.excerpts.map(e => e.id), workflow: entrance ? [entrance.source, entrance.target] : [],
} : isCodeBoardingExample ? codeboarding.views : {
  global: ['human-intent', 'agent', 'tool'],
  workflow: ['human-intent', 'agent', 'tool'],
};

const layerColors: Record<string, string> = {
  读者留言: '#235584', 现场记录: '#235584', 馆务公告: '#076457', 使用指南: '#076457',
  实践: '#9a420a',
  接口: '#10b981',
  模型: '#3b82f6',
  智能体: '#7733a2',
  协议: '#06b6d4',
  知识: '#65a30d',
  执行: '#945009',
  基础设施: '#64748b',
};

const fallbackStep = 0.24; // Keep the long return line clear of the generator's output label.
const examplePositions = new Map(codeboarding.ranks.flatMap((ids, rank) =>
  ids.map((id, row) => [id, { x: rank * 536, y: row * 406 }] as const),
));
const initialNodes: ConceptNode[] = libraryError ? [] : isLibrary ? library.excerpts.map((e, i) => {
  const item = node(e.id, i % 3 * 330, Math.floor(i / 3) * 268, e.source, e.label, e.summary, [e.analogy, e.gap]);
  return { ...item, data: { ...item.data, excerpt: e } };
}) : isCodeBoardingExample ? codeboarding.nodes.map(
  ([id, , layer, title, summary, analogy, behavior, impact, anchor]) => {
    const { x, y } = examplePositions.get(id)!;
    const item = node(id, x, y, layer, title, summary, [analogy, behavior, impact]);
    return { ...item, data: { ...item.data, sourceUrl: sourceRoot + anchor } };
  },
) : [
  node('human-intent', 0, 0, '实践', '人类意图', '把这组示例数据替换成用户提供的图谱对象。', ['目标', '约束', '反馈']),
  node('agent', 420, 180, '智能体', '智能体', '负责规划、使用工具，并根据反馈迭代的执行者。', ['规划者', '编码者', '审阅者']),
  node('tool', 840, 360, '执行', '工具', '智能体可以调用的观察或执行能力。', ['浏览器', '脚本', 'API']),
];

const initialEdges: Edge[] = isLibrary ? matches.map(({ id, source, target, label, explanation, basis }) => ({
  ...edge(source, target, label), id, data: { explanation, basis },
})) : isCodeBoardingExample ? codeboarding.edges.map(
  ([id, source, target, label, explanation, basis, anchor]) => ({
    ...edge(source, target, label),
    id,
    data: { explanation, basis, sourceUrl: sourceRoot + anchor },
  }),
) : [
  edge('human-intent', 'agent', '委托目标'),
  edge('agent', 'tool', '通过工具执行'),
];

function node(id: string, x: number, y: number, layer: string, title: string, summary: string, examples: string[]): ConceptNode {
  return { id, type: 'concept', position: { x, y }, zIndex: 2, data: { title, layer, summary, examples } };
}

// Keep ports stable across manual drags. The long fallback uses the corridor between rows.
function ports(source: string, target: string): [Position, Position] {
  if (isLibrary) return [Position.Bottom, Position.Top];
  if (!isCodeBoardingExample) return [Position.Right, Position.Left];
  const a = examplePositions.get(source)!;
  const b = examplePositions.get(target)!;
  if (a.y < b.y) return [Position.Bottom, Position.Top];
  if (a.y > b.y) return [Position.Top, Position.Bottom];
  return a.x < b.x ? [Position.Right, Position.Left] : [Position.Left, Position.Right];
}

function edge(source: string, target: string, label: string): Edge {
  const [outgoing, incoming] = ports(source, target);
  return {
    id: `${source}-${target}`,
    source,
    target,
    label,
    sourceHandle: outgoing + '-out',
    targetHandle: incoming + '-in',
    ...(outgoing === Position.Top ? { type: 'smoothstep' as const, pathOptions: { stepPosition: fallbackStep } }
      : { type: 'default' as const }),
    markerEnd: { type: MarkerType.ArrowClosed },
    zIndex: 0,
    style: { strokeWidth: 2 },
    labelStyle: { fill: '#334155', fontSize: 12, fontWeight: 800 },
    labelBgStyle: { fill: '#ffffff', fillOpacity: 0.94 },
    labelBgPadding: [8, 5],
  };
}

function emptyWorkbenchState(): WorkbenchState {
  return { version: 3, globalPositions: {}, viewPositions: {}, hiddenNodeIdsByView: {} };
}

function loadWorkbenchState(): WorkbenchState {
  if (typeof window === 'undefined') return emptyWorkbenchState();
  try {
    const saved = window.localStorage.getItem(workbenchStateKey);
    const raw = saved ?? (isCodeBoardingExample ? window.localStorage.getItem(legacyCodeKey) : null);
    if (!raw) return emptyWorkbenchState();
    const parsed = JSON.parse(raw) as WorkbenchState;
    if (parsed.version !== 3) return emptyWorkbenchState();
    const history = restoreHistory(parsed.history, initialNodes.map(n => n.id), initialEdges.map(e => e.id), groupNames);
    const ids = new Set(initialNodes.map(n => n.id));
    const clean = (positions?: SavedPositions) => Object.fromEntries(Object.entries(positions ?? {})
      .filter(([id, p]) => ids.has(id) && Number.isFinite(p?.x) && Number.isFinite(p?.y)));
    const result = { ...emptyWorkbenchState(), history, showAllLabels: parsed.showAllLabels === true };
    // The old, tighter code graph has different routing. Keep its review and hidden IDs
    // but leave the original coordinates in the old key for users of the previous version.
    if (saved) result.globalPositions = clean(parsed.globalPositions);
    for (const { id } of views) {
      const hidden = parsed.hiddenNodeIdsByView?.[id];
      const valid = viewNodeIds[id].filter(n => Array.isArray(hidden) && hidden.includes(n));
      result.hiddenNodeIdsByView[id] = valid.length < viewNodeIds[id].length ? valid : [];
      if (saved) result.viewPositions[id] = clean(parsed.viewPositions?.[id]);
    }
    return result;
  } catch {
    return emptyWorkbenchState();
  }
}

const emptyHistory: History = { past: [], current: { groups: {}, decisions: {} }, future: [] };

function getPositionsForScope(state: WorkbenchState, viewId: ViewId, scope: LayoutScope): SavedPositions {
  if (scope === 'global') return state.globalPositions;
  return { ...state.globalPositions, ...(state.viewPositions[viewId] ?? {}) };
}

function savePositionsForScope(state: WorkbenchState, nodes: ConceptNode[], viewId: ViewId, scope: LayoutScope): WorkbenchState {
  const positions = Object.fromEntries(nodes.map((node) => [node.id, node.position]));
  if (scope === 'global') return { ...state, globalPositions: positions };
  return { ...state, viewPositions: { ...state.viewPositions, [viewId]: positions } };
}

function applyPositions(nodes: ConceptNode[], positions: SavedPositions): ConceptNode[] {
  return nodes.map((node) => ({ ...node, position: positions[node.id] ?? node.position, zIndex: 2 }));
}

function nodesOverlap(a: ConceptNode, b: ConceptNode) {
  return Math.abs(a.position.x - b.position.x) < nodeBox.width + nodeBox.gap && Math.abs(a.position.y - b.position.y) < nodeBox.height + nodeBox.gap;
}

function repelOverlappingNodes(nodes: ConceptNode[]) {
  const next = nodes.map((node) => ({ ...node, position: { ...node.position }, zIndex: 2 }));
  for (let pass = 0; pass < 10; pass += 1) {
    let moved = false;
    for (let i = 0; i < next.length; i += 1) {
      for (let j = i + 1; j < next.length; j += 1) {
        if (!nodesOverlap(next[i], next[j])) continue;
        const pushRight = next[j].position.x >= next[i].position.x;
        next[j].position = { x: next[j].position.x + (pushRight ? nodeBox.gap : -nodeBox.gap), y: next[i].position.y + nodeBox.height + nodeBox.gap };
        moved = true;
      }
    }
    if (!moved) break;
  }
  return next;
}

function buildNodesFromState(state: WorkbenchState, viewId: ViewId, scope: LayoutScope) {
  const positions = getPositionsForScope(state, viewId, scope);
  const positionedNodes = applyPositions(initialNodes, positions);
  return Object.keys(positions).length > 0 ? positionedNodes : repelOverlappingNodes(positionedNodes);
}

function ConceptNodeView({ data, id }: NodeProps<ConceptNode>) {
  const color = layerColors[data.layer] ?? '#475467';
  return (
    <div className={clsx('w-64 rounded-lg border bg-white p-4 shadow-sm', data.excerpt && 'h-36', data.active && 'ring-4 ring-sky-200', data.connected && !data.active && 'ring-2 ring-slate-200')} style={{ borderColor: data.active || data.excerpt ? color : '#d0d5dd' }}>
      {Object.values(Position).map(side => {
        const outgoing = initialEdges.some(e => e.source === id && e.sourceHandle === side + '-out');
        const incoming = initialEdges.some(e => e.target === id && e.targetHandle === side + '-in');
        return <span key={side}>
          {incoming && <Handle type="target" id={side + '-in'} position={side} style={outgoing ? { left: '30%' } : undefined} />}
          {outgoing && <Handle type="source" id={side + '-out'} position={side} style={incoming ? { left: '70%' } : undefined} />}
        </span>;
      })}
      <div className="flex items-center justify-between text-sm font-black" style={{ color }}>
        <span>{data.excerpt && data.excerpt.id + ' · '}{data.layer}</span>
        {data.group && <span className="rounded bg-slate-100 px-2 text-xs text-slate-700">{data.group}</span>}
      </div>
      <div className="mt-1 text-lg font-black text-slate-900">{data.title}</div>
      <p className="mt-2 text-sm font-medium leading-5 text-slate-600">{data.summary}</p>

    </div>
  );
}

const nodeTypes = { concept: ConceptNodeView };

// A restored node can already have dimensions when its handles are mounted.
// Re-measure only when the visible IDs change, never on selection or pan.
function MeasureHandles({ ids }: { ids: string }) {
  const update = useUpdateNodeInternals();
  useEffect(() => {
    const frame = requestAnimationFrame(() => update(JSON.parse(ids)));
    return () => cancelAnimationFrame(frame);
  }, [ids, update]);
  return null;
}

function TooltipPortal({ hovered, concept }: { hovered: { x: number; y: number; id: string } | null; concept: ConceptData | undefined }) {
  if (!hovered || !concept || typeof document === 'undefined') return null;
  return createPortal(
    <div className="pointer-events-none fixed z-[1000] max-w-xs rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm shadow-xl" style={{ left: hovered.x + 16, top: hovered.y + 16 }}>
      <div className="text-xs font-black uppercase tracking-wide text-slate-400">节点提示</div>
      <div className="mt-1 font-black text-slate-900">{concept.title}</div>
      <p className="mt-1 leading-5 text-slate-600">{concept.summary}</p>
    </div>,
    document.body,
  );
}

const exportNodeBox = { width: 256, height: isLibrary ? 144 : 168, padding: 80 };

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[char] ?? char));
}

function wrapText(value: string, maxChars: number, maxLines: number) {
  const chars = Array.from(value);
  const lines: string[] = [];
  for (let index = 0; index < chars.length && lines.length < maxLines; index += maxChars) {
    const chunk = chars.slice(index, index + maxChars).join('');
    lines.push(index + maxChars < chars.length && lines.length === maxLines - 1 ? `${chunk}...` : chunk);
  }
  return lines.length > 0 ? lines : [''];
}

function renderSvgText(lines: string[], x: number, y: number, className: string, lineHeight: number) {
  return `<text class="${className}" x="${x}" y="${y}">${lines.map((line, index) => `<tspan x="${x}" dy="${index === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`).join('')}</text>`;
}

function buildExportSvg(exportNodes: ConceptNode[], exportEdges: Edge[], viewId: ViewId, viewLabel: string) {
  const { width: nodeWidth, height: nodeHeight, padding } = exportNodeBox;
  const minX = Math.min(...exportNodes.map((node) => node.position.x));
  const minY = Math.min(...exportNodes.map((node) => node.position.y));
  const maxX = Math.max(...exportNodes.map((node) => node.position.x + nodeWidth));
  const maxY = Math.max(...exportNodes.map((node) => node.position.y + nodeHeight));
  const canvasWidth = Math.max(720, maxX - minX + padding * 2);
  const canvasHeight = Math.max(480, maxY - minY + padding * 2 + 56);
  const offset = (position: NodePosition) => ({ x: position.x - minX + padding, y: position.y - minY + padding + 56 });
  const byExportId = new Map(exportNodes.map((node) => [node.id, node]));
  const edgeMarkup = exportEdges.map((item) => {
    const source = byExportId.get(item.source);
    const target = byExportId.get(item.target);
    if (!source || !target) return '';
    const [sourcePosition, targetPosition] = ports(item.source, item.target);
    const anchor = (node: ConceptNode, side: Position, outgoing: boolean) => {
      const p = offset(node.position);
      if (side === Position.Right || side === Position.Left) {
        return { x: p.x + (side === Position.Right ? nodeWidth : 0), y: p.y + nodeHeight / 2 };
      }
      const shared = initialEdges.some(e => outgoing ? e.target === node.id && e.targetHandle === side + '-in'
        : e.source === node.id && e.sourceHandle === side + '-out');
      return { x: p.x + nodeWidth * (shared ? outgoing ? .7 : .3 : .5), y: p.y + (side === Position.Bottom ? nodeHeight : 0) };
    };
    const a = anchor(source, sourcePosition, true);
    const b = anchor(target, targetPosition, false);
    const params = { sourceX: a.x, sourceY: a.y, targetX: b.x, targetY: b.y, sourcePosition, targetPosition };
    const [path, x, y] = item.type === 'smoothstep' ? getSmoothStepPath({ ...params, stepPosition: fallbackStep }) : getBezierPath(params);
    const label = escapeXml(String(item.label ?? ''));
    const color = item.style?.stroke ?? '#475569';
    return `<path class="edge" style="stroke:${color}" stroke-dasharray="${item.style?.strokeDasharray || 'none'}" d="${path}" marker-end="url(#arrow)"/><text class="edge-label" style="fill:${color}" x="${x}" y="${y + 4}" text-anchor="middle">${label}</text>`;
  }).join('\n');
  const nodeMarkup = exportNodes.map((node) => {
    const position = offset(node.position);
    const color = layerColors[node.data.layer] ?? '#475467';
    const title = wrapText(node.data.title, 24, 2);
    const summary = wrapText(node.data.summary, 16, 3);
    return `<g class="node" transform="translate(${position.x} ${position.y})"><rect width="${nodeWidth}" height="${nodeHeight}" rx="8" fill="#ffffff" stroke="${color}" stroke-width="2"/><text class="layer" x="18" y="28" fill="${color}">${escapeXml([node.data.excerpt?.id, node.data.layer, node.data.group].filter(Boolean).join(' · '))}</text>${renderSvgText(title, 18, 58, 'title', 24)}${renderSvgText(summary, 18, 97, 'summary', 19)}</g>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}" viewBox="0 0 ${canvasWidth} ${canvasHeight}"><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#475467"/></marker><style><![CDATA[.bg{fill:#f8fafc}.heading{font:800 22px Arial, sans-serif;fill:#0f172a}.subheading{font:700 13px Arial, sans-serif;fill:#64748b}.edge{fill:none;stroke:#64748b;stroke-width:2;opacity:.88}.edge-label{font:800 12px Arial, sans-serif;fill:#334155;paint-order:stroke;stroke:#fff;stroke-width:5;stroke-linejoin:round}.layer{font:900 13px Arial, sans-serif}.title{font:900 18px Arial, sans-serif;fill:#0f172a}.summary{font:600 13px Arial, sans-serif;fill:#475467}.node{filter:drop-shadow(0 8px 18px rgba(15,23,42,.08))}]]></style></defs><rect class="bg" width="100%" height="100%"/><text class="heading" x="${padding}" y="38">${isLibrary ? '夜读入馆 · 合成样本（虚线未确认，实线已确认）' : '概念关系图'}</text><text class="subheading" x="${padding}" y="60">${escapeXml(viewLabel)} · 当前可见视图</text>${edgeMarkup}${nodeMarkup}</svg>`;
}

function savePngFile(filename: string, svg: string) {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const context = canvas.getContext('2d');
    if (!context) {
      URL.revokeObjectURL(url);
      return;
    }
    context.scale(scale, scale);
    context.fillStyle = '#f8fafc';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    canvas.toBlob((pngBlob) => {
      URL.revokeObjectURL(url);
      if (!pngBlob) return;
      const downloadUrl = URL.createObjectURL(pngBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);
    }, 'image/png');
  };
  image.onerror = () => URL.revokeObjectURL(url);
  image.src = url;
}
function dropTarget(event: MouseEvent | TouchEvent) {
  const point = 'changedTouches' in event ? event.changedTouches[0] : event;
  if (!point) return '';
  return document.elementsFromPoint(point.clientX, point.clientY)
    .find(el => el.hasAttribute('data-group'))?.getAttribute('data-group') ?? '';
}

function SourceExcerpt({ excerpt }: { excerpt: Excerpt }) {
  return <details className="excerpt">
    <summary>{excerpt.id} · {excerpt.title} · 第 {excerpt.line} 行<span>定位原文</span></summary>
    <small>{excerpt.date} · {excerpt.source} · 合成材料</small>
    {excerpt.lines.map((line, index) => <p key={index}>{index + 1}　{index + 1 === excerpt.line ? <mark>{line}</mark> : line}</p>)}
  </details>;
}

export default function App() {
  // Avoid mounting the workbench or overwriting a saved review when the fixture is invalid.
  if (libraryError) return <main className="p-6">
    <h1>无法读取夜读入馆样例</h1>
    <p role="alert">library.json · {libraryError}</p>
    <a className="underline" href="?">返回图谱模板</a>
  </main>;
  return <Workbench />;
}

function Workbench() {
  const [workbenchState, setWorkbenchState] = useState(loadWorkbenchState);
  const [viewId, setViewId] = useState<ViewId>('global');
  const [layoutScope, setLayoutScope] = useState<LayoutScope>('global');
  const [nodes, setNodes, onNodesChange] = useNodesState(buildNodesFromState(workbenchState, viewId, layoutScope));
  const [volatile, setVolatile] = useState(false);
  const [dropGroup, setDropGroup] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(() => !matchMedia('(max-width: 900px)').matches);
  const drawer = useRef<HTMLElement>(null);
  const rf = useRef<ReactFlowInstance<ConceptNode, Edge> | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const history = workbenchState.history ?? emptyHistory;
  const { groups, decisions } = history.current;
  const showAllLabels = workbenchState.showAllLabels ?? false;
  const [selectedId, setSelectedId] = useState(() =>
    viewNodeIds.global.find(id => !workbenchState.hiddenNodeIdsByView.global?.includes(id)) ?? initialNodes[0].id);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [focusMode, setFocusMode] = useState(false);
  const [hovered, setHovered] = useState<{ x: number; y: number; id: string } | null>(null);

  const hiddenIds = workbenchState.hiddenNodeIdsByView[viewId] ?? noHiddenNodes;
  const viewIds = useMemo(() => new Set(viewNodeIds[viewId]), [viewId]);
  const available = nodes.filter(n => viewIds.has(n.id) && !hiddenIds.includes(n.id));
  const visibleNodeIds = new Set(available.map(n => n.id));
  const availableEdges = initialEdges.filter(e => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target));
  const byId = useMemo(() => new Map(initialNodes.map((node) => [node.id, node.data])), []);
  const selected = byId.get(selectedId) ?? initialNodes[0].data;
  const selectedEvidenceEdge = availableEdges.find(e => e.id === selectedEdgeId);

  useEffect(() => {
    try { localStorage.setItem(workbenchStateKey, JSON.stringify(workbenchState)); }
    catch { setVolatile(true); }
  }, [workbenchState]);

  const review = useCallback((action: ReviewAction) => {
    setWorkbenchState(state => ({ ...state, history: reviewStep(state.history ?? emptyHistory, action) }));
  }, []);

  // Keep React Flow's measured dimensions and handle bounds when restoring a layout.
  const restorePositions = useCallback((saved: ConceptNode[]) => {
    const positions = new Map(saved.map(n => [n.id, n.position]));
    setNodes(current => {
      if (current.every(n => n.position.x === positions.get(n.id)?.x && n.position.y === positions.get(n.id)?.y)) return current;
      return current.map(n => ({ ...n, position: positions.get(n.id) ?? n.position }));
    });
  }, [setNodes]);
  useEffect(() => {
    restorePositions(buildNodesFromState(workbenchState, viewId, layoutScope));
  }, [layoutScope, restorePositions, viewId, workbenchState.globalPositions, workbenchState.viewPositions]);

  useEffect(() => {
    drawer.current?.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [selectedId, selectedEdgeId, drawerOpen]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.isComposing || (e.target as Element)?.closest('input,select,textarea,[contenteditable]')) return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'z') { e.preventDefault(); review({ kind: e.shiftKey ? 'redo' : 'undo' }); }
        return;
      }
      if (e.altKey || e.shiftKey) return;
      if (e.key === '/') { e.preventDefault(); search.current?.focus(); }
      if (e.key.toLowerCase() === 'f') setFocusMode(on => !on);
      if (e.key === 'Escape') { setFocusMode(false); setHovered(null); }
      const target = (e.target as Element)?.closest<HTMLElement>('.react-flow__node, .react-flow__edge');
      if (target && e.key === 'Enter') {
        const id = target.dataset.id ?? target.dataset.testid?.replace(/^rf__edge-/, '');
        if (id) inspect(id, target.classList.contains('react-flow__edge'));
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [review]);

  function inspect(id: string, isEdge = false) {
    if (!isEdge) setSelectedId(id);
    setSelectedEdgeId(isEdge ? id : null);
    if (isEdge) setFocusMode(false);
    setHovered(null);
    setDrawerOpen(true);
  }

  function switchView(id: ViewId) {
    const ids = viewNodeIds[id].filter(nodeId => !workbenchState.hiddenNodeIdsByView[id]?.includes(nodeId));
    setViewId(id);
    setSelectedId(ids.includes(selectedId) ? selectedId : ids[0]);
    setSelectedEdgeId(null);
    setFocusMode(false);
  }

  const focusRoot = focusMode && selectedEvidenceEdge ? selectedEvidenceEdge.source : selectedId;
  const connectedIds = useMemo(() => {
    const ids = new Set<string>([focusRoot]);
    initialEdges.forEach((item) => {
      if (!viewIds.has(item.source) || !viewIds.has(item.target)
        || hiddenIds.includes(item.source) || hiddenIds.includes(item.target)) return;
      if (item.source === focusRoot) ids.add(item.target);
      if (item.target === focusRoot) ids.add(item.source);
    });
    return ids;
  }, [hiddenIds, focusRoot, viewIds]);

  const q = query.trim().toLowerCase();
  const visibleNodes = available.map(n => {
    const data = n.data;
    const haystack = [n.id, data.title, data.layer, data.summary, ...data.examples, data.excerpt?.title,
      ...(data.excerpt?.lines ?? []), groups[n.id]].join(' ').toLowerCase();
    const dimmed = (focusMode && !connectedIds.has(n.id)) || !haystack.includes(q);
    return { ...n, style: { opacity: dimmed ? 0.1 : 1, pointerEvents: dimmed ? 'none' as const : 'all' as const },
      focusable: !dimmed, draggable: !dimmed, data: { ...data, active: selectedEvidenceEdge ? [selectedEvidenceEdge.source, selectedEvidenceEdge.target].includes(n.id) : n.id === selectedId,
        connected: !selectedEvidenceEdge && connectedIds.has(n.id), dimmed, group: groups[n.id] } };
  });
  const visibleEdges: Edge[] = availableEdges.map(item => {
    const incident = item.source === focusRoot || item.target === focusRoot;
    const active = item.id === selectedEdgeId;
    const displayLabel = viewId === 'workflow' || showAllLabels || incident || active;
    const decision = decisions[item.id];
    const pending = decision === 'pending' || (isLibrary && !decision);
    const status = decision ? decisionText[decision] : isLibrary ? '待核对' : '';
    const label = [item.label, status].filter(Boolean).join(' · ');
    const dimmed = focusMode && !incident;
    const stroke = pending ? '#93540c' : decision ? '#076457' : '#475569';
    return { ...item, label: displayLabel ? label : undefined, ariaLabel: label, focusable: !dimmed,
      className: dimmed ? 'unrelated' : undefined,
      markerEnd: { type: MarkerType.ArrowClosed, color: stroke },
      style: { stroke, strokeWidth: active || incident ? 3 : 2, strokeDasharray: pending ? '7 5' : undefined },
      labelStyle: { ...item.labelStyle, fill: stroke, fontSize: 14 } };
  });

  const handleNodeDragStop = (event: MouseEvent | TouchEvent, dragged: ConceptNode) => {
    const group = dropTarget(event);
    setDropGroup('');
    setHovered(null);
    const previous = buildNodesFromState(workbenchState, viewId, layoutScope);
    if (group || previous.some(n => n.id !== dragged.id && nodesOverlap(n, dragged))) {
      // A tray drop classifies the card without moving its evidence anchor.
      restorePositions(previous);
      if (group) review({ kind: 'group', id: dragged.id, value: group });
      return;
    }
    const next = previous.map(n => n.id === dragged.id ? { ...n, position: dragged.position } : n);
    setWorkbenchState(state => savePositionsForScope(state, next, viewId, layoutScope));
  };

  const hideSelectedNode = useCallback(() => {
    if (visibleNodes.length <= 1 || hiddenIds.includes(selectedId)) return;
    setWorkbenchState((state) => {
      const currentHidden = state.hiddenNodeIdsByView[viewId] ?? [];
      return { ...state, hiddenNodeIdsByView: { ...state.hiddenNodeIdsByView, [viewId]: [...new Set([...currentHidden, selectedId])] } };
    });
    const fallback = visibleNodes.find((node) => node.id !== selectedId) ?? initialNodes[0];
    inspect(fallback.id);
  }, [hiddenIds, selectedId, setWorkbenchState, viewId, visibleNodes]);

  const restoreHiddenNodes = useCallback(() => {
    setWorkbenchState((state) => ({ ...state, hiddenNodeIdsByView: { ...state.hiddenNodeIdsByView, [viewId]: [] } }));
  }, [setWorkbenchState, viewId]);

  const resetLayout = useCallback(() => {
    setWorkbenchState((state) => {
      if (layoutScope === 'global') return { ...state, globalPositions: {} };
      const nextViewPositions = { ...state.viewPositions };
      delete nextViewPositions[viewId];
      return { ...state, viewPositions: nextViewPositions };
    });
  }, [layoutScope, setWorkbenchState, viewId]);

  const clearFocus = useCallback(() => {
    setFocusMode(false);
    setHovered(null);
  }, []);

  const hoveredConcept = hovered ? byId.get(hovered.id) : undefined;
  const activeView = views.find((view) => view.id === viewId) ?? views[0];

  const downloadCurrentViewImage = useCallback(() => {
    if (visibleNodes.length === 0) return;
    const svg = buildExportSvg(visibleNodes as ConceptNode[], visibleEdges, viewId, activeView.label);
    savePngFile(`concept-map-${viewId}.png`, svg);
  }, [activeView.label, viewId, visibleEdges, visibleNodes]);

  return (
    <div className={clsx('workbench', drawerOpen && 'inspecting')}>
      <main>
        <header>
          <Network size={23} color="#0f766e" />
          <h1>{isLibrary ? '夜读入馆' : isCodeBoardingExample ? 'CodeBoarding 全量分析' : '概念关系图'}</h1>
          {isLibrary && <span className="badge">合成材料</span>}
          <div className="grow" />
          {example && <a href="?">返回图谱模板</a>}
          {!isCodeBoardingExample && <a href="?example=codeboarding">查看代码架构样例</a>}
          {!isLibrary && <a href="?example=library">跨来源发现</a>}
          <button onClick={downloadCurrentViewImage}><Download size={15} />保存 PNG</button>
        </header>
        <nav aria-label="图谱工具">
          <select aria-label="视图" value={viewId} onChange={e => switchView(e.target.value as ViewId)}>
            {views.map(view => <option key={view.id} value={view.id}>{view.label}</option>)}
          </select>
          <label className="relative"><Search className="absolute left-2 top-2 text-slate-500" size={15} />
            <input ref={search} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="搜索材料 /" /></label>
          <button aria-pressed={focusMode} onClick={() => setFocusMode(!focusMode)}>聚焦 F</button>
          <button aria-pressed={showAllLabels} onClick={() => setWorkbenchState(s => ({ ...s, showAllLabels: !showAllLabels }))}>全部连线文字 · {showAllLabels ? '开' : '关'}</button>
          <button disabled={!!selectedEvidenceEdge || visibleNodes.length <= 1} onClick={hideSelectedNode} title="仅隐藏当前所选节点"><EyeOff size={14} />隐藏节点</button>
          <button disabled={!hiddenIds.length} onClick={restoreHiddenNodes}><Undo2 size={14} />恢复隐藏 {hiddenIds.length}</button>
          {!drawerOpen && <button onClick={() => setDrawerOpen(true)}>查看详情</button>}
        </nav>
        <section className="map">
          {visibleNodes.every(n => n.data.dimmed) && <button className="absolute left-4 top-4 z-10" onClick={() => { setQuery(''); clearFocus(); }}>无匹配，清除搜索与聚焦</button>}
          <ReactFlow<ConceptNode, Edge> nodes={visibleNodes} edges={visibleEdges} nodeTypes={nodeTypes}
            onInit={instance => { rf.current = instance; }} onNodesChange={onNodesChange}
            onNodeClick={(_, node) => inspect(node.id)}
            onEdgeClick={(_, edge) => inspect(edge.id, true)}
            onNodeMouseEnter={(event, node) => setHovered({ x: event.clientX, y: event.clientY, id: node.id })}
            onNodeMouseLeave={() => setHovered(null)}
            onNodeDragStart={() => setHovered(null)} onNodeDrag={event => setDropGroup(dropTarget(event))}
            onNodeDragStop={handleNodeDragStop} autoPanOnNodeDrag={false}
            onPaneClick={() => { setHovered(null); setSelectedEdgeId(null); }}
            nodesConnectable={false} deleteKeyCode={null} multiSelectionKeyCode={null}
            fitView fitViewOptions={{ padding: 0.12 }} minZoom={0.2} maxZoom={1.8} nodesDraggable panOnDrag zoomOnScroll>
            <MeasureHandles ids={JSON.stringify([...visibleNodeIds])} />
            <Background />
            <Controls showInteractive={false} />
            {!isLibrary && <MiniMap pannable zoomable />}
          </ReactFlow>
          <TooltipPortal hovered={hovered} concept={hoveredConcept} />
        </section>
        <div className="layout-bar">
          <span>{volatile ? '存储受限 · 仅本次有效' : '当前浏览器保存'}　{isLibrary && '虚线未确认 · 实线已确认'}</span>
          <div className="grow" />
          <select aria-label="布局作用域" value={layoutScope} onChange={event => setLayoutScope(event.target.value as LayoutScope)}>
            <option value="global">全局位置</option><option value="view">独立视图位置</option>
          </select>
          <button onClick={resetLayout}><RotateCcw size={14} />重置布局</button>
          <button onClick={() => rf.current?.fitView({ padding: 0.12 })}>适应画布</button>
        </div>
        <footer>
          <div className="row">
            <b>我的分组</b><span>把卡片拖到下方，分组不改变关系判断</span><div className="grow" />
            <button title="撤销分组或核对" disabled={!history.past.length} onClick={() => review({ kind: 'undo' })}>↶ 撤销</button>
            <button disabled={!history.future.length} onClick={() => review({ kind: 'redo' })}>↷ 重做</button>
          </div>
          <div className="trays">{groupNames.map(group => {
            const members = visibleNodes.filter(n => groups[n.id] === group);
            return <div key={group} data-group={group} className={clsx(dropGroup === group && 'over')}>
              <b>{group} · {members.length}</b>
              <div>{members.map(n => <button key={n.id} onClick={() => { clearFocus(); inspect(n.id); }}>{n.data.title}</button>)}
              {!members.length && <span>＋ 拖到这里</span>}</div>
            </div>;
          })}</div>
        </footer>
      </main>
      <aside ref={drawer} hidden={!drawerOpen}>
        <div className="row"><b>{selectedEvidenceEdge ? '关系核对' : '材料详情'}</b><div className="grow" />
          <button onClick={() => setFocusMode(!focusMode)}>{focusMode ? '退出聚焦' : '聚焦相邻'}</button>
          <button aria-label="关闭详情" onClick={() => {
            setDrawerOpen(false);
            const selector = selectedEvidenceEdge ? `[data-testid="rf__edge-${CSS.escape(selectedEvidenceEdge.id)}"]` : `.react-flow__node[data-id="${CSS.escape(selectedId)}"]`;
            document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
          }}><X size={16} /></button>
        </div>
        {selectedEvidenceEdge ? <>
          <h2>{selectedEvidenceEdge.label}</h2>
          <p>{String(selectedEvidenceEdge.data?.explanation ?? '示例连接，尚未提供具体出处。')}</p>
          {selectedEvidenceEdge.data?.basis != null && <p className="basis">{String(selectedEvidenceEdge.data.basis)}</p>}
          {selectedEvidenceEdge.data?.sourceUrl != null && <a href={String(selectedEvidenceEdge.data.sourceUrl)} target="_blank" rel="noreferrer">查看连线源码 ↗</a>}
          {[selectedEvidenceEdge.source, selectedEvidenceEdge.target].map(id => {
            const data = byId.get(id)!;
            return data.excerpt ? <SourceExcerpt key={id} excerpt={data.excerpt} /> :
              <button key={id} className="entry" onClick={() => inspect(id)}>{data.title} →</button>;
          })}
          <h3>我的判断 · {decisions[selectedEvidenceEdge.id] ? decisionText[decisions[selectedEvidenceEdge.id]] : '待核对'}</h3>
          <div className="row">{(['pending','confirmed'] as const).map(value =>
            <button key={value} aria-pressed={decisions[selectedEvidenceEdge.id] === value}
              onClick={() => review({ kind: 'decide', id: selectedEvidenceEdge.id, value })}>
              {value === 'pending' ? '保留未确认' : '确认关系'}
            </button>)}</div>
        </> : <>
          <h2>{selected.title}</h2><p>{selected.summary}</p>
          {selected.excerpt && <SourceExcerpt key={selectedId} excerpt={selected.excerpt} />}
          {selected.sourceUrl && <a href={selected.sourceUrl} target="_blank" rel="noreferrer">查看节点源码 ↗</a>}
          <label className="row mt-3">移入分组
            <select aria-label="移入分组" value={groups[selectedId] ?? ''} onChange={e => review({ kind: 'group', id: selectedId, value: e.target.value })}>
              <option value="">未分组</option>{groupNames.map(group => <option key={group}>{group}</option>)}
            </select>
          </label>
          <details><summary>如何理解这张卡片</summary>{selected.examples.map(text => <p key={text}>{text}</p>)}</details>
        </>}
        <h3>{isLibrary ? '跨来源发现' : '连线核对'} · {availableEdges.filter(e => decisions[e.id] !== 'confirmed').length} 条未确认</h3>
        {isLibrary && <p>用同一个词对照不同材料的标记行。共同词只能提供线索。</p>}
        {!availableEdges.length && <p>{isLibrary && !matches.length
          ? '不同材料的标记行没有匹配到共同词，仍可查看原文并分组。'
          : '当前没有可见连线，请恢复隐藏节点或切换视图。'}</p>}
        {availableEdges.map(e => <button className="entry" key={e.id} data-review={e.id}
          aria-pressed={e.id === selectedEdgeId} onClick={() => { clearFocus(); inspect(e.id, true); }}>
          <span>{e.label}</span><small>{decisions[e.id] ? decisionText[decisions[e.id]] : '待核对'}</small>
        </button>)}
        <p className="mt-4">{activeView.description} 分组数量仅统计可见卡片。撤销和重做只影响分组与核对。</p>
      </aside>
    </div>
  );
}

