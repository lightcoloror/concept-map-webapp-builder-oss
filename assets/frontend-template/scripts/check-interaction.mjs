import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('src/App.tsx');
for (const required of ['showAllLabels ?? false', 'incident || active', 'active || incident', 'drawer.current?.scrollTo',
  "e.key === 'Escape'", "e.key.toLowerCase() === 'f'", 'selectedEvidenceEdge.data?.basis',
  'selectedEvidenceEdge.data?.explanation', 'dropTarget(event)', 'nodesOverlap(n, dragged)']) {
  assert(source.includes(required), required);
}
assert.equal(source.match(/\.fitView\(/g)?.length, 1);
assert.match(source, /onClick=\{\(\) => rf.current\?\.fitView/);
assert.match(read('src/styles.css'), /unrelated \{ opacity: \.07/);

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true } });
try {
  const { discover, restoreHistory, reviewStep } = await server.ssrLoadModule('/src/review.ts');
  const { excerpts, rules, groups } = JSON.parse(read('src/examples/library.json'));
  const pairs = discover(excerpts, rules);
  assert.equal(pairs.length, 3);
  assert.equal(discover(excerpts.map(e => ({ ...e, title: 'one' })), rules).length, 0);
  assert.throws(() => discover([...excerpts, excerpts[0]], rules));
  assert.throws(() => discover([{ ...excerpts[0], line: 99 }], rules));
  assert.throws(() => discover(excerpts, [{ ...rules[0], term: ' ' }]));
  assert.throws(() => discover(excerpts, [...rules, rules[0]]));
  const id = pairs[0].id;
  const clean = value => restoreHistory(value, excerpts.map(e => e.id), pairs.map(e => e.id), groups);
  const start = clean({ current: { groups: { A1: 'unknown' }, decisions: { stale: 'confirmed' } } });
  assert.deepEqual(start.current, { groups: {}, decisions: {} });
  const deferred = reviewStep(start, { kind: 'decide', id, value: 'pending' });
  const grouped = reviewStep(deferred, { kind: 'group', id: 'A1', value: groups[0] });
  const accepted = reviewStep(grouped, { kind: 'decide', id, value: 'confirmed' });
  assert.equal(grouped.current.decisions[id], 'pending');
  assert.equal(deferred.current.groups.A1, undefined);
  const undo = reviewStep(clean(accepted), { kind: 'undo' });
  assert.deepEqual(undo.current, grouped.current);
  assert.deepEqual(reviewStep(undo, { kind: 'redo' }).current, accepted.current);
  assert.equal(reviewStep(undo, { kind: 'group', id: 'A1', value: '' }).future.length, 0);
  console.log('Passed interaction invariants, cross-source evidence and review history');
} finally {
  await server.close();
}
