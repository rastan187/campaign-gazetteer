import type { WikiRecord } from "./map-details";
type Cell = { coordinate:string; title:string; row:number; column:number };
type Group<T> = { x:number; y:number; cells:T[]; records:Set<WikiRecord>; names:Set<string>; label:string };
// Use integer lattice coordinates so shared edges cancel exactly, even on staggered rows.
export function reportedAreas(cells:Cell[], records:WikiRecord[]) {
  const positions=new Map(cells.map(c=>[c.coordinate,[2*(c.column-1)+(c.row-1)%2,3*(c.row-1)]]));
  const world=([x,y]:number[])=>[88+x*176*.395,88+y*176*.68/3];
  const offsets=[[0,-2],[1,-1],[1,1],[0,2],[-1,1],[-1,-1]];
  return records.filter(r=>r.location==="approximate"&&(!r.status||r.status==="active")).flatMap(record=>{
    const centers=[...new Set(record.hexes)].flatMap(h=>positions.has(h)?[positions.get(h)!]:[]);
    if(!centers.length)return [];
    const edges=new Map<string,string>();
    let fill="",x=0,y=0;
    for(const [cx,cy] of centers){
      x+=cx;y+=cy;
      const corners=offsets.map(([dx,dy])=>world([cx+dx,cy+dy]).join(","));
      fill+="M"+corners.join("L")+"Z";
      corners.forEach((a,i)=>{
        const b=corners[(i+1)%6];
        if(!edges.delete(b+"L"+a))edges.set(a+"L"+b,"M"+a+"L"+b);
      });
    }
    const [left,top]=world([x/centers.length,y/centers.length]);
    return [{record,fill,outline:[...edges.values()].join(""),left,top}];
  });
}
export function landmarks<T extends Cell>(cells:T[], records:WikiRecord[], scale:number) {
  const byHex = new Map<string,WikiRecord[]>();
  for (const record of records) {
    if (record.location==="approximate" || (record.status && record.status !== "active")) continue;
    for (const h of record.hexes) byHex.set(h,[...(byHex.get(h) ?? []),record]);
  }
  const groups:Group<T>[]=[];
  for (const cell of cells) {
    const hits = byHex.get(cell.coordinate) ?? [];
    if (!cell.title && !hits.length) continue;
    const x = ((cell.column-1)*.79 + (cell.row-1)%2*.395 + .5)*176*scale;
    const y = ((cell.row-1)*.68 + .5)*176*scale;
    // Only merge whole hexes at low zoom. Keep all reported hexes equal.
    const group = groups.find(g=>Math.hypot(g.x-x,g.y-y)<38);
    const g:Group<T> = group ?? {x,y,cells:[],records:new Set(),names:new Set(),label:""};
    if (!group) groups.push(g);
    g.cells.push(cell);
    if (cell.title) g.names.add(cell.title);
    for (const record of hits) {
      g.names.add(record.title);
      g.records.add(record);
    }
  }
  for (const g of groups) {
    if (scale < .32 || g.cells.length>1) continue;
    if (groups.some(other=>other!==g && Math.abs(other.x-g.x)<100 && Math.abs(other.y-g.y-30)<22)) continue;
    if (groups.some(other=>other.label && Math.abs(other.x-g.x)<165 && Math.abs(other.y-g.y)<24)) continue;
    g.label=g.cells[0].title || [...g.names][0];
  }
  return groups;
}
