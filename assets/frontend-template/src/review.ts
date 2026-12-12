import library from './examples/library.json';

export type Excerpt = typeof library.excerpts[number];
export type Decision = 'pending' | 'confirmed';
export type Review = {
  groups: Record<string, string>;
  decisions: Record<string, Decision>;
};
export type History = { past: Review[]; current: Review; future: Review[] };
export type ReviewAction =
  | { kind: 'group'; id: string; value: string }
  | { kind: 'decide'; id: string; value: Decision }
  | { kind: 'undo' } | { kind: 'redo' };

export const decisionText = { pending: '保留未确认', confirmed: '已确认' };

// An excerpt is grounded in one numbered line. Matching only proposes a comparison.
export function discover(excerpts: Excerpt[], rules: typeof library.rules) {
  if (!excerpts.length || new Set(excerpts.map(e => e.id)).size !== excerpts.length ||
      excerpts.some(e => !e.id?.trim() || !e.title?.trim() || !Number.isInteger(e.line) || !e.lines?.[e.line - 1]?.trim())) {
    throw new Error('请检查材料编号、出处和行号');
  }
  if (new Set(rules.map(r => r.id)).size !== rules.length || rules.some(r => !r.id?.trim() || !r.term?.trim())) {
    throw new Error('请为每条规则填写唯一编号和非空共同词');
  }
  const matches = rules.flatMap(rule => {
    const hits = excerpts.filter(e => e.lines[e.line - 1].includes(rule.term));
    return hits.flatMap((a, i) => hits.slice(i + 1).filter(b => a.title !== b.title).map(b => ({
      ...rule, ruleId: rule.id, id: [rule.id, a.id, b.id].map(encodeURIComponent).join(':'),
      source: a.id, target: b.id,
      basis: `共同词「${rule.term}」 · ${rule.gap}`,
    })));
  });
  if (new Set(matches.map(e => e.id)).size !== matches.length) throw new Error('重复的关系编号');
  return matches;
}

export function restoreHistory(raw: unknown, nodes: string[], edges: string[], groups: string[]): History {
  const source = raw as Partial<History> | undefined;
  const clean = (value?: Review): Review => ({
    groups: Object.fromEntries(nodes.flatMap(id => {
      const group = value?.groups?.[id];
      return group && groups.includes(group) ? [[id, group]] : [];
    })),
    decisions: Object.fromEntries(edges.flatMap(id => {
      const decision = value?.decisions?.[id];
      return decision === 'pending' || decision === 'confirmed' ? [[id, decision]] : [];
    })),
  });
  const stack = (values?: Review[]) => Array.isArray(values) ? values.slice(-60).map(clean) : [];
  return { past: stack(source?.past), current: clean(source?.current), future: stack(source?.future) };
}

export function reviewStep(history: History, action: ReviewAction): History {
  const { current, past, future } = history;
  if (action.kind === 'undo') return past.length
    ? { past: past.slice(0, -1), current: past[past.length - 1], future: [...future, current] } : history;
  if (action.kind === 'redo') return future.length
    ? { past: [...past, current], current: future[future.length - 1], future: future.slice(0, -1) } : history;
  const next = { ...current };
  if (action.kind === 'group') {
    if ((current.groups[action.id] ?? '') === action.value) return history;
    next.groups = { ...current.groups };
    if (action.value) next.groups[action.id] = action.value;
    else delete next.groups[action.id];
  } else {
    if (current.decisions[action.id] === action.value) return history;
    next.decisions = { ...current.decisions, [action.id]: action.value };
  }
  return { past: [...past.slice(-59), current], current: next, future: [] };
}
