const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'../../../out')
const out=path.join(root,'journal')
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
const records=JSON.parse(read('wiki/map-links.json')).records.filter(n=>n.status)
const index=read('wiki/party-knowledge/index.html')
const groups=index.split(/<h2 id="(?:rumors|requests|known-information|resolved)">/)
const clean=s=>s.replace(/<[^>]+>/g,'').replace(/&#x27;/g,"'").replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim()
const entries=records.map(record=>{
 const slug=record.href.split('/').pop()
 const rank=999
 const article=read(record.href+'.html').match(/<article\b[^>]*>([\s\S]*?)<\/article>/)[1]
  .replace(/<(nav|svg|blockquote)\b[^>]*>[\s\S]*?<\/\1>/g,'')
 const group=groups.findIndex(g=>g.includes('data-url="party-knowledge/'+slug+'"'))
 const kind=record.status!=='active'?'Resolved':({rumor:'Rumor',request:'Request',knowledge:'Discovery',discovery:'Discovery'})[record.category]||({1:'Rumor',2:'Request',3:'Discovery'})[group]
 const paragraphs=[],notes=[],links=[]
 let section=''
 for(const [,tag,raw] of article.matchAll(/<(h2|p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)){
   const text=clean(raw)
   if(tag==='h2'){section=text;continue}
   if(!text||raw.includes('data-slug="party-knowledge/index"')||raw.includes('map/#entry='))continue
   if(section==='Related people and places'){
     for(const [,target,label] of raw.matchAll(/data-slug="([a-z0-9/-]+)">([^<]+)<\/a>/gi))links.push({label:clean(label),target})
   }else if(section==='Source'||section==='Location')notes.push([section,text])
   else paragraphs.push({text,bold:raw.startsWith('<strong>')&&raw.endsWith('</strong>'),list:tag==='li'})
 }
 if(!paragraphs.length||!kind)throw Error('Inspect '+slug+' before building')
 const place=notes.find(([k])=>k==='Location')?.[1]||links.find(l=>l.target.startsWith('settlements/'))?.label||record.place||''
 const source=notes.find(([k])=>k==='Source')?.[1]||links.find(l=>l.target.startsWith('people/'))?.label||record.source||''
 return {slug,rank,place,source,kind,paragraphs,notes,links,...record}
}).sort((a,b)=>a.rank-b.rank)
console.log(entries.map(x=>x.kind+' '+x.slug+' '+x.paragraphs.length).join('\n'))
fs.mkdirSync(out,{recursive:true})
for(const file of ['style.css','journal.js','index.html'])fs.copyFileSync(path.join(__dirname,file),path.join(out,file))
fs.writeFileSync(path.join(out,'entries.js'),'window.accounts='+JSON.stringify(entries).replaceAll('<','\\u003c')+';\n')
