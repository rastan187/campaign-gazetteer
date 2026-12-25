"use client";
import { useEffect, useState } from "react";
import styles from "./overview.module.css";
const base=process.env.NEXT_PUBLIC_SITE_PREFIX??"";
const dateLabel=(day:number)=>day===365?"Hinge Day":Math.ceil(day/28)+"/"+((day-1)%28+1);
type Story={href:string;title:string;summary:string;category?:string;status?:string;hexes:string[];location:string;recency?:number;dueDay?:number};
type Calendar={today:number;days:string[][];events:{day:number;title:string;status:string}[]};

export function Overview(){
  const [calendar,setCalendar]=useState<Calendar>();
  const [records,setRecords]=useState<Story[]>();
  const [error,setError]=useState(false);
  useEffect(()=>{
    function showRealm(){
      const id=location.hash.slice(1);
      if(["xiiom","kumoi","namarath","endulia","serevan-empire"].includes(id)){
        location.replace(base+"/realms/#"+id);
      }
    }
    showRealm();
    window.addEventListener("hashchange",showRealm);
    const controller=new AbortController();
    async function load(url:string){
      const r=await fetch(base+url,{signal:controller.signal});
      if(!r.ok)throw Error(url);
      return r.json();
    }
    const failed=()=>{if(!controller.signal.aborted)setError(true)};
    load("/calendar/days.json").then(setCalendar).catch(failed);
    load("/wiki/map-links.json").then(r=>setRecords(r.records)).catch(failed);
    return ()=>{controller.abort();window.removeEventListener("hashchange",showRealm)};
  },[]);

  const d=calendar?.days[calendar.today-1];
  const active=records?.filter(r=>r.status==="active")??[];
  const recent=(a:Story,b:Story)=>(b.recency??0)-(a.recency??0);
  const requests=active.filter(r=>r.category==="request").sort((a,b)=>
    (a.dueDay??Infinity)-(b.dueDay??Infinity)||recent(a,b));
  const rumors=active.filter(r=>r.category==="rumor");
  const discoveries=active.filter(r=>!["rumor","request"].includes(r.category??"")).sort(recent);
  const upcoming=calendar?.events.filter(e=>e.day>=calendar.today&&e.status==="open").sort((a,b)=>a.day-b.day)??[];
  function section(label:string,view:string,items:Story[],limit:number){
    if(!items.length)return null;
    return <section>
      <h2>{label}<a href={base+"/journal/?view="+view}>All {items.length} →</a></h2>
      {items.slice(0,limit).map(r=><article key={r.href}>
        <h3><a href={base+"/journal/#read/"+r.href.split("/").pop()}>{r.title}</a></h3>
        <p>{r.dueDay&&<b>Due {dateLabel(r.dueDay)}. </b>}{r.summary}{r.hexes.length>0&&<> <a className={styles.hex} href={base+"/map/#entry="+encodeURIComponent(r.href.slice(6))}>
          [{r.location==="approximate"?"Reported area":(r.hexes.length===1?"Hex ":"Hexes ")+r.hexes.join(", ")}]</a></>}</p>
      </article>)}
    </section>
  }
  return <div aria-label="Campaign overview" role="region">
    <div className={styles.almanac}>
      <a href={base+"/calendar/"}>{d?d[1]:"Calendar"}</a>
      {d&&<><span>{d[4]} · {d[5]}</span><span>{d[13]} · {d[14]}° / {d[15]}° C</span><span>{d[7]} · {d[12]}</span></>}
      <a href={base+"/map/"}>Region I map →</a>
    </div>
    {error&&<p>Some entries could not load. <a href={base+"/journal/"}>Open Party Knowledge</a></p>}
    <div className={styles.columns}>
      <div>
        {section("Discoveries","Discovery",discoveries,3)}
        {section("Requests","Request",requests,2)}
      </div>
      <div>
        {upcoming.length>0&&<section><h2>Coming up<a href={base+"/calendar/"}>Calendar →</a></h2>
          {upcoming.slice(0,4).map((e,i)=><p key={i}>
            <a href={base+"/calendar/?day="+e.day}><b>{dateLabel(e.day)}</b> {e.title}</a>
          </p>)}
        </section>}
        {section("Rumors","Rumor",rumors,4)}
      </div>
    </div>
    <nav className={styles.index} aria-label="Campaign indexes">
      <a href={base+"/journal/?layout=index"}>Party Knowledge index</a>
      <a href={base+"/realms/"}>The Five Realms</a>
      <a href={base+"/wiki/people/"}>People</a>
      <a href={base+"/wiki/settlements/"}>Places</a>
      <a href={base+"/journal/?view=Resolved"}>Resolved leads</a>
    </nav>
  </div>;
}
