---
name: concept-map-webapp-builder
description: Analyze concepts, processes, workflows, code knowledge, tool ecosystems, evidence maps, and system relationships; clarify nodes and edges; and deliver an interactive relationship-map artifact. Use when the user provides many terms, workflows, code modules, tools, evidence items, or process steps; asks to understand a conceptual or operational ecosystem; requests a visual relationship graph; wants draggable/zoomable nodes; or wants a learning, system, workflow, code-knowledge, tool-radar, or evidence map delivered as a local web UI, static HTML, structured graph data, or analysis artifact.
---

# Relationship Map Workbench Builder

## Overview

Use this skill to turn messy concepts, workflows, code knowledge, tool ecosystems, evidence chains, or operational systems into a structured relationship map and, when requested, an interactive local workbench. The core deliverable is the relationship model: typed nodes, typed edges, evidence, layout semantics, and human-readable explanations. A webapp is the common rich output, usually React + Tailwind + React Flow unless the existing project dictates another stack; for smaller requests, a structured Markdown/JSON analysis or static HTML graph may be enough. For long-lived maps or local control consoles, include persistent layouts, global and per-view layout state, manual node visibility controls, focus mode, top-layer overlays, Chinese-only labels when Chinese is clear, and optional whitelist-backed local entry opening.


## Scope Of Map Objects

This skill is not limited to abstract concepts. Treat "concept map" as shorthand for an interactive relationship map whose nodes and edges may represent:

- Concepts, theories, terms, protocols, frameworks, providers, and product categories.
- Processes, workflows, decision routes, handoff paths, review loops, and operational SOPs.
- Code knowledge such as repositories, packages, modules, files, symbols, APIs, call paths, dependencies, ownership, evidence snippets, and source-review status.
- Tool ecosystems, open-source candidates, local tools, MCP servers, plugins, registries, runtime boundaries, and integration risks.
- Knowledge artifacts such as wiki pages, notes, generated summaries, diagrams, evidence documents, proposals, changelogs, and human review records.

Choose the modeling lens from the user's goal. A learning map explains meaning and order; a process map explains sequence, gates, roles, and feedback; a code-knowledge map explains source evidence, architecture, dependencies, and impact; a tool radar explains positioning, verification status, side effects, and next actions.


## Skill Design Principles

This skill should remain a compact, reusable procedure rather than a dump of every graph-design idea. Keep the core `SKILL.md` focused on the decisions an agent must make every time:

- Trigger on the user intent to clarify relationships, flows, dependencies, evidence, architecture, or tool positioning, not only on the words "concept map" or "React Flow".
- Keep implementation guidance as defaults with escape hatches. React Flow is the default for editable small/medium local workbenches, not a universal requirement.
- Use progressive disclosure for deep details. Put long tool comparisons, renderer-specific recipes, visual examples, schema examples, and export templates in `references/` or `assets/`, then tell the agent when to load them.
- Prefer reusable procedures over instance-specific conclusions. The skill should teach how to build a relationship map for a class of problems, not hard-code one user's current graph.
- Include gotchas that agents repeatedly get wrong: confusing page UI layout with graph node layout, center-to-center edges, generic "related to" edges, unverified AI-generated claims, overwriting human layout without reset, saving overlapping drag positions, reusing the same React Flow handle ID for both source and target ports, and losing view-specific layouts or manually hidden nodes when switching views.
- Validate the artifact, not just the build. A graph app can compile while still failing because nodes overlap, edges pierce cards, ports contradict semantics, or evidence status is invisible.
## Core Contract

- Use when the user gives many concepts, tools, protocols, workflows, code modules, repositories, files, symbols, evidence artifacts, process steps, frameworks, or jargon terms and wants their meaning, sequence, dependencies, evidence, ownership, or relationships made clear.
- Done means the deliverable explains the modeled objects, shows their relationships clearly, preserves evidence and uncertainty, and matches the requested medium. For interactive apps, it should support drag/zoom/pan and run locally with a verified build or browser check.
- Start from a focus question whenever the user gives a broad or mixed object set. The map should answer a learning, workflow, architecture, evidence, or decision question, not become a flat encyclopedia or file listing.
- Do not invent authority. Mark uncertain or time-sensitive claims, and browse or inspect primary sources when current accuracy matters.

## Default Workbench Capabilities

For interactive relationship-map webapps, treat these as default capabilities to consider, especially for system maps, local control consoles, workflow maps, dense evidence maps, and long-lived maps:

- Persistent graph state: user-dragged node positions survive refresh. Persistence should be explicit and versioned, not an accidental browser cache dependency.
- Drag auto-save: when a user finishes dragging a node, automatically persist the updated positions to the active layout scope. Users should not need a separate save-layout button for ordinary node-position changes. Before saving, apply collision protection so a dragged node cannot persist a position that overlaps another visible node.
- Global/shared positions: maintain a global layout scope that synchronizes node positions across views when the same node should stay spatially stable.
- Per-view positions: maintain independent layout overrides for named views when a workflow, evidence, scenario, or simplified view needs its own readable arrangement.
- Manual clutter removal: allow users to hide or soft-delete unnecessary nodes from the current view without destroying the source graph data.
- Image export: allow users to save the current visible view as an image, preferably with the same semantic ports, labels, visible-node filter, and view-specific layout that the interactive canvas is showing. PNG export is preferred for reusable screenshots and handoffs because SVG can render differently across viewers; SVG can remain an internal intermediate or fallback when a raster export path is not available.
- Restore path: expose a visible restore/reset control for hidden nodes, saved positions, and view-specific overrides. Hard deletion should require an explicit user choice and should usually apply only to generated draft nodes.
- State separation: keep graph facts, layout state, hidden-node state, pinned/locked state, and human review decisions separate enough that regenerating graph data does not silently erase human layout work. Version persisted layout keys when node size, default coordinates, view IDs, handle semantics, or collision behavior changes so stale bad positions are discarded instead of breaking the canvas.
- Verification: for maintained workbenches, check drag-save-refresh, drag collision avoidance, repeated node selection without edge loss, global position sync, per-view override behavior, hide/restore behavior, reset behavior, and image export behavior, not only build success.

## System Workbench Profile

Use this profile when the user asks for a control-console-like map, system map, operational graph, tool console, local-workbench graph, evidence cockpit, or any long-lived map that must support decisions and actions rather than only explain concepts.

Trigger this profile when at least two of these are true:

- The graph represents tools, workflows, owners, local files, agents, data flows, customer/business operating loops, source ledgers, or execution boundaries.
- Users need to revisit the graph over time, rearrange it, hide clutter, export it, or use it in reviews/handoffs.
- Nodes may have runtime state, evidence state, ownership, risk, permission, customer-data boundary, or action eligibility.
- Some nodes are actionable while others are metadata-only, analysis-only, blocked, or require human confirmation.

System-workbench profile requirements:

- Multi-view model: define view IDs, view labels, node/edge membership per view, and view-specific purpose. Treat views as workspaces, not only filters.
- State separation: keep graph facts separate from layout state, hidden/soft-deleted node state, human review/proposal state, and execution/opening config.
- Persistent layout: support drag-save-refresh, global/shared positions, independent per-view positions, reset/restore, and optional pinned/locked nodes for core placements.
- Manual decluttering: support hide-from-current-view or soft delete with restore. Do not mutate source graph data just because a user hides a node.
- Image export: provide a visible save-image control that exports the current visible view, including hidden/filter state, labels, and semantic edge direction. PNG is the default for user-facing image export; SVG may be used internally or offered as an advanced fallback.
- Decision panel: selected-node details should include role, owner, evidence/source, boundary, status, risk, next action, and why it is or is not actionable.
- Operational schema: when relevant, add fields such as `owner`, `status`, `status_source`, `last_checked`, `entry`, `links`, `actions`, `operator_boundary`, `context_load_policy`, `execution_authority`, `risk_level`, `can_live_check`, and `can_execute_after_confirm`.
- Action boundary: browser UI must never execute arbitrary local commands or open arbitrary local paths. If local open/status/start actions exist, route them through a whitelist gateway keyed by stable node IDs.
- Status split: distinguish display metadata from live status. Prefer states such as `unchecked`, `metadata_only`, `not_configured`, `blocked`, `check_ok`, `online`, `offline`, and `error` instead of one vague running flag.
- Action split: keep `entry/open`, `status/check`, and `start/run` separate. `start/run` should be blocked by default unless whitelist config and human confirmation both allow it.
- Human review layer: AI-generated graph changes, inferred edges, generated nodes, and proposed actions should remain proposals until accepted or marked reviewed.
- Verification contract: check build, browser load, node overlap, semantic edge routing, edge-handle validity, drag-save-refresh, drag collision avoidance, repeated node selection without blank screens or disappearing edges, global/per-view positions, hide/restore, reset, image export, and gateway coverage when a gateway exists.

Do not force this profile onto a simple learning map, one-off explainer, or small static concept diagram. In those cases, keep the artifact lighter but still preserve evidence, readable relationships, and a way to export or reuse the result when the user needs it.

## Workflow
1. Normalize the map input.
   - Write a one-sentence focus question before modeling, such as: "What should this map help the user understand or decide?"
   - Preserve user-provided terms, process names, code names, file/module/symbol names, aliases, Chinese/English names, and examples.
   - Add missing bridge concepts only when they help explain relationships.
   - Separate stable concepts and source facts from product names, generated summaries, current-market examples, and unverified tool claims.

2. Build the relationship model.
   - Group nodes into layers such as concept, process step, interface, model, agent, protocol, code module, source evidence, knowledge artifact, execution, review, and infrastructure.
   - For each node, define what is appropriate for its type: plain-language meaning, role, inputs, outputs, sequence position, source evidence, code location, examples, boundary, related nodes, common confusion, ownership, and beginner learning order when useful.
   - For product, protocol, provider, model, or fast-moving concepts, include source/freshness metadata when available: source, last checked date, stability, and whether the claim may become stale.
   - Make everyday analogies a required modeling step before layout. Inventory the technical concepts, abbreviations, and relationship types the reader must understand. Keep source identifiers as written and explain their shared types.
   - Start from what each project does and which part of the concept the reader needs to understand. Choose a familiar everyday example that fits. Connect related concepts in one scene when that makes the explanation clearer. Use other familiar objects or scenarios where they fit better, and state the part of the concept each comparison illustrates.
   - Give each concept its technical name, a concrete everyday example, and the boundary of the analogy. Keep evidence, provenance, and verification status distinct from explanation. In interactive maps, put the example in the node inspector, make terms and relations explainable by click, and make the glossary searchable.
   - Check analogy coverage before generation and verify the glossary, a node, and a relationship in the browser before handoff.
   - For each relationship, define a typed edge: "uses", "runs on", "exposes", "retrieves from", "orchestrates", "wraps", "extends", "replaces", "feeds context to", or another precise verb.
   - Turn important edges into readable propositions. A key edge should be understandable as a sentence, for example: "RAG retrieves from Vector Database because retrieved chunks are injected into model context."
   - Add relationship confidence or evidence notes when the relation depends on a current product behavior, external protocol, or contested interpretation.
   - Plan semantic layout direction before implementing: upstream/front-door/input concepts should sit before or above downstream targets; dependency and evidence flows should read in a stable direction.
   - Identify critical edges whose spatial direction must be preserved, such as front-door -> system, source -> knowledge base, registry -> tool, and handoff -> owner lookup.
   - Decide which views the map needs before building: global graph, beginner path, workflow path, code architecture, source-evidence view, technology stack, protocol/interface layer, application scenario, tool radar, or simplified view.

3. Choose the delivery path.
   - If the user asked for an app or the map needs inspection/editing, build or extend an interactive local UI.
   - If the user asks for 总控台模式, system-workbench profile, control-console-like behavior, or a long-lived operational graph, apply the System Workbench Profile before choosing the exact UI scope.
   - If an existing suitable project is present, extend it. If no project exists and a web UI is appropriate, copy `assets/frontend-template/` into the target output directory and adapt the graph data.
   - Prefer an existing graph/canvas library for graph interaction instead of hand-rolling drag/zoom behavior. Choose by job: React Flow for editable small/medium workbenches; ELK/Dagre for structured automatic layout; Cytoscape.js for graph analysis + visualization in one browser library; G6/Graphin for highly customized graph products and richer built-in interactions/layouts; Sigma.js + Graphology for larger network exploration; Mermaid for text-first docs; JSON Canvas/Obsidian Canvas for durable personal-knowledge canvases; static SVG/HTML when publication matters more than editing.
   - Use React Flow for small and medium editable maps; add Graphology/Dagre/ELK for graph analysis or initial layout when needed; use G6/Graphin, Cytoscape.js, or Sigma.js when the graph scale, network analysis, or rendering requirements justify it.
   - When the map needs graph reasoning, separate the graph data/analysis layer from the renderer unless the chosen library intentionally combines both. Graphology can provide neighbors, paths, central nodes, communities, parallel-edge checks, and isolated-node checks while React Flow, Sigma.js, or another renderer handles interaction; Cytoscape.js can also serve as both renderer and analysis library for network-style maps.
   - When the map is a control surface for local tools, files, desktop apps, or Python UIs, use a local whitelist gateway. The frontend should send stable node/entry IDs, never arbitrary paths or commands.

4. Build the artifact or app.
   - For interactive outputs, include a full relationship graph with draggable nodes and zoom/pan controls.
   - Include node details appropriate to the object type: meaning, role, inputs, outputs, examples, keywords, source/evidence, code location, caveats, common confusion, upstream dependencies, downstream dependents, owner, status, and suggested order when useful.
   - Include a selected-node explanation panel when the output is interactive. Adapt it to the map goal: learning maps explain meaning and prerequisites; workflow maps explain stage, gate, input/output, and failure modes; code-knowledge maps explain source location, dependencies, call paths, owners, and evidence; tool radars explain verification status, side effects, fit, and next action.
   - Define a visual encoding plan before styling: shape encodes node type, color encodes layer or state, edge style encodes relationship type/strength/certainty, handle position encodes relation port, and spatial position encodes semantic direction or learning order.
   - Use a limited shape vocabulary. Example defaults: rounded rectangle for ordinary entities, pill for tools/interfaces/products, hexagon for protocols/interfaces/standards, circle for models/agents/execution units, cylinder-like card for data/knowledge stores, diamond for decisions or routing points, and document/file shapes only when code or evidence artifacts are first-class nodes.
   - Keep colors low-saturation and consistent. Prefer color for conceptual layer; use stroke, badge, icon, opacity, or edge style for status, certainty, freshness, and importance. Do not rely on color alone.
   - Use multiple named handles when a node has different relation ports. Do not force dense maps through only one source and one target handle. Common ports include context-in, memory-in, evidence-in, human-control-in, tool-out, api-out, workflow-out, and execution-out. In React Flow / xyflow, keep handle IDs unique by direction when a semantic port can both send and receive, such as control-in/control-out, evidence-in/evidence-out, feedback-in/feedback-out, and archive-in/archive-out; do not reuse the same handle ID for both source and target on the same node.
   - Route edges from semantically correct ports: inputs/dependencies on the left, outputs/downstream calls on the right, abstract/governance links on top, implementation/execution links on bottom, and evidence/context side-feeds on small side handles when useful.
   - Route edge endpoints to node boundary anchors or semantic handles, never to the visual center of a node card. For simple SVG/static renderers, compute left/right/top/bottom anchor points from node size and relative node direction so edges attach to borders instead of crossing card content.
   - Use edge visual style deliberately: solid for core stable relations, dashed for optional or inferred relations, dotted for evidence/context/reference flows, thicker lines for strong/high-frequency dependencies, lighter lines for weak or low-confidence edges, and arrows only where direction matters.
   - Use semantic layout before force layout for maintained maps. Left-to-right should usually mean input/source/interface to processing/review/output; top-to-bottom should usually mean hierarchy, governance, or abstract-to-concrete; side placement should hold evidence, context, memory, exceptions, or auxiliary systems.
   - Include filters/search by layer, keyword, and relationship category when useful.
   - For dense maps, add anti-hairball controls: relation-type filters, upstream/downstream view, 1-hop/2-hop/3-hop neighbor depth, collapsible groups, weak-edge hiding, or simplified mode.
   - Add multiple views when the object set has more than one natural reading path, such as learning path, workflow path, code architecture, source evidence, technology stack, protocol/interface, scenario, global graph, or simplified view. Treat each view as a first-class layout scope, not only a filter over the same coordinates.
   - Use Chinese-only UI copy when the user works in Chinese and Chinese can express the meaning clearly. Add English only for non-replaceable technical proper nouns, product names, file formats, APIs, or terms the user explicitly wants bilingual.
   - Render hover cards, tooltips, menus, and popovers through a top-level portal or equivalent overlay layer so graph nodes and edges cannot cover them.
   - Prefer bezier or other visually separated edge types for dense relationship maps; avoid edge labels crossing node cards.
   - Add layout persistence when the graph is more than a small static demo: user-dragged node positions should survive refresh, and only an explicit reset action should restore defaults. Preserve both global/shared node positions and independent per-view positions when the map has named views.
   - Add a visible image-save/export control for maintained workbenches. It should export the current view rather than the whole hidden graph: selected filters, hidden nodes, view-specific positions, labels, and semantic edge direction should be reflected in the saved image.
   - Version the localStorage key when default coordinates, view IDs, hidden-node semantics, or layout semantics change, so stale saved positions do not override improved layouts.
   - Add node separation / collision avoidance for generated and dragged layouts so cards do not overlap when labels wrap or nodes are moved. On drag stop, detect collisions against visible nodes and either reject the drop, snap the dragged node to the nearest free slot, or apply a deterministic push-away before persisting. If users can remove clutter, prefer reversible hide-from-view or soft-delete controls backed by stable node IDs; provide restore/undo rather than mutating the source graph silently.
   - In focus mode, highlight the selected node and direct neighbors, dim unrelated nodes, and provide a visible clear-focus action. Keep the wider relationship graph readable unless the user explicitly filters it away.
   - Keep edge labels readable and domain-appropriate. Do not make edge labels bilingual by default; use English only when the term cannot be accurately replaced in Chinese or when the user asks for bilingual output.
   - Keep tooltips and detail panels above graph elements, and avoid placing graph edges visually over node content.
   - Keep the first screen as the actual tool, not a landing page.
   - If local opening is enabled, keep all allowed entries in `gateway_config.json` and expose health/entry/open endpoints through `gateway.py` or an equivalent gateway.

5. Verify.
   - Run the checks appropriate to the deliverable: schema validation for data artifacts, Markdown/link checks for docs, build checks for web projects, and browser checks for interactive UIs.
   - Start the local dev server or preview server when an app is part of the deliverable and it is feasible.
   - For app outputs, confirm at least one HTTP/browser load, and check that graph nodes render and interactions are not inert.
   - Confirm the focus question is visible in the analysis artifact, data, or app copy, and that the graph answers it instead of merely listing objects.
   - Hover at least one node and verify top-layer overlays are not clipped or hidden behind graph elements.
   - Check default layouts for overlapping nodes in every view, and also check that a user-dragged node cannot be saved on top of another visible node.
   - Check that edge endpoints attach to node borders/handles rather than node centers, especially in custom SVG renderers or generated static graph pages.
   - Check important directional relationships against semantic layout rules, not only against graph connectivity.
   - Check that important edge labels read as meaningful propositions, not vague "related to" links.
   - Check dense-map controls or simplified views when the map has enough nodes/edges to become visually tangled.
   - Confirm selected-node focus does not make the rest of the map unreadable or break the perceived relationship network; click several nodes in sequence and verify edges remain visible and the page does not blank.
   - If a gateway is included, compile it and check `/api/health` plus one whitelisted entry endpoint.
   - Report exact URL, command, build status, and any verification limits.

6. Capture the iteration loop when this skill is used on a real project.
   - Record what domain or object set was modeled.
   - Record which relationships, terms, or views were unclear during use.
   - Record what user interaction exposed: dragging problems, missing filters, confusing edges, weak explanations, or stale facts.
   - Convert the lesson into a future skill update instead of leaving it only in chat.

## Tool Radar / Evidence Map Rules

Use these rules when the relationship map is also an open-source tool radar, code-graph-tool evaluation map, source-review map, or evidence-backed decision map.

- Check local source ledgers or registries before treating an external repository or tool as new. If the user's environment has a `SOURCE_INVENTORY`, `source-ledger`, or tool registry, use it as the first trust boundary before recommending clone, install, setup, daemon, or MCP wiring.
- Distinguish source status visually and in data. Recommended statuses include `source_reviewed`, `source_cloned`, `needs_evidence_link`, `linked`, `integrated_local_tool`, `public_only`, `clone_blocked`, and `not_integrated_candidate`.
- Separate tool positioning from verification. A node can be promising, popular, or visually useful without being source-reviewed or safe to run. Do not collapse "interesting candidate" into "recommended integration".
- Model evidence as first-class graph data. For each tool/repo node, preserve repo URL, local path when available, commit, review date, evidence document, review boundary, and next action.
- When outputs are generated by AI tools, label them as generated summaries, diagram proposals, or evidence proposals until checked against source. Do not render generated architecture/wikis as final verified facts.
- For risk-bearing tools, represent side effects as explicit nodes or badges: global config writes, MCP setup, IDE/agent config changes, hooks, daemon/watchers, telemetry, external model calls, credential handling, persistent caches, and local-path access.
- Keep evaluation categories layered. Separate code graph engines, symbol navigation, documentation/RAG generators, visual editors, graph database backends, planning/handoff artifacts, and Observable-brain workbench layers instead of forcing them into a single replacement ranking.
- In the UI, expose review boundaries and remaining verification work. A user should be able to see whether a claim came from source review, public README only, local runtime proof, build/test verification, or an unverified community recommendation.

## System Map / Operational Graph Layout Rules

Use these stricter rules when the map is a system map, code graph, tool map, workflow map, control console, or observable-brain style operational graph. These maps are not just educational concept maps: they must show main flow, dependency, review, observation, archive, feedback, and human-control boundaries clearly enough that a user can inspect and correct the system.

- Choose layout direction from the dominant semantics. Use LEFT-to-RIGHT / `RIGHT` direction for data flow, task flow, routing, dependency flow, source -> processing -> review -> output/archive pipelines, and most System map views. Use TOP-to-BOTTOM only for hierarchy, authority, governance, or abstract-to-concrete layer views. Use force/radial layouts only for temporary exploration, centrality, communities, or anomaly discovery, not as the default remembered layout.
- Prefer a mature layout engine for non-trivial system maps. Use React Flow for interaction and ELK layered for structured default layout when the graph has enough nodes/edges that hand placement or hand-written repel logic would become brittle. Do not keep expanding custom `repelOverlappingNodes`-style code as the main layout strategy.
- Keep coordinates/layout separate from factual graph data when possible. Store graph facts in one data file, layout positions, pinned state, hidden/soft-deleted node IDs, and view-specific overrides in a layout file or layout section, and human decisions in changelog/proposal records when the app supports review.
- For ELK layered layouts, use real rendered node dimensions when available. Recommended defaults: `algorithm=layered`, `direction=RIGHT`, `edgeRouting=ORTHOGONAL`, `portConstraints=FIXED_SIDE`, node placement similar to `NETWORK_SIMPLEX`, crossing minimization similar to `LAYER_SWEEP`, with generous node-node and layer spacing.
- Treat node overlap and edge clutter as separate problems. After automatic layout, run a bounding-box overlap validator using real width/height and padding. If overlap count is greater than zero, increase node/layer spacing and retry before accepting the layout.
- Use semantic multi-port / multi-handle nodes. A system map should not force every relationship through one input and one output. Recommended side semantics: left = input/dependency/evidence in; right = output/feeds/routes/plans out; top = control/review/guard; bottom = archive/observe/feedback.
- Keep React Flow handle IDs, edge `sourceHandle`/`targetHandle`, and ELK ports on the same semantic port model. Do not let renderer handles, data edge types, and layout engine ports drift into three incompatible systems. For React Flow / xyflow, never reuse the exact same handle ID as both a source and a target on one node; suffix bidirectional semantic ports with `-in` and `-out`, and add a validator that every edge references an existing handle of the correct direction.
- For System map edge types, use a stable mapping unless the project has a better domain-specific one: `feeds` source-output -> target-input; `routes` source-route -> target-input; `plans` source-plan -> target-input; `depends` source-output -> target-dependency; `guards` source-control -> target-control; `reviews` source-control -> target-control; `observes` source-feedback -> target-feedback; `archives` source-feedback -> target-feedback.
- Avoid completely overlapping relationship lines. For multiple edges between the same node pair, assign lanes and offsets. Prefer orthogonal lane routing with different source/target port slots over free curves. Curves may be used for a few emphasis edges, but large system maps should stay structurally legible.
- Do not solve last-segment overlap by switching every edge to loose bezier curves. For right-angle routing, use multi-port placement plus lane offsets so parallel edges leave and enter at distinct slots and labels do not all land on the same midpoint.
- Preserve human spatial judgment. If users can drag nodes, provide save/reset/restore controls. For long-lived maps, support pinned or locked nodes so automatic layout does not move core nodes or human-confirmed placements without an explicit reset. Provide two layout scopes when useful: global/shared positions that synchronize across views, and independent view positions that let a focused view be rearranged without damaging the global map.
- Treat saved user positions as authoritative after they pass validation. Collision avoidance, auto layout, fit-to-default, or repel logic may initialize an empty layout, but must not rewrite saved positions unless the user explicitly clicks reset or auto-layout. Just-dragged positions are not valid until they pass visible-node collision checks; do not persist overlapping coordinates.
- For React Flow / xyflow implementations, wire `onNodeDragStop` or an equivalent node-position change handler to the versioned layout store immediately, then rebuild visible nodes from saved positions on refresh. Do not rebuild the whole node list from initial graph data during the same drag/click interaction frame; save validated coordinates without forcing React Flow to remount the canvas. Do not run collision-repel or default fit logic over a non-empty saved-position map.
- Layout changes should be reversible. Auto layout may directly apply the first default layout when the user wants that behavior, but there must be a way to restore built-in defaults or reset saved positions when persistence is enabled. Manual node deletion should usually mean hide/soft-delete in the current view, with a visible restore list; hard deletion is only for generated draft nodes the user explicitly wants removed from the graph model.
- Exported images or static graph renderers must use the same semantic ports, visible-node filter, per-view positions, label rules, and lane rules as the interactive canvas. Do not let PNG/export output fall back to center-to-center or stale routing.
- Add or run diagnostics for operational maps: node overlap count, drag-collision guard behavior, parallel edge count, React Flow handle validity, major semantic direction violations, repeated selection edge visibility, and visible edge/label occlusion risks. Passing build is not enough when the graph itself is the product.
- Acceptance checks for System maps: no node overlap in maintained views; dragging a node into another node does not persist overlap or blank the canvas; clicking several nodes in sequence does not make all edges disappear; main flow reads in the chosen direction; control/review/feedback/archive edges do not visually merge with the main flow; parallel edges between the same nodes do not fully overlap; labels do not cover node titles/status; React Flow edge handles all resolve to valid source/target handles; drag-save-refresh works; global position sync works; per-view position override works; hide/soft-delete and restore work; reset/restore works; exported graph image matches the current canvas semantics and visible filters.
- Anti-patterns: center-to-center card edges; one generic source/target handle for dense maps; using the same React Flow handle ID for both source and target directions; persisting overlapping drag positions; rebuilding/remounting the whole graph during drag/click interactions; hand-written collision fixes as the only layout engine; straight orthogonal edges with no lanes; all-free-curve routing in dense operational maps; automatic layout silently overwriting user layout; confusing page UI layout with graph node layout.




## Evidence-To-Graph Intake Pipeline

For a repository study, start with the [code evidence collector](tools/source-review/source-read/README.md) and [architecture analysis guide](docs/architecture-analysis.md). Use the [decision workbench](tools/source-review/workbench/README.md) for a proposed change. The [CodeBoarding example](tools/source-review/examples/codeboarding/README.md) connects those outputs to the interactive frontend.

Apply these rules when a maintained workbench receives generated repository, tool, workflow, or evidence-map data rather than only bundled static graph files.

- Separate collection evidence from the visualization model. Emit a versioned evidence bundle containing target identity, source status, collector identity, commands/locations, verified/inferred/unavailable states, warnings, and side effects before generating nodes and edges.
- Require every generated node and relation to reference evidence IDs. Preserve unavailable collectors as explicit gaps; do not replace missing symbol/graph evidence with file-name guesses or generic text search while keeping the stronger collector label.
- Make candidate generation deterministic: canonical IDs, stable ordering, endpoint/handle validation, duplicate checks, and a digest over normalized input. The same evidence must produce the same graph apart from declared timestamp fields.
- Treat diagram-importer JSON as an upstream observation format, not as the evidence contract. Pair it with the explicit source file or snapshot, record separate source and importer-artifact hashes, declare that the importer was or was not executed, and downgrade importer-derived nodes and relations to file-level inferred evidence with pending proposal status when source ranges are unavailable.
- Compare versioned evidence bundles before graph synthesis when inputs change. Diff canonical entity, relation, evidence, and conflict IDs; report added, removed, changed, and unchanged items with changed field names; require the same repository/source scope; and ignore observation-time-only churn while retaining both collection timestamps in the diff artifact.
- Keep generated graph data in an intake inbox. Before acceptance, show it only in a clearly marked candidate preview view; exclude it from global overviews, normal search results, effective-graph diagnostics, and durable imported registries.
- Treat one imported graph as an atomic review proposal. Support accept, reject, edit metadata then accept, revert, redo, and update-diff behavior. A rejected update must leave the previously accepted version untouched.
- Store accepted imports separately from built-in graph facts and layout state. Include the imported registry and its audit history in export/import artifacts so refresh and handoff can replay the same effective graph.
- Stop intake when source identity is ambiguous, local paths do not match the source ledger, evidence references are missing, IDs collide, relationships dangle, handles are invalid, or generation would require installing/running/modifying the analyzed repository.
- On Windows workspaces with mirrored or junctioned roots, avoid build-time glob strategies that resolve one project through two drive-letter roots. Generate one deterministic manifest before the build and import that manifest from a single canonical project root.
- Browser gates should prove preview isolation, edited acceptance, rejected updates, revert/redo, refresh persistence, audit round-trip, invalid candidate rejection, and zero regressions in all built-in views.
## Shared Routing, Read-Only Diagnostics, And Review Gates

Apply these rules when a maintained graph workbench needs obstacle routing, graph-quality diagnosis, editable relationships, or release-level browser verification.

- Define one renderer-neutral route result before wiring a routing library. It should carry the SVG path, ordered waypoints, line segments, label coordinates, source and target anchors, routing strategy, and diagnostic warnings. The canvas, image export, hit target/label, and geometry diagnostics must consume this same result instead of recomputing paths independently.
- Keep editable diagram formats such as draw.io downstream of the effective graph. A current-view export should preserve visible nodes, view-specific positions, semantic anchors, labels, and route waypoints; a multi-page C4-style export should create overview and project-subview pages with stable child-page links. Do not make draw.io XML the canonical graph or export pending candidates into the accepted multi-page artifact.
- Keep semantic handles authoritative. An obstacle router may choose a path between the supplied anchors, but it must not silently replace explicit source/target handles with a nearest-border guess.
- Separate layout from routing: ELK/Dagre decides node positions and layers; Smart Edge or another router decides how an edge avoids obstacles. Neither layer may rewrite graph facts.
- For parallel relations, assign stable lanes and port slots. Validate that lane waypoints do not fall inside intervening nodes; a forced midpoint can make an A-star router fall back to a segment that crosses an obstacle. Keep the center lane router-native and offset side lanes far enough to clear real node bounds.
- Make relationship labels separate, stable hit targets when thin paths are difficult to select. Label selection must focus the same relationship ID without changing the route or hiding unrelated edges.
- Map the effective graph into an analysis structure such as Graphology only after applying accepted review overrides. Keep analysis read-only and emit issues with real node/edge IDs, severity, evidence, and suggested human action. Useful checks include components, isolated/unreachable nodes, parallel relations, cycles, abnormal degree, edge-through-node, exact path overlap, label occlusion, and crossing count.
- Do not interpret centrality or high degree as an importance fact. Present it as a review signal whose meaning depends on the modeled domain.
- Keep the source graph immutable inside the renderer. React Flow `onNodesChange` and `onEdgesChange` may include remove/add/replace events during view transitions or internal reconciliation; do not write those events back to GraphModel membership. Accept position, dimensions, and selection changes explicitly, and route structural changes through a validated proposal/review layer.
- Avoid remounting the entire React Flow canvas with `key={viewId}` for ordinary view switching. Preserve one provider/instance, update visible-node internals so handle measurements are current, then fit the selected view. Key the remeasurement effect by stable visible node IDs, not by the full node-object array; dimensions updates can otherwise retrigger remeasurement indefinitely and cancel asynchronous diagnostics.
- For relationship structure edits, keep edge IDs stable and represent source, target, type, source handle, and target handle as a patch over the immutable baseline. Validate endpoint membership, handle existence/direction, type-port compatibility, self-loops, exact duplicates, and view integrity before acceptance. Rejection changes nothing; undo and redo add audit records rather than deleting history.
- Keep manual layout actions separate from AI proposals. A user-triggered auto-layout may be applied directly when that is the declared behavior; AI-generated or externally imported layout suggestions should remain reviewable proposals.
- Run browser release gates as ordinary local Node scripts when sandboxed agent processes cannot spawn Chromium. Self-host a temporary production preview, create a fresh browser context, avoid the user's daily browser profile, and close browser/server resources in `finally`.
- Browser gates for multi-view workbenches should iterate every maintained view, assert non-empty nodes and expected relationships, repeatedly select nodes and edges, test drag collisions and persistence, verify shared versus per-view positions, exercise pin/hide/restore/reset/auto-layout, test image and audit import/export, focus diagnostic issues, and replay accept/reject/undo/redo.
- Browser gates for editable diagram export should intercept the real download, parse the artifact text, assert the expected page count, semantic entry/exit anchors, routed waypoints, and child-page links, and report browser console/page errors. A visible button or successful Blob creation alone is insufficient.
- Failure reports should include phase, view ID, node/edge ID, console/page errors, and geometry diagnostics. A passing build alone is not a release gate for an interactive graph.

## Trusted Downstream Diagram Delivery

Apply these rules when an interactive relationship workbench also needs deterministic standalone review or publication artifacts.

- Place diagram compilers and static renderers downstream of the accepted effective graph. They consume graph facts after review overrides are applied; they do not discover facts, accept pending proposals, or become the canonical editable model.
- Normalize renderer diagnostics into a machine-readable contract with `code`, `severity`, `subject`, `evidence`, supported fixes, and stage. Diagnostics may create review proposals but must not mutate graph facts or layout automatically.
- Use atomic last-good delivery. Generate and validate a candidate beside the current artifact, then replace the current artifact only after schema, geometry, routing, labels, and output checks pass. A failed candidate must leave the previous trusted artifact intact.
- Return two hashes for every trusted delivery: the canonical diagram specification hash and the delivered artifact hash. Bind both to source/evidence references and the producing tool version so handoff can detect drift.
- Preserve source pins when the renderer supports them, but keep repository URL/commit/path/line constraints separate from the broader EvidenceBundle. Local, private, generated, and multi-repository evidence must remain representable even when a downstream renderer only supports public single-repository pins.
- Classify diagram deltas separately: semantic content, topology, geometry/layout, routing, boundary/grouping, and presentation. An AI-generated delta is a review proposal; do not hide topology changes inside a visual-only diff.
- Run multi-viewport light/dark visual checks for standalone HTML/SVG artifacts, including overflow and readable-label checks. Automated checks never complete human visual review; keep an explicit `visualReview=pending` state until a person reviews the artifact.
- Keep the interactive workbench and delivery compiler replaceable. React Flow/ELK/Smart Edge/Graphology remain responsible for observation, editing, layout, routing, and diagnostics; a downstream compiler such as Archify is an optional delivery branch.

## Required Output Shape

For a full implementation, produce:

- A local interactive artifact when requested, usually a web project or an update to an existing app.
- A graph data model in code or structured data, covering the relevant object types such as concepts, process steps, code entities, tools, evidence, or artifacts.
- For app outputs, a graph view with interactive drag, zoom, pan, selection, and details.
- A focus question that explains what the map is designed to clarify.
- A visual encoding plan covering node shapes, color semantics, edge styles, handle/port meanings, and spatial rules.
- A readable default layout with no obvious node overlaps.
- Key relationships expressed as readable propositions with precise verbs.
- Evidence/freshness notes for time-sensitive products, protocols, providers, models, or APIs when relevant.
- Persistent layout behavior when users can drag nodes, including global/shared positions and per-view position overrides when multiple views exist.
- A save-image/export control for interactive maps when the artifact is meant to be reused in notes, reports, reviews, or handoffs.
- A selected-node explanation panel tailored to the map goal when the output is interactive.
- Multiple views or anti-hairball controls when the object set is dense, plus reversible manual hide/soft-delete controls for removing clutter from the current view.
- Top-layer overlay behavior for hover/detail UI when overlays are present.
- Verification scripts or explicit checks for build, layout overlap, drag collision avoidance, React Flow edge-handle validity, repeated node selection edge visibility, and any important semantic edge layout rules.
- Optional whitelist gateway files when the map opens local URLs, files, directories, desktop apps, or Python UIs.
- A short iteration note when the work should improve the reusable skill.
- A short final note with artifact path, launch command or opening instructions when applicable, local URL when applicable, and validation results.

For analysis-only requests, produce:

- A focus question.
- A node table appropriate to the map object type, such as concepts, process steps, code entities, tools, evidence, or artifacts.
- A relationship edge list with key propositions and evidence/freshness notes where needed.
- A recommended visualization layout.
- A visual encoding recommendation for shape, color, edge style, handles/ports, and position.
- Recommended views and anti-hairball controls.
- A proposed artifact/app structure, without writing files unless the user asks.

## Renderer And Artifact Selection

- Use React Flow / xyflow when the user needs an editable local relationship workbench with custom node cards, details panels, drag-save-refresh, semantic handles, proposal/review UI, or local gateway controls.
- Use ELK layered when a maintained system/workflow/code map needs structured automatic layout, ports, hierarchy, or edge routing. Use Dagre only for simpler directed trees/flows where sub-flow and edge-routing limits are acceptable.
- Use Cytoscape.js when the graph is a network-analysis object as much as a UI object: filtering, selectors, graph algorithms, layouts, JSON serialization, and browser visualization matter more than rich card-based editing.
- Use G6/Graphin when the target is a more customized graph product with many built-in layouts, interactions, plugins, themes, or 3D/performance-oriented needs.
- Use Sigma.js with Graphology when the graph is larger and the primary task is network exploration/rendering rather than detailed card editing. Keep Graphology as the data/algorithm layer.
- Use Mermaid when the output should live in Markdown/docs, be diff-friendly, and remain text-first; do not use it as the default for dense editable workbenches.
- Use JSON Canvas / Obsidian Canvas when the user wants durable personal-knowledge canvases that humans can keep editing in a knowledge base.
- Use static HTML/SVG only for lightweight publication or review artifacts; still apply border anchors, semantic layout, and evidence labeling.

## Resources

- Read `references/concept-analysis-framework.md` when conceptual meaning, taxonomy, or learning order is ambiguous. For workflow, code, evidence, or tool-radar maps, use the same discipline but adapt node/edge definitions to the object type instead of forcing a concept taxonomy.
- Use `assets/frontend-template/` when creating a new React/Tailwind graph app from scratch and that stack fits the request. The template includes React Flow, persistent layout, global/per-view layout hooks, manual node visibility controls, focus mode, portal tooltip, layout checks, semantic-edge checks, and an optional whitelist gateway.

## Red Lines

- Do not present a decorative diagram as the deliverable when the user asked for an inspectable model, editable graph, or interactive webapp.
- Do not skip the focus question for broad or mixed object sets; without it, the graph can become an unfocused glossary, file listing, or tool catalog.
- Do not collapse all relationships into generic "related to" edges.
- Do not leave important edges as cryptic labels when they should be readable propositions.
- Do not use shape, color, edge style, handle placement, or position inconsistently; each visual channel should carry a stable meaning.
- Do not rely on color alone to convey category, state, certainty, or risk.
- Do not force dense maps through two generic handles when semantic ports would reduce crossings and clarify relation types. In React Flow, do not reuse one handle ID for both source and target directions; use explicit `*-in` and `*-out` IDs when a semantic port is bidirectional.
- Do not omit freshness/evidence warnings for time-sensitive products, protocols, APIs, model capabilities, or cloud providers.
- Do not force every concept, workflow, code-knowledge, evidence, or tool set into a single global graph when multiple views or simplified views are needed for understanding.
- Do not draw graph edges from node center to node center when nodes are cards; edges should connect to border anchors or explicit handles so they do not visually pierce node content.
- Do not hide large parts of the relationship network in focus mode unless the user explicitly asks for a filtered view. When users manually hide/delete clutter, persist that as a reversible view state with a restore path.
- Do not let a dense graph become a hairball when filtering, hop-depth, grouping, or weak-edge controls would preserve readability.
- Do not treat "no overlap" as sufficient when the spatial direction contradicts the relationship meaning.
- Do not rely on CDN React/Tailwind for a local deliverable unless the user explicitly wants a quick static prototype.
- Do not put hover/detail overlays inside graph nodes when that can be covered by node or edge stacking; use a portal/top-layer overlay.
- Do not let the frontend open arbitrary local paths or commands. Use a whitelist gateway for non-Web or local control actions.
- Do not start or change local ports without checking local port rules when applicable.
- Do not overwrite an existing project or generated artifact without preserving or clearly separating the previous version.

















## High-Fidelity Code Evidence Intake

Apply these rules when this skill visualizes repository architecture, modules, files, symbols, calls, imports, references, or impact evidence.

- Normalize each collector into one versioned envelope bound to an explicit logical repository path and exact commit. Preserve collector name, tool version, command, status, warnings, entities, relations, and evidence references.
- Validate repository-relative source paths and reject path escape, commit mismatch, dangling relation endpoints, duplicate IDs, missing evidence references, and relations without evidence.
- Keep source reading, repository graph engines, and symbol navigators distinct. A compiler or AST scan can verify declarations, containment, and resolvable imports, but must not be labeled as codebase-memory impact evidence or Serena reference evidence.
- Keep configuration and deployment importers distinct from repository and runtime evidence. K8s, Compose, OpenAPI, Terraform, or live-snapshot diagram importers may seed infrastructure candidates, but their graph JSON must pass through the same evidence/proposal intake and must not be presented as symbol, impact, or observed runtime truth.
- Assemble collectors only after identity validation. Merge matching facts, retain all provenance, and represent contradictory relationship kinds as unresolved conflicts instead of selecting one silently.
- Synthesize code views by level: repository overview, module/file architecture, and key symbol/reference view. Each subview gets independent saved positions over a shared overview baseline.
- Keep unaccepted imports out of accepted overviews, ordinary cross-view search, durable registries, and effective-graph diagnostics.
- Provide cross-view search over accepted node titles, entity kinds, source paths, and symbols. Selecting a result should switch to a containing view, select the real ID, and expose provenance.
- Provenance inspection must work for nodes and relations and show evidence IDs, collector, verification state, source location, conflict state, and detail.
- Cap and benchmark synthesis separately from rendering. Treat 200 nodes / 400 relations as an explicit fixture for card-heavy workbenches.
- Cache deterministic obstacle routes with a bounded cache. Offload read-only diagnostics to a Web Worker for larger views, retain a tested main-thread fallback, and use ES worker output when importing code-split dependencies.
- Browser gates should import a real versioned architecture fixture, accept it, open module and symbol subviews, search across views, inspect provenance, and verify the overview appears only after acceptance.
