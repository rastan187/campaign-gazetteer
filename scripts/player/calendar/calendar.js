const $=id=>document.getElementById(id),gm=!!$('edit')
let data,current,selected,editing,key
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const turn=n=>Math.ceil(n/28), date=n=>n===365?'Hinge Day':turn(n)+'/'+((n-1)%28+1)
const labels={open:'Scheduled',check:'To check',done:'Done',cancel:'Canceled',gm:'GM',players:'Preview',public:'Approved',faction:'Faction'}
const events=n=>data.events.filter(e=>e.day===n&&e.status!=='cancel')
function phase(d,size){
 const f=parseFloat(d[8])/100
 const side=Number(+d[3]<=15)
 const elliptical=f<0.5?1-side:side
 return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" role="img" aria-label="'+esc(d[7])+'"><circle cx="12" cy="12" r="11" fill="currentColor"/><path fill="var(--paper)" d="M12 2 A10 10 0 0 '+side+' 12 22 A'+Math.abs(10-20*f)+' 10 0 0 '+elliptical+' 12 2Z"/></svg>'
}
function item(e,agenda){
 const badge=gm?[e.status==='open'?'':labels[e.status],labels[e.scope]].filter(Boolean).join(' · '):e.status==='done'?'Done':''
 return '<button class="entry" '+(gm?'data-edit="'+esc(e.id)+'"':'data-go="'+e.day+'"')+'>'+
 (agenda?'<b>'+date(e.day)+'</b>':'')+'<span>'+esc(e.title)+'</span><small>'+esc(badge)+'</small></button>'+
 (!agenda&&e.publicText&&(!gm||['public','players'].includes(e.scope))?'<p class="note">'+esc(e.publicText)+'</p>':'')+
 (!agenda&&gm&&e.note?'<p class="note">'+esc(e.note)+'</p>':'')
}
function render(){
 const first=(current-1)*28
 const days=data.days.slice(first,first+28)
 $('turn').textContent=days[0][2]
 $('jump').value=current
 $('week').hidden=current===14
 $('grid').classList.toggle('hinge',current===14)
 $('edition').textContent=days[0][5]+'  /  '+(gm?'GM calendar':'Campaign calendar')
 $('prev').disabled=current===1
 $('next').disabled=current===14
 $('today').textContent='Today · '+date(data.today)
 $('week').innerHTML=days.slice(0,7).map(d=>'<b title="'+d[4]+'">'+d[4].slice(0,3)+'<span>'+d[4].slice(3)+'</span></b>').join('')
 $('grid').innerHTML=days.map((d,i)=>{
  const n=first+i+1,arr=events(n),today=n===data.today
  return '<button class="day" data-go="'+n+'" aria-label="'+esc(d[1]+(today?', today':'')+', '+d[7]+', '+arr.length+' events')+'" aria-pressed="'+(selected===n)+'" '+(today?'aria-current="date"':'')+'><span class="row"><b>'+(d[3]||'Hinge Day')+'</b>'+phase(d,17)+'</span>'+
   (arr.length?'<span class="caption" '+(gm?'draggable="true" data-move="'+esc(arr[0].id)+'"':'')+'>'+(arr[0].status==='check'?'? ':'')+esc(arr[0].title)+'</span>':'')+
   (arr.length>1?'<small>+'+(arr.length-1)+'</small>':'')+
   (today?'<strong>Today</strong>':(!arr.length&&d.length===20?'<span class="weather">'+esc(d[13])+'</span>':''))+'</button>'
 }).join('')
 const d=data.days[selected-1],arr=events(selected)
 const facts=rows=>'<dl>'+rows.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'
 $('detail').innerHTML='<div class="row"><div><div class="eyebrow">'+d[4]+' · '+date(selected)+'</div><h2>'+d[7]+'</h2></div>'+phase(d,49)+'</div>'+
 facts([['Illumination',d[8]],['Visible',d[9]],['Planetlight',d[10]+' lux'],['Tide',d[12]]])+
 '<h3>Field conditions</h3>'+
 (d.length===20?'<p>'+esc(d[13])+' · '+d[14]+'° / '+d[15]+'° C</p>'+
 facts([['Wind',d[17]],['Precipitation',d[16]+' mm'],['Visibility',d[18]],['Travel',d[19]]]):'<p>Weather is recorded as each day passes.</p>')+
 '<h3>Events</h3>'+(arr.map(e=>item(e,false)).join('')||'<p>No events for this day.</p>')+
 (gm?'<div class="actions row"><button id="add" class="primary">+ Add event</button>'+(selected!==data.today?'<button id="set">Set as today</button>':'')+'</div>':'')
 const filter='soon'
 const list=data.events.filter(e=>filter==='archive'?['cancel','done'].includes(e.status):filter==='check'?e.status==='check':filter==='soon'?e.day>=data.today&&['check','open'].includes(e.status):e.status!=='cancel').sort((a,b)=>a.day-b.day)
 $('listTitle').textContent=gm?'Event register':'Coming up'
 $('agenda').innerHTML=list.map(e=>item(e,true)).join('')||'<p>No '+(filter==='soon'?'upcoming ':'')+'events.</p>'
}
function choose(n){
 selected=n;current=turn(n);render()
}
async function request(){const r=await fetch('./days.json');if(!r.ok)throw Error('Calendar unavailable');return r.json()}
async function refresh(){
 try{data=await request();const day=Number(new URLSearchParams(location.search).get('day'));choose(Number.isInteger(day)&&day>=1&&day<=data.days.length?day:data.today);$('error').textContent=''}
 catch(e){$('error').textContent=e.message}
}
$('jump').innerHTML=[...Array(14)].map((_,i)=>'<option value="'+(i+1)+'">'+(i===13?'Hinge Day':'Turn '+(i+1))+'</option>').join('')
$('jump').onchange=()=>choose(1+(+$('jump').value-1)*28)
$('prev').onclick=()=>choose(selected===365?364:selected-28)
$('next').onclick=()=>choose(Math.min(365,selected+28))
$('today').onclick=()=>choose(data.today)
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('button')
 if(!b)return
 if(b.dataset.go){
  choose(+b.dataset.go)
  const cell=document.querySelector('[aria-pressed=true]')
  cell.focus({preventScroll:true})
  if(matchMedia('(max-width:760px)').matches||b.classList.contains('entry'))$('detail').scrollIntoView({block:'nearest'})
 }

})
refresh()
