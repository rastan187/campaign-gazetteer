const $=s=>document.querySelector(s), all=window.accounts
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const normalize=t=>t.normalize('NFD').replace(/\p{M}|[’']/gu,'').toLowerCase()
const names={active:'All active',Rumor:'Rumors',Discovery:'Discoveries',Request:'Requests',Resolved:'Resolved'}
const kinds=Object.keys(names).slice(1)
const params=new URLSearchParams(location.search)
const batch=10
const limits=new Map()
for(const k of kinds){
 const value=Number(params.get('show'+k))
 if(Number.isInteger(value)&&value>batch)limits.set(k,value)
}
let tab=Object.hasOwn(names,params.get('view'))?params.get('view'):'active'
let layout=params.get('layout')==='index'?'index':'text'
let selected=params.get('read')
const fields=['q','place','source','mapped','sort']
const inTab=(e,t)=>t==='active'?e.status==='active':e.kind===t
for(const k of ['place','source']){
 for(const v of [...new Set(all.map(e=>e[k]).filter(Boolean))].sort())$('#'+k).add(new Option(v,v))
}
for(const k of fields){
 const el=$('#'+k)
 if(params.has(k)){
  if(k==='mapped')el.checked=true
  else{el.value=params.get(k);if(el.selectedIndex===-1)el.selectedIndex=0}
 }
 el.oninput=()=>{limits.clear();render();returnToList()}
}
function returnToList(){
 const controls=$('.controls')
 const top=controls.parentElement.getBoundingClientRect().top+$('.title').offsetHeight
 if(top<0)window.scrollBy({top,behavior:'instant'})
}
function filterPanel(open){
 $('#filters').hidden=!open
 $('#toggle').setAttribute('aria-expanded',String(open))
}
$('#toggle').onclick=()=>filterPanel($('#filters').hidden)
const filtered=()=>$('#place').value||$('#source').value||$('#mapped').checked||$('#sort').value!=='curated'
if(filtered())filterPanel(true)
function updateURL(){
 const u=new URLSearchParams()
 if(tab!=='active')u.set('view',tab)
 for(const [k,v] of limits)u.set('show'+k,v)
 if(layout==='index'){u.set('layout','index');if(selected)u.set('read',selected)}
 for(const k of fields){
  const v=$('#'+k)
  if(k==='mapped'?v.checked:v.value&&v.value!=='curated')u.set(k,v.value)
 }
 history.replaceState(history.state,'',location.pathname+(u.size?'?'+u:'')+location.hash)
}
function mapLink(e){
 if(!e.hexes.length)return ''
 const area=e.location==='approximate'
 const hexes=(e.hexes.length===1?'Hex ':'Hexes ')+e.hexes.join(', ')
 const label=area?'Reported area: '+hexes:hexes
 return '<a class="map" aria-label="'+esc(label)+' — '+esc(e.title)+' on the map" href="../map/#entry='+encodeURIComponent(e.href.slice(6))+'">'+esc(label)+'</a>'
}
const para=p=>'<p class="'+(p.bold?'emphasis':p.list?'line':'')+'">'+esc(p.text)+'</p>'
function account(e){
 const id='item-'+e.slug
 const title='<h3><a href="#read/'+e.slug+'" aria-haspopup="dialog">'+esc(e.title)+'</a></h3>'
 const outcome=e.resolution?'<p class="outcome"><i>Outcome.</i> '+esc(e.resolution)+'</p>':''
 const body=e.paragraphs.map(para).join('')
 return '<article id="'+id+'">'+title+body+outcome+(e.hexes.length?' <span class="reference">['+mapLink(e)+']</span>':'')+'</article>'
}
function full(e,dialog=false){
 const notes=e.notes.map(([k,v])=>'<p><i>'+esc(k)+'.</i> '+esc(v)+'</p>').join('')
 const source=!e.notes.some(([k])=>k==='Source')&&e.source?'<p><i>Source.</i> '+esc(e.source)+'</p>':''
 const links=e.links.map(a=>'<a href="../wiki/'+a.target+'">'+esc(a.label)+'</a>')
 if(e.hexes.length)links.push(mapLink(e))
 links.push('<a href="..'+e.href+'">Wiki entry</a>')
 return '<div class="folio"><div class="rubric">'+esc(e.kind)+(e.place?' / '+esc(e.place):'')+'</div><h2'+(dialog?' id="detailtitle"':'')+'>'+esc(e.title)+'</h2>'+
 e.paragraphs.map(para).join('')+(e.resolution?'<p><b>Outcome.</b> '+esc(e.resolution)+'</p>':'')+
 '<div class="notes">'+source+notes+'</div><div class="refs">'+links.join(' · ')+'</div></div>'
}
function openAccount(slug){
 const entry=all.find(e=>e.slug===slug)
 if(!entry)return
 $('#detail').innerHTML=full(entry,true)
 $('dialog').showModal();$('dialog').scrollTop=0
}
function readHash(){
 if(location.hash.startsWith('#read/'))openAccount(location.hash.slice(6))
 else if($('dialog').open)$('dialog').close()
}
window.addEventListener('hashchange',readHash)
$('dialog').addEventListener('close',()=>{
 if(location.hash.startsWith('#read/')){
  if(history.state?.account)history.back()
  else history.replaceState(null,'',location.pathname+location.search)
 }
})
function section(k,entries,single=false){
 if(!entries.length)return ''
 const total=entries.length, shown=Math.min(limits.get(k)||batch,total)
 const remaining=total-shown
 const count=total>batch?'<small>'+shown+' of '+total+'</small>':''
 const more=remaining?'<div class="more"><button data-more="'+k+'">Show '+Math.min(batch,remaining)+' more '+names[k].toLowerCase()+'</button>'+
  (remaining>batch?'<button data-all="'+k+'">Show all '+total+'</button>':'')+'</div>':''
 // Keep previous pairs of columns intact as new batches appear.
 let rows=''
 for(let i=0;i<shown;i+=batch){
  const slice=entries.slice(i,Math.min(i+batch,shown))
  rows+='<div class="'+(single?(slice.length<3?'short':'columns'):'stack')+'">'+slice.map(account).join('')+'</div>'
 }
 return '<section data-group="'+k+'"><h2>'+names[k]+count+'</h2>'+rows+more+'</section>'
}
function printText(hits){
 const group=k=>section(k,hits.filter(e=>e.kind===k))
 const groups=kinds.filter(k=>hits.some(e=>e.kind===k))
 if(groups.length===1)return section(groups[0],hits,true)
 if(!groups.includes('Rumor'))return '<div class="spread"><div>'+group('Discovery')+'</div><div>'+group('Request')+'</div></div>'
 return '<div class="spread"><div>'+group('Rumor')+'</div><div>'+group('Discovery')+group('Request')+'</div></div>'
}
function readIndex(hits){
 const e=hits.find(e=>e.slug===selected)||hits[0]
 selected=e.slug
 return '<div class="index"><div class="directory">'+hits.map(a=>'<button aria-pressed="'+(a===e)+'" data-read="'+a.slug+'">'+esc(a.title)+'</button>').join('')+'</div><div id="reading">'+full(e)+'</div></div>'
}
function render(){
 const q=normalize($('#q').value.trim()),place=$('#place').value,source=$('#source').value,sort=$('#sort').value,mapped=$('#mapped').checked
 const matches=all.filter(e=>(!mapped||e.hexes.length)&&(!place||e.place===place)&&(!source||e.source===source)&&
 normalize([e.title,e.place,e.source,e.summary,e.kind,e.hexes.join(' '),...e.paragraphs.map(p=>p.text),...e.notes.flat(),...e.links.map(l=>l.label)].join(' ')).includes(q))
 const count=k=>matches.filter(e=>inTab(e,k)).length
 $('#sections').innerHTML=Object.keys(names).map(k=>'<button data-tab="'+k+'" aria-pressed="'+(tab===k)+'">'+names[k]+'</button>').join('')
 const hits=matches.filter(e=>inTab(e,tab))
 if(sort!=='curated')hits.sort((a,b)=>(sort==='place'?(a.place||'ZZZ').localeCompare(b.place||'ZZZ'):0)||a.title.localeCompare(b.title))
 const n=hits.length
 const shown=layout==='index'?n:kinds.reduce((sum,k)=>sum+Math.min(limits.get(k)||batch,hits.filter(e=>e.kind===k).length),0)
 $('#range').textContent=(shown<n?shown+' of ':'')+n+(n===1?' entry':' entries')+(filtered()||q?' found':'')
 $('#clear').hidden=!(filtered()||q)
 $('#toggle').textContent=filtered()?'Filtered':'Filter'
 document.querySelectorAll('[data-layout]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layout===layout)))
 const alt=tab==='Resolved'?'active':'Resolved'
 const more=count(alt)?alt:count('active')?'active':''
 $('#content').innerHTML=n?(layout==='index'?readIndex(hits):printText(hits)):
 '<div class="empty">No matches in '+names[tab].toLowerCase()+'. '+(more?'<button data-tab="'+more+'">See '+count(more)+' in '+names[more].toLowerCase()+'</button>':'<button class="reset">Clear filters</button>')+'</div>'
 updateURL()
}
document.addEventListener('click',ev=>{
 const link=ev.target.closest('a[href^="#read/"]')
 if(link&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&!ev.altKey&&!ev.button){
  ev.preventDefault()
  history.pushState({account:true},'',link.hash)
  readHash()
  return
 }
 const b=ev.target.closest('button')
 if(!b)return
 if(b.dataset.tab){tab=b.dataset.tab;render();returnToList();$('#sections [aria-pressed=true]').focus({preventScroll:true})}
 if(b.dataset.layout){layout=b.dataset.layout;render();returnToList()}
 if(b.dataset.more||b.dataset.all){
  const k=b.dataset.more||b.dataset.all
  const old=limits.get(k)||batch
  limits.set(k,b.dataset.all?all.length:old+batch)
  render()
  const first=document.querySelectorAll('[data-group="'+k+'"] h3 a')[old]
  first?.focus({preventScroll:true})
  if(first&&first.getBoundingClientRect().top>window.innerHeight-100)first.closest('article').scrollIntoView({block:'start'})
 }
 if(b.dataset.read){
   selected=b.dataset.read
   const e=all.find(e=>e.slug===selected)
   document.querySelectorAll('[data-read]').forEach(item=>item.setAttribute('aria-pressed',String(item===b)))
   $('#reading').innerHTML=full(e)
   if(matchMedia('(max-width: 740px)').matches)openAccount(selected)
   updateURL()
 }
 if(b.matches('.reset')){
  for(const k of fields){const el=$('#'+k);if(k==='mapped')el.checked=false;else el.value=k==='sort'?'curated':''}
  limits.clear();render();returnToList()
 }
})
$('dialog').onclick=e=>{if(e.target===$('dialog'))$('dialog').close()}
render()
readHash()
