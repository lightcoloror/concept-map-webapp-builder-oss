import {
  Background,
  Controls,
  Edge,
  Handle,
  MarkerType,
  MiniMap,
  Node,
  NodeProps,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import clsx from 'clsx';
import { Download, EyeOff, Network, RotateCcw, Search, Undo2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import codeboarding from './examples/codeboarding.json';

type ConceptData = {
  title: string;
  layer: string;
  summary: string;
  examples: string[];
  sourceUrl?: string;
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
};

const isCodeBoardingExample = new URLSearchParams(window.location.search).get('example') === 'codeboarding';
const sourceRoot = `https://github.com/CodeBoarding/CodeBoarding/blob/${codeboarding.commit}/`;
const workbenchStateKey = isCodeBoardingExample
  ? `concept-map-webapp-builder:v3:codeboarding:${codeboarding.commit}`
  : 'concept-map-webapp-builder:v3:workbench-state';
const nodeBox = { width: 280, height: 190, gap: 72 };
const noHiddenNodes: string[] = [];

const views: Array<{ id: ViewId; label: string; description: string }> = [
  { id: 'global', label: '全局图', description: '所有节点共享的默认空间。' },
  { id: 'workflow', label: '流程图', description: '示例独立视图，可保存自己的节点位置。' },
];

const viewNodeIds: Record<ViewId, string[]> = isCodeBoardingExample ? codeboarding.views : {
  global: ['human-intent', 'agent', 'tool'],
  workflow: ['human-intent', 'agent', 'tool'],
};

const layerColors: Record<string, string> = {
  实践: '#f97316',
  接口: '#10b981',
  模型: '#3b82f6',
  智能体: '#a855f7',
  协议: '#06b6d4',
  知识: '#65a30d',
  执行: '#d97706',
  基础设施: '#64748b',
};

const examplePositions = new Map(codeboarding.ranks.flatMap((ids, rank) =>
  ids.map((id, row) => [id, { x: rank * 410, y: row * 332 }] as const),
));
const initialNodes: ConceptNode[] = isCodeBoardingExample ? codeboarding.nodes.map(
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

const initialEdges: Edge[] = isCodeBoardingExample ? codeboarding.edges.map(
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

function edge(source: string, target: string, label: string): Edge {
  return {
    id: `${source}-${target}`,
    source,
    target,
    label,
    type: 'bezier',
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
    const raw = window.localStorage.getItem(workbenchStateKey);
    if (!raw) return emptyWorkbenchState();
    const parsed = JSON.parse(raw) as WorkbenchState;
    if (parsed.version !== 3) return emptyWorkbenchState();
    return { ...emptyWorkbenchState(), ...parsed };
  } catch {
    return emptyWorkbenchState();
  }
}

function saveWorkbenchState(state: WorkbenchState) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(workbenchStateKey, JSON.stringify(state));
}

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

function ConceptNodeView({ data }: NodeProps<ConceptNode>) {
  const color = layerColors[data.layer] ?? '#475467';
  return (
    <div className={clsx('w-64 rounded-lg border bg-white p-4 shadow-sm transition', data.active && 'ring-4 ring-sky-200', data.connected && !data.active && 'ring-2 ring-slate-200', data.dimmed && 'opacity-25 grayscale')} style={{ borderColor: data.active ? color : '#d0d5dd' }}>
      <Handle type="target" position={Position.Top} />
      <div className="text-sm font-black" style={{ color }}>{data.layer}</div>
      <div className="mt-1 text-lg font-black text-slate-900">{data.title}</div>
      <p className="mt-2 text-sm font-medium leading-5 text-slate-600">{data.summary}</p>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

const nodeTypes = { concept: ConceptNodeView };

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

const exportNodeBox = { width: 280, height: 168, padding: 80 };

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
    const start = offset(source.position);
    const end = offset(target.position);
    const sourcePoint = { x: start.x + nodeWidth / 2, y: start.y + nodeHeight };
    const targetPoint = { x: end.x + nodeWidth / 2, y: end.y };
    const midY = (sourcePoint.y + targetPoint.y) / 2;
    const label = String(item.label ?? '');
    return `<path class="edge" d="M ${sourcePoint.x} ${sourcePoint.y} C ${sourcePoint.x} ${midY}, ${targetPoint.x} ${midY}, ${targetPoint.x} ${targetPoint.y}" marker-end="url(#arrow)"/><text class="edge-label" x="${(sourcePoint.x + targetPoint.x) / 2}" y="${midY - 8}" text-anchor="middle">${escapeXml(label)}</text>`;
  }).join('\n');
  const nodeMarkup = exportNodes.map((node) => {
    const position = offset(node.position);
    const color = layerColors[node.data.layer] ?? '#475467';
    const title = wrapText(node.data.title, 24, 2);
    const summary = wrapText(node.data.summary, 36, 3);
    return `<g class="node" transform="translate(${position.x} ${position.y})"><rect width="${nodeWidth}" height="${nodeHeight}" rx="8" fill="#ffffff" stroke="${color}" stroke-width="2"/><text class="layer" x="18" y="28" fill="${color}">${escapeXml(node.data.layer)}</text>${renderSvgText(title, 18, 58, 'title', 24)}${renderSvgText(summary, 18, 112, 'summary', 19)}</g>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}" viewBox="0 0 ${canvasWidth} ${canvasHeight}"><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#475467"/></marker><style><![CDATA[.bg{fill:#f8fafc}.heading{font:800 22px Arial, sans-serif;fill:#0f172a}.subheading{font:700 13px Arial, sans-serif;fill:#64748b}.edge{fill:none;stroke:#64748b;stroke-width:2;opacity:.88}.edge-label{font:800 12px Arial, sans-serif;fill:#334155;paint-order:stroke;stroke:#fff;stroke-width:5;stroke-linejoin:round}.layer{font:900 13px Arial, sans-serif}.title{font:900 18px Arial, sans-serif;fill:#0f172a}.summary{font:600 13px Arial, sans-serif;fill:#475467}.node{filter:drop-shadow(0 8px 18px rgba(15,23,42,.08))}]]></style></defs><rect class="bg" width="100%" height="100%"/><text class="heading" x="${padding}" y="38">概念关系图</text><text class="subheading" x="${padding}" y="60">${escapeXml(viewLabel)} · 当前可见视图</text>${edgeMarkup}${nodeMarkup}</svg>`;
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
export default function App() {
  const [workbenchState, setWorkbenchState] = useState(loadWorkbenchState);
  const [viewId, setViewId] = useState<ViewId>('global');
  const [layoutScope, setLayoutScope] = useState<LayoutScope>('global');
  const [nodes, setNodes, onNodesChange] = useNodesState(buildNodesFromState(workbenchState, viewId, layoutScope));
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [selectedId, setSelectedId] = useState(initialNodes[0].id);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [focusMode, setFocusMode] = useState(true);
  const [hovered, setHovered] = useState<{ x: number; y: number; id: string } | null>(null);

  const hiddenIds = workbenchState.hiddenNodeIdsByView[viewId] ?? noHiddenNodes;
  const viewIds = useMemo(() => new Set(viewNodeIds[viewId]), [viewId]);
  const visibleNodes = useMemo(() => nodes.filter((node) => viewIds.has(node.id) && !hiddenIds.includes(node.id)), [hiddenIds, nodes, viewIds]);
  const visibleNodeIds = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes]);
  const visibleEdges = useMemo(() => edges.filter((edge) => visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)), [edges, visibleNodeIds]);
  const byId = useMemo(() => new Map(initialNodes.map((node) => [node.id, node.data])), []);
  const selected = byId.get(selectedId) ?? initialNodes[0].data;
  const selectedEvidenceEdge = visibleEdges.find((edge) => edge.id === selectedEdgeId);

  const updateWorkbenchState = useCallback((updater: (state: WorkbenchState) => WorkbenchState) => {
    setWorkbenchState((current) => {
      const next = updater(current);
      saveWorkbenchState(next);
      return next;
    });
  }, []);

  useEffect(() => {
    setNodes(buildNodesFromState(workbenchState, viewId, layoutScope));
  }, [layoutScope, setNodes, viewId, workbenchState]);

  const connectedIds = useMemo(() => {
    const ids = new Set<string>([selectedId]);
    initialEdges.forEach((item) => {
      if (!viewIds.has(item.source) || !viewIds.has(item.target)
        || hiddenIds.includes(item.source) || hiddenIds.includes(item.target)) return;
      if (item.source === selectedId) ids.add(item.target);
      if (item.target === selectedId) ids.add(item.source);
    });
    return ids;
  }, [hiddenIds, selectedId, viewIds]);

  useEffect(() => {
    const q = query.trim().toLowerCase();
    setNodes((current) => current.map((node) => {
      const text = `${node.data.title} ${node.data.layer} ${node.data.summary} ${node.data.examples.join(' ')}`.toLowerCase();
      const searchMismatch = q !== '' && !text.includes(q);
      const focusMismatch = focusMode && !connectedIds.has(node.id);
      return { ...node, zIndex: 2, data: { ...node.data, active: node.id === selectedId, connected: connectedIds.has(node.id) && node.id !== selectedId, dimmed: searchMismatch || focusMismatch } };
    }));
    setEdges((current) => current.map((item) => {
      const selectedEdge = item.source === selectedId || item.target === selectedId;
      return { ...item, zIndex: 0, animated: selectedEdge, style: { ...(item.style ?? {}), strokeWidth: selectedEdge ? 3 : 1.6, opacity: focusMode && !selectedEdge ? 0.45 : 0.9 } };
    }));
  }, [connectedIds, focusMode, query, selectedId, setEdges, setNodes]);

  const handleNodeDragStop = useCallback((_: unknown, draggedNode: ConceptNode) => {
    setNodes((current) => {
      const next = current.map((node) => (node.id === draggedNode.id ? { ...node, position: draggedNode.position } : node));
      updateWorkbenchState((state) => savePositionsForScope(state, next, viewId, layoutScope));
      return next;
    });
  }, [layoutScope, setNodes, updateWorkbenchState, viewId]);

  const hideSelectedNode = useCallback(() => {
    if (visibleNodes.length <= 1 || hiddenIds.includes(selectedId)) return;
    updateWorkbenchState((state) => {
      const currentHidden = state.hiddenNodeIdsByView[viewId] ?? [];
      return { ...state, hiddenNodeIdsByView: { ...state.hiddenNodeIdsByView, [viewId]: [...new Set([...currentHidden, selectedId])] } };
    });
    const fallback = visibleNodes.find((node) => node.id !== selectedId) ?? initialNodes[0];
    setSelectedId(fallback.id);
  }, [hiddenIds, selectedId, updateWorkbenchState, viewId, visibleNodes]);

  const restoreHiddenNodes = useCallback(() => {
    updateWorkbenchState((state) => ({ ...state, hiddenNodeIdsByView: { ...state.hiddenNodeIdsByView, [viewId]: [] } }));
  }, [updateWorkbenchState, viewId]);

  const resetLayout = useCallback(() => {
    updateWorkbenchState((state) => {
      if (layoutScope === 'global') return { ...state, globalPositions: {} };
      const nextViewPositions = { ...state.viewPositions };
      delete nextViewPositions[viewId];
      return { ...state, viewPositions: nextViewPositions };
    });
  }, [layoutScope, updateWorkbenchState, viewId]);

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
    <div className="grid h-screen grid-cols-[minmax(0,1fr)_340px] bg-slate-50 text-slate-900">
      <main className="relative">
        <div className="absolute left-4 right-4 top-4 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <Network size={20} />
          <div>
            <h1 className="text-base font-black">{isCodeBoardingExample ? 'CodeBoarding 全量分析' : '概念关系图'}</h1>
            <a className="text-xs font-semibold text-blue-700 underline" href={isCodeBoardingExample ? '?' : '?example=codeboarding'}>
              {isCodeBoardingExample ? '返回图谱模板' : '查看代码架构样例'}
            </a>
          </div>
          <select value={viewId} onChange={(event) => setViewId(event.target.value as ViewId)} className="h-9 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-black outline-none">{views.map((view) => <option key={view.id} value={view.id}>{view.label}</option>)}</select>
          <select value={layoutScope} onChange={(event) => setLayoutScope(event.target.value as LayoutScope)} className="h-9 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-black outline-none"><option value="global">保存到全局位置</option><option value="view">保存到独立视图位置</option></select>
          <label className="relative ml-2"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} className="h-9 w-56 rounded-md border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm font-semibold outline-none" placeholder="搜索概念" /></label>
          <label className="flex items-center gap-2 text-xs font-black text-slate-600"><input type="checkbox" checked={focusMode} onChange={(event) => setFocusMode(event.target.checked)} />聚焦</label>
          <button type="button" onClick={hideSelectedNode} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 px-3 text-xs font-black text-slate-600"><EyeOff size={14} />隐藏节点</button>
          <button type="button" onClick={restoreHiddenNodes} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 px-3 text-xs font-black text-slate-600"><Undo2 size={14} />恢复隐藏 {hiddenIds.length}</button>
          <button type="button" onClick={clearFocus} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 px-3 text-xs font-black text-slate-600"><X size={14} />清除聚焦</button>
          <button type="button" onClick={resetLayout} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 px-3 text-xs font-black text-slate-600"><RotateCcw size={14} />重置布局</button>
          <button type="button" onClick={downloadCurrentViewImage} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 px-3 text-xs font-black text-slate-600"><Download size={14} />保存 PNG</button>
        </div>
        <ReactFlow nodes={visibleNodes} edges={visibleEdges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
          onNodeClick={(_, node) => { setSelectedId(node.id); setSelectedEdgeId(null); }}
          onEdgeClick={isCodeBoardingExample ? (_, edge) => setSelectedEdgeId(edge.id) : undefined}
          onNodeMouseEnter={(event, node) => setHovered({ x: event.clientX, y: event.clientY, id: node.id })} onNodeMouseMove={(event, node) => setHovered({ x: event.clientX, y: event.clientY, id: node.id })} onNodeMouseLeave={() => setHovered(null)} onNodeDragStop={handleNodeDragStop}
          onPaneClick={() => { setHovered(null); setSelectedEdgeId(null); }}
          fitView minZoom={0.2} maxZoom={1.8} nodesDraggable panOnDrag zoomOnScroll>
          <Background />
          <Controls />
          <MiniMap pannable zoomable />
        </ReactFlow>
        <TooltipPortal hovered={hovered} concept={hoveredConcept} />
      </main>
      <aside className="overflow-y-auto border-l border-slate-200 bg-white p-5">
        {selectedEvidenceEdge?.data && (
          <section className="mb-5 rounded-lg border border-slate-200 p-4">
            <h2 className="text-base font-black">{selectedEvidenceEdge.label}</h2>
            <p className="mt-2 text-sm text-slate-600">{String(selectedEvidenceEdge.data.explanation)}</p>
            <p className="mt-2 text-xs text-slate-500">{String(selectedEvidenceEdge.data.basis)}</p>
            <a className="mt-2 inline-block text-sm text-blue-700 underline" href={String(selectedEvidenceEdge.data.sourceUrl)} target="_blank" rel="noreferrer">查看连线源码</a>
          </section>
        )}
        <div className="rounded-lg border border-slate-200 p-4"><div className="text-xs font-black uppercase text-slate-500">{selected.layer}</div><h2 className="mt-2 text-2xl font-black">{selected.title}</h2><p className="mt-3 text-sm font-medium leading-6 text-slate-600">{selected.summary}</p></div>
        {selected.sourceUrl && <a className="mt-3 inline-block text-sm text-blue-700 underline" href={selected.sourceUrl} target="_blank" rel="noreferrer">查看节点源码</a>}
        <div className="mt-5 rounded-lg border border-slate-200 p-4"><div className="text-sm font-black">当前视图</div><p className="mt-2 text-sm font-semibold leading-6 text-slate-600">{activeView.description}</p><p className="mt-2 text-xs font-bold text-slate-500">布局作用域：{layoutScope === 'global' ? '全局同步位置' : '独立视图位置'}；隐藏节点：{hiddenIds.length}</p></div>
        <div className="mt-5 text-sm font-black">示例</div><div className="mt-2 space-y-2">{selected.examples.map((example) => <div key={example} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold">{example}</div>)}</div>
      </aside>
    </div>
  );
}

