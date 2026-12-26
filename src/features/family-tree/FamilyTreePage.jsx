import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getFamilyTreeData } from "../../services/household/familyTreeService";
import "./family-tree.css";

function formatBirthday(dateValue) {
  if (!dateValue) return "";

  return new Date(`${dateValue}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function FamilyTreePage({ householdId }) {
  const [treeData, setTreeData] = useState({ people: [], relationships: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [treeOffset, setTreeOffset] = useState({ x: 0, y: 0 });
  const [treeZoom, setTreeZoom] = useState(1);
  const [viewportSize, setViewportSize] = useState({ width: 800, height: 390 });
  const viewportRef = useRef(null);
  const pointersRef = useRef(new Map());
  const gestureRef = useRef(null);

  function pointerDistance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function handleTreePointerDown(event) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if (event.target.closest("button, input")) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const pointers = [...pointersRef.current.values()];
    if (pointers.length >= 2) {
      gestureRef.current = { type: "pinch", startDistance: Math.max(pointerDistance(pointers[0], pointers[1]), 1), startZoom: treeZoom };
      return;
    }
    gestureRef.current = { type: "pan", pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, originX: treeOffset.x, originY: treeOffset.y, moved: false };
  }

  function handleTreePointerMove(event) {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const pointers = [...pointersRef.current.values()];
    const gesture = gestureRef.current;
    if (pointers.length >= 2 && gesture?.type === "pinch") {
      const distance = pointerDistance(pointers[0], pointers[1]);
      setTreeZoom(Number(Math.min(1.5, Math.max(0.5, gesture.startZoom * distance / gesture.startDistance)).toFixed(2)));
      return;
    }
    if (gesture?.type !== "pan" || gesture.pointerId !== event.pointerId) return;
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) gesture.moved = true;
    if (gesture.moved) setTreeOffset({ x: gesture.originX + dx, y: gesture.originY + dy });
  }

  function handleTreePointerUp(event) {
    pointersRef.current.delete(event.pointerId);
    const remaining = [...pointersRef.current.entries()];
    if (remaining.length === 1) {
      const [pointerId, point] = remaining[0];
      gestureRef.current = { type: "pan", pointerId, startX: point.x, startY: point.y, originX: treeOffset.x, originY: treeOffset.y, moved: false };
    } else if (!remaining.length) gestureRef.current = null;
  }

  useEffect(() => {
    let current = true;
    async function loadTree() {
      setLoading(true); setError("");
      try {
        const data = await getFamilyTreeData(householdId);
        if (current) setTreeData(data);
      } catch (loadError) {
        if (current) setError(loadError.message || "Unable to load your family tree.");
      } finally { if (current) setLoading(false); }
    }
    loadTree();
    return () => { current = false; };
  }, [householdId]);

  useLayoutEffect(() => {
    const element = viewportRef.current;
    if (!element) return undefined;
    const update = () => setViewportSize({ width: element.clientWidth || 800, height: element.clientHeight || 390 });
    update();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(element);
    return () => observer?.disconnect();
  }, [loading, error, treeData.people.length]);

  const { parents, children, otherPeople, hasPartnerConnection } = useMemo(() => {
    const peopleById = new Map(treeData.people.map((person) => [person.id, person]));
    const parentIds = new Set(); const childIds = new Set();
    treeData.relationships.filter((r) => r.relationship_type === "parent_child").forEach((r) => { parentIds.add(r.person_id); childIds.add(r.related_person_id); });
    const byBirthday = (a, b) => (a.date_of_birth || "9999-12-31").localeCompare(b.date_of_birth || "9999-12-31") || a.display_name.localeCompare(b.display_name);
    const parentPeople = [...parentIds].map((id) => peopleById.get(id)).filter(Boolean).sort((a,b) => a.display_name.localeCompare(b.display_name));
    const childPeople = [...childIds].map((id) => peopleById.get(id)).filter(Boolean).sort(byBirthday);
    const used = new Set([...parentIds, ...childIds]);
    const remaining = treeData.people.filter((person) => !used.has(person.id)).sort(byBirthday);
    const hasPartner = treeData.relationships.some((r) => r.relationship_type === "partner" && parentIds.has(r.person_id) && parentIds.has(r.related_person_id));
    return { parents: parentPeople, children: childPeople, otherPeople: remaining, hasPartnerConnection: hasPartner };
  }, [treeData]);

  // All positions are calculated once in the SVG's own user coordinate space.
  // Cards and connectors are SVG children, so zoom and pan cannot separate them.
  const layout = useMemo(() => {
    const cardW = 205, cardH = 76, childGap = 22, parentGap = 62;
    const childWidth = children.length ? children.length * cardW + (children.length - 1) * childGap : 0;
    const parentWidth = parents.length ? parents.length * cardW + (parents.length - 1) * parentGap : 0;
    const otherWidth = otherPeople.length ? Math.min(otherPeople.length, 4) * cardW + (Math.min(otherPeople.length, 4) - 1) * 16 : 0;
    const width = Math.max(800, childWidth, parentWidth, otherWidth) + 56;
    const center = width / 2;
    const parentY = 38, childY = 157, otherY = 263;
    const placeRow = (people, gap, y) => {
      const total = people.length * cardW + Math.max(0, people.length - 1) * gap;
      let x = (width - total) / 2;
      return people.map((person) => { const item = { person, x, y, width: cardW, height: cardH }; x += cardW + gap; return item; });
    };
    const parentCards = placeRow(parents, parentGap, parentY);
    const childCards = placeRow(children, childGap, childY);
    const otherCards = placeRow(otherPeople, 16, otherY);
    const paths = [];
    if (hasPartnerConnection && parentCards.length >= 2) {
      const a = parentCards[0], b = parentCards[1];
      paths.push(`M ${a.x + cardW} ${a.y + cardH/2} H ${b.x}`);
    }
    if (parentCards.length && childCards.length) {
      const parentCenter = parentCards.reduce((sum, item) => sum + item.x + cardW/2, 0) / parentCards.length;
      const railY = childY - 25;
      // Join the descendant trunk directly to the parent/partner connector.
      // Both paths use the same junction coordinate so there can be no visual gap.
      const parentJunctionY = hasPartnerConnection && parentCards.length >= 2
        ? parentY + cardH / 2
        : parentY + cardH;
      paths.push(`M ${parentCenter} ${parentJunctionY} V ${railY}`);
      if (childCards.length > 1) paths.push(`M ${childCards[0].x + cardW/2} ${railY} H ${childCards[childCards.length-1].x + cardW/2}`);
      childCards.forEach((item) => paths.push(`M ${item.x + cardW/2} ${railY} V ${item.y}`));
    }
    return { width, height: otherCards.length ? otherY + cardH + 24 : childCards.length ? childY + cardH + 24 : parentY + cardH + 24, parentCards, childCards, otherCards, paths };
  }, [parents, children, otherPeople, hasPartnerConnection]);

  const viewBox = useMemo(() => {
    const w = viewportSize.width / treeZoom;
    const h = viewportSize.height / treeZoom;
    const x = layout.width / 2 - w / 2 - treeOffset.x / treeZoom;
    const y = -treeOffset.y / treeZoom;
    return `${x} ${y} ${w} ${h}`;
  }, [viewportSize, treeZoom, treeOffset, layout.width]);

  function renderPersonCard(item) {
    const person = item.person;
    const birthday = formatBirthday(person.date_of_birth);
    const avatar = person.avatar && person.avatar !== "smile" ? person.avatar : person.display_name?.charAt(0)?.toUpperCase() || "?";
    return (
      <foreignObject key={person.id} x={item.x} y={item.y} width={item.width} height={item.height}>
        <div xmlns="http://www.w3.org/1999/xhtml" className="family-tree-person-card">
          <div className="family-tree-person-avatar" aria-hidden="true">{avatar}</div>
          <div className="family-tree-person-details"><strong>{person.display_name}</strong>{birthday && <span>{birthday}</span>}</div>
        </div>
      </foreignObject>
    );
  }

  return (
    <section className="family-tree-page">
      <header className="family-tree-page-header">
        <div>
          <h1 className="hub-page-title">Family Tree</h1>
          <p>Explore the people and connections that make up your family.</p>
        </div>
      </header>

      {loading ? (
        <div className="family-tree-state-card">Loading your family tree…</div>
      ) : error ? (
        <div className="family-tree-state-card family-tree-error" role="alert">
          <strong>We couldn’t load your family tree.</strong>
          <span>{error}</span>
        </div>
      ) : treeData.people.length === 0 ? (
        <div className="family-tree-state-card">
          Your family tree is ready for its first people.
        </div>
      ) : (
        <>
          <div className="family-tree-intro-row">
            <div>
              <strong>Your immediate family</strong>
              <span>{treeData.people.length} people connected in your starting tree</span>
            </div>
            <div className="family-tree-mode-label">Explore</div>
          </div>

          <div
            ref={viewportRef}
            className="family-tree-viewport"
            aria-label="Family tree. Drag to explore, or pinch to zoom on a touch screen."
            onPointerDown={handleTreePointerDown}
            onPointerMove={handleTreePointerMove}
            onPointerUp={handleTreePointerUp}
            onPointerCancel={handleTreePointerUp}
            onLostPointerCapture={handleTreePointerUp}
          >
            <svg className="family-tree-svg-canvas" role="img" aria-label="Connected family tree" viewBox={viewBox} preserveAspectRatio="none">
              <g className="family-tree-svg-connectors">
                {layout.paths.map((path, index) => <path key={index} d={path} className="family-tree-connector-path" />)}
              </g>
              <g className="family-tree-svg-people">
                {layout.parentCards.map(renderPersonCard)}
                {layout.childCards.map(renderPersonCard)}
                {layout.otherCards.map(renderPersonCard)}
              </g>
            </svg>
          </div>

          <p className="family-tree-next-step">
            This is the starting point. The next phase will add expandable family branches,
            person details and navigation through relatives.
          </p>

          <div className="family-tree-controls-row">
            <div className="family-tree-viewport-controls">
              <div className="family-tree-zoom-control">
                <span>Zoom</span>
                <input
                  aria-label="Family tree zoom"
                  type="range"
                  min="0.5"
                  max="1.5"
                  step="0.05"
                  value={treeZoom}
                  onChange={(event) => setTreeZoom(Number(event.target.value))}
                />
                <output>{Math.round(treeZoom * 100)}%</output>
              </div>
              <button
                className="family-tree-center-button"
                type="button"
                onClick={() => {
                  setTreeOffset({ x: 0, y: 0 });
                  setTreeZoom(1);
                }}
              >
                Return to center
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
