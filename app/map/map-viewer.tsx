"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import styles from "./map.module.css";
import { landmarks, reportedAreas } from "./landmarks";
import { readMapSelection, mapSelectionHash, selectionForHex, hexPosition, hexBounds } from "./map-selection";
import { mapDetails, type WikiRecord, type WikiRequest } from "./map-details";

function RequestSections({ requests = [], sitePrefix }: { requests?: WikiRequest[]; sitePrefix: string }) {
  const active = requests.filter((request) => request.status === "active");
  const past = requests.filter((request) => request.status !== "active");
  const list = (entries: WikiRequest[]) => <ul>{entries.map((request) => <li key={request.href}>
    <a href={`${sitePrefix}${request.href}`}>{request.title}</a> · {request.statusLabel}
    <p>{request.summary}</p>
  </li>)}</ul>;
  return <>{active.length > 0 && <section aria-label="Outstanding requests"><h3>Outstanding requests</h3>{list(active)}</section>}
    {past.length > 0 && <details><summary>Past requests</summary>{list(past)}</details>}</>;
}

type MapTile = {
  layer: string;
  asset: string;
  rotation: number;
  mirror: boolean;
};

type MapCell = {
  index: number;
  coordinate: string;
  column: number;
  row: number;
  title: string;
  description: string;
  tiles: MapTile[];
};

type PlayerMap = {
  name: string;
  width: number;
  height: number;
  knownLocationCount: number;
  cells: MapCell[];
};

const sitePrefix = process.env.NEXT_PUBLIC_SITE_PREFIX ?? "";

type ViewTransform = {
  x: number;
  y: number;
  scale: number;
};

const TILE_SIZE = 176;
const X_STEP = TILE_SIZE * 0.79;
const Y_STEP = TILE_SIZE * 0.68;
const ROW_OFFSET = X_STEP / 2;
const MIN_SCALE = 0.005;
const MAX_SCALE = 2.25;

export function MapViewer({ map }: { map: PlayerMap }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    cellIndex: number | null;
  } | null>(null);
  const draggedRef = useRef(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; worldX: number; worldY: number; scale: number } | null>(null);
  const [selectedCell, setSelectedCell] = useState<MapCell | null>(null);
  const [wikiRecords, setWikiRecords] = useState<WikiRecord[]>([]);
  const [activeEntryHref, setActiveEntryHref] = useState<string | null>(null);
  const { activeEntry, primaryEntry, sameLocation, relatedEntries } = mapDetails(wikiRecords, selectedCell, activeEntryHref);
  const [outlinesVisible, setOutlinesVisible] = useState(true);
  const highlightedHexes = new Set(outlinesVisible ? primaryEntry?.hexes ?? [] : []);
  useEffect(() => { setOutlinesVisible(true); setLinkStatus(""); }, [primaryEntry?.href]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${sitePrefix}/wiki/map-links.json`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : { records: [] })
      .then((data) => { if (!controller.signal.aborted && Array.isArray(data.records)) setWikiRecords(data.records.filter((record: WikiRecord) => record.map === "region-i" && Array.isArray(record.hexes) && typeof record.href === "string" && record.href.startsWith("/wiki/"))); })
      .catch(() => { /* The map's existing field notes remain available without wiki data. */ });
    return () => controller.abort();
  }, []);
  const [view, setView] = useState<ViewTransform>({ x: 0, y: 0, scale: 0.3 });
  const [query, setQuery] = useState("");
  const [pins,setPins] = useState(true);
  const groups = useMemo(()=>landmarks(map.cells,wikiRecords,view.scale),[map.cells,wikiRecords,view.scale]);
  const areas = useMemo(()=>reportedAreas(map.cells,wikiRecords),[map.cells,wikiRecords]);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [linkStatus, setLinkStatus] = useState("");
  const [tileError, setTileError] = useState(false);
  const knownLocations = map.cells.filter((cell) => cell.title);
  const matches = (query.trim() ? map.cells : knownLocations).filter((cell) => `${cell.title} ${cell.coordinate}`.toLowerCase().includes(query.trim().toLowerCase()));

  const world = useMemo(
    () => ({
      width: TILE_SIZE + (map.width - 1) * X_STEP + ROW_OFFSET,
      height: TILE_SIZE + (map.height - 1) * Y_STEP,
    }),
    [map.height, map.width],
  );

  const fitMap = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const padding = viewport.clientWidth < 640 ? 20 : 48;
    const nextScale = Math.max(
      MIN_SCALE,
      Math.min(
        (viewport.clientWidth - padding) / world.width,
        (viewport.clientHeight - padding) / world.height,
        1,
      ),
    );

    setView({
      scale: nextScale,
      x: (viewport.clientWidth - world.width * nextScale) / 2,
      y: (viewport.clientHeight - world.height * nextScale) / 2,
    });
  }, [world.height, world.width]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    fitMap();
    let width = viewport.clientWidth;
    let height = viewport.clientHeight;
    const observer = new ResizeObserver(() => {
      if (viewport.clientWidth !== width || viewport.clientHeight !== height) {
        const nextWidth = viewport.clientWidth;
        const nextHeight = viewport.clientHeight;
        setView((current) => ({ ...current, x: current.x + (nextWidth - width) / 2, y: current.y + (nextHeight - height) / 2 }));
        width = nextWidth; height = nextHeight;
      }
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [fitMap]);

  function centerOn(cell: MapCell) {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const x = (cell.column - 1) * X_STEP + ((cell.row - 1) % 2) * ROW_OFFSET + TILE_SIZE / 2;
    const y = (cell.row - 1) * Y_STEP + TILE_SIZE / 2;
    setView((current) => { const scale = Math.max(current.scale, .5); return { scale, x: viewport.clientWidth / 2 - x * scale, y: viewport.clientHeight / 2 - y * scale }; });
  }

  const fitArea = useCallback((coordinates: string[]) => {
    const viewport = viewportRef.current;
    const bounds = hexBounds(map.cells.filter((cell) => coordinates.includes(cell.coordinate)), TILE_SIZE);
    if (!viewport || !bounds) return;
    const toolsSpace = viewport.clientWidth < 420 ? 118 : 76;
    const padding = 48;
    const scale = Math.max(MIN_SCALE, Math.min(1.25,
      (viewport.clientWidth - padding) / bounds.width,
      (viewport.clientHeight - toolsSpace - padding) / bounds.height));
    setView({ scale,
      x: viewport.clientWidth / 2 - (bounds.left + bounds.width / 2) * scale,
      y: toolsSpace + (viewport.clientHeight - toolsSpace) / 2 - (bounds.top + bounds.height / 2) * scale,
    });
  }, [map.cells]);

  useEffect(() => {
    if (activeEntry) { setDetailsOpen(true); fitArea(activeEntry.hexes); }
  }, [activeEntry, fitArea]);

  function selectCell(cell: MapCell, center = false, fromIndex = false) {
    setSelectedCell(cell);
    setDetailsOpen(true);
    const selection = selectionForHex(activeEntry, cell, fromIndex);
    setActiveEntryHref(selection.entryHref);
    const hash = mapSelectionHash(selection.entryHref, selection.coordinate);
    if (window.location.hash !== hash) window.history.pushState(null, "", hash);
    if (center) centerOn(cell);
  }

  useEffect(() => {
    function readHash() {
      const selection = readMapSelection(window.location.hash);
      setActiveEntryHref(selection.entryHref);
      if (selection.entryHref && !selection.coordinate) { setSelectedCell(null); return; }
      if (!selection.coordinate) { setSelectedCell(null); fitMap(); return; }
      const cell = map.cells.find((cell) => cell.coordinate === selection.coordinate);
      setSelectedCell(cell ?? null);
      if (cell) { setDetailsOpen(true); centerOn(cell); }
    }
    readHash();
    const onHistory = () => readHash();
    window.addEventListener("hashchange", onHistory);
    window.addEventListener("popstate", onHistory);
    return () => { window.removeEventListener("hashchange", onHistory); window.removeEventListener("popstate", onHistory); };
  }, [map.cells, fitMap]);

  function panBy(x: number, y: number) { setView((current) => ({ ...current, x: current.x + x, y: current.y + y })); }

  function zoomBy(factor: number) {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const centerX = viewport.clientWidth / 2;
    const centerY = viewport.clientHeight / 2;

    setView((current) => {
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, current.scale * factor));
      const worldX = (centerX - current.x) / current.scale;
      const worldY = (centerY - current.y) / current.scale;
      return {
        scale,
        x: centerX - worldX * scale,
        y: centerY - worldY * scale,
      };
    });
  }

  function handleWheel(event: ReactWheelEvent<HTMLDivElement>) {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const anchorX = event.clientX - rect.left;
    const anchorY = event.clientY - rect.top;
    const factor = event.deltaY < 0 ? 1.12 : 0.89;

    setView((current) => {
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, current.scale * factor));
      const worldX = (anchorX - current.x) / current.scale;
      const worldY = (anchorY - current.y) / current.scale;
      return {
        scale,
        x: anchorX - worldX * scale,
        y: anchorY - worldY * scale,
      };
    });
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("[data-map-control]")) return;

    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const rect = event.currentTarget.getBoundingClientRect();
      pinch.current = { distance: Math.hypot(b.x - a.x, b.y - a.y), scale: view.scale,
        worldX: ((a.x + b.x) / 2 - rect.left - view.x) / view.scale,
        worldY: ((a.y + b.y) / 2 - rect.top - view.y) / view.scale };
      draggedRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    const cellButton = target.closest<HTMLButtonElement>("[data-cell-index]");
    event.currentTarget.setPointerCapture(event.pointerId);
    draggedRef.current = false;
    pointerRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: view.x,
      originY: view.y,
      cellIndex: cellButton ? Number(cellButton.dataset.cellIndex) : null,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const rect = event.currentTarget.getBoundingClientRect();
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, pinch.current.scale * Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, pinch.current.distance)));
      setView({ scale, x: (a.x + b.x) / 2 - rect.left - pinch.current.worldX * scale, y: (a.y + b.y) / 2 - rect.top - pinch.current.worldY * scale });
      return;
    }
    const pointer = pointerRef.current;
    if (!pointer || pointer.id !== event.pointerId) return;
    const deltaX = event.clientX - pointer.startX;
    const deltaY = event.clientY - pointer.startY;
    if (Math.hypot(deltaX, deltaY) > 5) draggedRef.current = true;
    setView((current) => ({
      ...current,
      x: pointer.originX + deltaX,
      y: pointer.originY + deltaY,
    }));
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    if (pinch.current) { pinch.current = null; pointerRef.current = null; draggedRef.current = true; }
    const pointer = pointerRef.current;
    if (pointer?.id === event.pointerId) {
      const cellIndex = pointer.cellIndex;
      pointerRef.current = null;
      event.currentTarget.releasePointerCapture(event.pointerId);
      if (!draggedRef.current && cellIndex !== null) {
        const cell = map.cells.find((cell) => cell.index === cellIndex);
        if (cell && event.type !== "pointercancel") selectCell(cell);
      }
      draggedRef.current = false;
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className={styles.mapPage}>
      <header className={styles.mapHeader}>
        <div>
          <h1>{map.name}</h1>
        </div>
        <div className={styles.headerActions}>
          <span>{map.knownLocationCount} known locations</span>
          <Link href="/house-rules/#wilderness-travel">Travel rules</Link>
        </div>
      </header>

      <section className={styles.viewerShell} aria-label={`${map.name} hex map`}>
        <div
          ref={viewportRef}
          tabIndex={0}
          role="region"
          aria-label="Interactive map"
          aria-describedby="map-help"
          className={styles.viewport}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            const directions: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
            if (directions[event.key]) {
              event.preventDefault();
              const [dx, dy] = directions[event.key];
              const from = selectedCell ?? map.cells[Math.floor(map.cells.length / 2)];
              const cell = map.cells.find((cell) => cell.column === Math.max(1, Math.min(map.width, from.column + dx)) && cell.row === Math.max(1, Math.min(map.height, from.row + dy)));
              if (cell) selectCell(cell, true);
            } else if (event.key === "+" || event.key === "=") { event.preventDefault(); zoomBy(1.25); }
            else if (event.key === "-") { event.preventDefault(); zoomBy(.8); }
            else if (event.key.toLowerCase() === "f") { event.preventDefault(); fitMap(); }
          }}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div
            className={styles.mapTools}
            aria-label="Map controls"
            data-map-control
            onPointerDown={(event) => event.stopPropagation()}
          >
            <div className={styles.controlGroup} role="group" aria-label="Map zoom">
            <button type="button" aria-label="Show map markers" aria-pressed={pins} onClick={()=>setPins(!pins)}>Pins {pins?"on":"off"}</button>
            <button type="button" onClick={() => zoomBy(1.25)} aria-label="Zoom in">
              +
            </button>
            <button type="button" onClick={() => zoomBy(0.8)} aria-label="Zoom out">
              −
            </button>
            <button type="button" onClick={fitMap} aria-label="Fit map to screen">
              Fit
            </button>
            </div>
            <div className={styles.controlGroup} role="group" aria-label="Map pan">
            <button type="button" onClick={() => panBy(100, 0)} aria-label="Pan map left">←</button>
            <button type="button" onClick={() => panBy(-100, 0)} aria-label="Pan map right">→</button>
            <button type="button" onClick={() => panBy(0, 100)} aria-label="Pan map up">↑</button>
            <button type="button" onClick={() => panBy(0, -100)} aria-label="Pan map down">↓</button>
            </div>
          </div>
          {tileError && <p className={styles.assetError} role="status">Some map artwork could not load. You can still search locations and read field notes. Reload the page to retry.</p>}

          <div
            className={styles.mapWorld}
            aria-hidden="true"
            style={
              {
                width: world.width,
                height: world.height,
                transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
              } as CSSProperties
            }
          >
            {map.cells.map((cell) => {
              const left = (cell.column - 1) * X_STEP + ((cell.row - 1) % 2) * ROW_OFFSET;
              const top = (cell.row - 1) * Y_STEP;
              const isSelected = selectedCell?.coordinate === cell.coordinate && (outlinesVisible || !primaryEntry?.hexes.includes(cell.coordinate));

              return (
                <div
                  className={styles.hexCell}
                  key={cell.coordinate}
                  style={{ left, top, width: TILE_SIZE, height: TILE_SIZE }}
                >
                  {cell.tiles.map((tile, tileIndex) => (
                    // The generated dataset contains player-safe asset names only.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={`${tile.layer}-${tileIndex}`}
                      className={styles.tile}
                      src={`../map-tiles/${tile.asset}`}
                      alt=""
                      draggable={false}
                      onError={() => setTileError(true)}
                      style={{
                        transform: `rotate(${tile.rotation * 60}deg) scaleX(${tile.mirror ? -1 : 1})`,
                      }}
                    />
                  ))}
                  <button
                    type="button"
                    className={`${styles.hexButton} ${isSelected ? styles.selectedHex : ""}`}
                    data-cell-index={cell.index}
                    tabIndex={-1}
                    onClick={(event) => {
                      if (event.detail === 0) selectCell(cell);
                    }}
                    aria-label={`Hex ${cell.coordinate}${cell.title ? `, ${cell.title}` : ""}`}
                  >
                    <span>{cell.coordinate}</span>
                  </button>
                </div>
              );
            })}
            <svg className={styles.highlightOverlay} width={world.width} height={world.height} viewBox={`0 0 ${world.width} ${world.height}`} aria-hidden="true">
              {map.cells.filter((cell) => highlightedHexes.has(cell.coordinate) || (selectedCell?.coordinate === cell.coordinate && (outlinesVisible || !primaryEntry?.hexes.includes(cell.coordinate)))).map((cell) => {
                const { x, y } = hexPosition(cell, TILE_SIZE);
                const points = [[88, 8], [158, 48], [158, 128], [88, 168], [18, 128], [18, 48]].map(([dx, dy]) => `${x + dx},${y + dy}`).join(" ");
                return <polygon key={cell.coordinate} points={points} vectorEffect="non-scaling-stroke" className={highlightedHexes.has(cell.coordinate) ? styles.areaHex : styles.selectedOutline} data-highlighted-hex={highlightedHexes.has(cell.coordinate) ? cell.coordinate : undefined} />;
              })}
            </svg>
          </div>
          {pins && <svg width="100%" height="100%" className={styles.highlightOverlay} aria-hidden="true">
            <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
              {areas.map(a=>(primaryEntry?.href!==a.record.href || outlinesVisible) &&
                <g key={a.record.href}>
                  <path d={a.fill} fill="#ffcf60" fillOpacity=".3"/>
                  <path d={a.outline} stroke="#372b19" strokeWidth="3" fill="none" vectorEffect="non-scaling-stroke"/>
                  <path d={a.outline} className={styles.reportOutline} vectorEffect="non-scaling-stroke"/>
                </g>)}
            </g>
          </svg>}
          {pins && areas.map(({record,left,top})=>
            <button key={record.href} data-map-control data-area="true" className={styles.areaLabel}
              aria-label={"Reported area · "+record.title} style={{left:view.x+left*view.scale,top:view.y+top*view.scale}}
              onClick={()=>{
                setSelectedCell(null);setActiveEntryHref(record.href);setDetailsOpen(true);setOutlinesVisible(true);
                fitArea(record.hexes);
                const hash=mapSelectionHash(record.href,null);
                if(location.hash!==hash)history.pushState(null,"",hash);
              }}>{record.title}</button>)}
          {pins && groups.map(g=>{
            const cell=g.cells[0], records=[...g.records], record=records[0];
            const symbol=g.names.size>1 ? g.names.size : record?.category==="rumor"?"?":record?.category==="request"?"!":record?.status?"◆":"■";
            const text=[...g.names].join(" / ");
            return <button key={cell.coordinate} data-map-control className={styles.pin}
              style={{left:view.x+g.x,top:view.y+g.y}} title={text}
              aria-label={(g.cells.length>1?"Zoom to ":"Inspect ")+text+" · "+g.cells.map(c=>c.coordinate).join(", ")}
              onClick={()=>{
                if(g.cells.length>1 && g.names.size>1) fitArea(g.cells.map(c=>c.coordinate));
                else if(records.length===1 && (!cell.title||cell.title===record.title)){
                  setSelectedCell(null);setActiveEntryHref(record.href);setDetailsOpen(true);setOutlinesVisible(true);
                  fitArea(record.hexes);
                  const hash=mapSelectionHash(record.href,null);
                  if(location.hash!==hash)history.pushState(null,"",hash);
                }else selectCell(cell,true,true);
              }}>{symbol}{g.label&&<span>{g.label}</span>}</button>
          })}
        </div>

        <aside className={`${styles.details} ${!detailsOpen ? styles.detailsCollapsed : ""}`}>
          <button className={styles.detailsToggle} type="button" aria-expanded={detailsOpen} aria-controls="map-details" onClick={() => setDetailsOpen(!detailsOpen)}>{detailsOpen ? "Hide details & locations ↓" : "Show details & locations ↑"}</button>
          <div id="map-details" hidden={!detailsOpen}>
          {primaryEntry && <section className={styles.areaSummary} aria-label="Location summary">
            <p className={styles.detailCoordinate}>{primaryEntry.location === "approximate" ? "Reported area" : primaryEntry.hexes.length === 1 ? "Hex" : "Known area"} · {primaryEntry.hexes.join(" · ")}</p>
            <h2>{primaryEntry.title}</h2>
            {primaryEntry.statusLabel && <p><strong>{primaryEntry.statusLabel}</strong></p>}
            <p>{primaryEntry.summary}</p>
            <RequestSections requests={primaryEntry.requests} sitePrefix={sitePrefix} />
            {primaryEntry.location === "approximate" && <p className={styles.areaHint}>The party knows the broad area. No precise site is marked.</p>}
            <a href={`${sitePrefix}${primaryEntry.href}`}>Read full entry</a>
            <div className={styles.areaActions}>
              <button type="button" onClick={() => { setOutlinesVisible(true); fitArea(primaryEntry.hexes); }}>Fit location</button>
              <button type="button" aria-pressed={outlinesVisible} onClick={() => setOutlinesVisible(!outlinesVisible)}>{outlinesVisible ? "Hide outlines" : "Show outlines"}</button>
            </div>
          </section>}
          <div className={styles.fieldNotes} aria-live="polite" aria-atomic="true">
          {selectedCell ? (
            <>
              {!sameLocation && <><p className={styles.detailCoordinate}>Hex {selectedCell.coordinate}</p>
              <h2>{selectedCell.title || "Open country"}</h2></>}
              {selectedCell.description ? <>{sameLocation && <h3>Field notes</h3>}<p>{selectedCell.description}</p></> : !primaryEntry && relatedEntries.length === 0 ? <p>No discovery has been recorded here yet.</p> : null}
              {relatedEntries.length > 0 && <section className={styles.wikiEntries} aria-label="Related wiki entries">
                <h3>Related entries</h3>
                {relatedEntries.map((record) => <div key={record.href}>
                  <a href={`${sitePrefix}${record.href}`}>{record.title}</a>
                  {record.statusLabel && <p><strong>{record.statusLabel}</strong></p>}
                  <p>{record.summary}</p>
                  <RequestSections requests={record.requests} sitePrefix={sitePrefix} />
                </div>)}
              </section>}
            </>
          ) : !primaryEntry ? (
            <>
              <h2>Map key</h2>
              <p>■ Place · ? Rumor · ! Request · ◆ Discovery</p>
              <p>Dashed outlines show reported areas. Choose a name to inspect the whole area or a number to see grouped entries.</p>
              <p>Tap a hex to read what the party knows about it.</p>
            </>
          ) : null}
          </div>
          {(selectedCell || activeEntry) && <button className={styles.copyLink} type="button" onClick={async () => {
            const hash = mapSelectionHash(activeEntryHref, selectedCell?.coordinate ?? null);
            try { const url = new URL(window.location.href); url.hash = hash; await navigator.clipboard.writeText(url.href); setLinkStatus("Link copied"); } catch { setLinkStatus(`Share this page with ${hash} at the end of its address.`); }
          }}>{activeEntry ? "Copy area link" : "Copy hex link"}</button>}
          <p role="status" className={styles.linkStatus}>{linkStatus}</p>
          <details className={styles.locationIndex} open><summary>Find a location or hex</summary>
            <label htmlFor="map-search">Location name or coordinate</label><input id="map-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or hex, e.g. 0101" />
            <p>{query ? `${matches.length} match${matches.length === 1 ? "" : "es"}` : `${knownLocations.length} known locations`}</p>
            <ul>{matches.slice(0, 50).map((cell) => <li key={cell.coordinate}><button type="button" onClick={() => selectCell(cell, true, true)} aria-pressed={selectedCell?.coordinate === cell.coordinate}><span>{cell.title || "Open country"}</span><span>{cell.coordinate}</span></button></li>)}</ul>
            {matches.length === 0 && <p>No match. Try a four-digit hex coordinate or part of a location name.</p>}
            {matches.length > 50 && <p>Showing 50 results. Enter more of the name or coordinate.</p>}
          </details>
          <p id="map-help" className={styles.help}>Drag to pan; pinch or use + / − to zoom. With the map focused, use arrow keys to explore hexes, + / − to zoom, and F to fit the whole map.</p>
          <div className={styles.legend}>
            <span><i className={styles.legendLocation} /> Named location</span>
            <span><i className={styles.legendKnown} /> Known terrain</span>
          </div>
          </div>
        </aside>
      </section>
    </main>
  );
}
