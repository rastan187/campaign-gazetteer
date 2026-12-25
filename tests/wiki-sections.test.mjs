import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdir,mkdtemp,writeFile,readFile,readdir,rm,rename,symlink} from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {importWiki} from '../scripts/wiki-content.mjs';
import {extractPlayerKnowledge} from '../scripts/wiki-sections.mjs';
const root=path.resolve(import.meta.dirname,'..');
const settings=JSON.parse(await readFile(path.join(root,'wiki/config.json'),'utf8'));
const engine=path.join(root,'wiki-engine/upstream',`quartz-${settings.engineCommit}`);
const yaml=createRequire(path.join(engine,'package.json'))('yaml');
const {slugifyFilePath}=await import(pathToFileURL(path.join(engine,'node_modules/@quartz-community/utils/dist/index.js')).href);
const base=path.join(root,'outputs/section-tests');
async function fixture(t) {
  await mkdir(base,{recursive:true});const directory=await mkdtemp(path.join(base,'section-'));
  t.after(async()=>{assert.equal(path.dirname(directory),base);await rm(directory,{recursive:true,force:true,maxRetries:4,retryDelay:100});});
  const vault=path.join(directory,'vault'),source=path.join(vault,'Campaign Site'),destination=path.join(directory,'public/content');
  const put=async(file,text)=>{const target=path.join(vault,file);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,text);};
  await put('Campaign Site/index.md','---\npublish: true\n---\nHome.');await mkdir(path.join(vault,'NPCs'),{recursive:true});
  const publication={vault,roots:['NPCs'],retired:{'People/test.md':'people/test'}};
  const canonical=(body='Public facts.',extra={})=>'---\n'+yaml.stringify({site_publish:true,site_path:'people/test',site_title:'Test contact',site_kind:'person',site_summary:'Public overview.',secret:'PRIVATE_PROPERTY',hex:'SECRET_HEX',...extra})+'---\nPRIVATE_PREFIX\n\n## Player Knowledge\n'+body+'\n\n## GM Notes\nPRIVATE_SUFFIX ![[Secret]]\n';
  await put('Campaign Site/People/test.md','---\npublish: true\n---\nOLD COPY MUST NOT RETURN');
  await put('NPCs/Test.md',canonical());
  const run=()=>importWiki({source,destination,publication,yaml,slugify:slugifyFilePath,validHexes:new Set(['0101','0201'])});
  const read=file=>readFile(path.join(destination,file),'utf8');
  return {directory,vault,source,destination,publication,put,canonical,run,read};
}
test('the overview gets relative recency and valid request deadlines without private session dates',async t=>{
  const f=await fixture(t);
  const put=(name,extra)=>f.put('NPCs/'+name+'.md',f.canonical('Public.',{
    site_kind:'knowledge',site_title:name,site_path:'party-knowledge/'+name,category:'knowledge',...extra
  }));
  await put('older',{site_session:'2026-11-18'});
  await put('newer',{site_session:'2026-12-01'});
  await put('job',{category:'request',site_due:'5/24'});
  const {records}=await f.run();
  const record=name=>records.find(r=>r.title===name);
  assert.ok(record('newer').recency>record('older').recency);
  assert.equal(record('job').dueDay,136);
  assert.doesNotMatch(JSON.stringify(records)+await f.read('Party Knowledge/newer.md'),/2026-|site_session/);
  await put('job',{category:'request',site_due:'5/29'});
  await assert.rejects(f.run(),/site_due/);
});
test('section extraction honors Markdown structure, strips hidden comments and retains only the public heading subtree',()=>{
  const text='PRIVATE\n```md\n## Player Knowledge\nFAKE\n```\n\n## Player Knowledge\nPublic. %% HIDDEN %%\n<!-- PRIVATE_COMMENT -->\n### Services\nDogs.\n#### Details\nPublic detail.\n```md\n## GM Notes\nPublic code example.\n```\n\n## GM Notes\nSECRET';
  const selected=extractPlayerKnowledge(text);
  assert.match(selected,/Public\./);assert.match(selected,/## Services/);assert.match(selected,/### Details/);assert.match(selected,/Public code example/);
  assert.doesNotMatch(selected,/PRIVATE|HIDDEN|FAKE|SECRET/);
  for(const text of ['No public section.','## Player Knowledge\nOne\n## Player Knowledge\nTwo','## Player Knowledge\n%% unclosed'])assert.throws(()=>extractPlayerKnowledge(text));
});
test('canonical sections replace a legacy source with stable URLs, whitelisted properties and preserved request state',async t=>{
  const f=await fixture(t);await f.put('NPCs/Test.md',f.canonical('Public facts.\n\n<!-- campaign:related -->',{site_map:'region-i',site_hexes:['0101']}));
  await f.put('Campaign Site/Request.md','---\npublish: true\nkind: knowledge\ncategory: request\nstatus: resolved\nresolution: Found and returned.\nsummary: Wants help.\npeople: [NPCs/Test]\n---\nThe historical account.');
  const result=await f.run();assert.equal(result.noteCount,3);
  const text=await f.read('People/test.md');assert.match(text,/Public facts/);assert.match(text,/## Past requests/);assert.match(text,/Found and returned/);
  assert.doesNotMatch(text,/PRIVATE|SECRET|OLD COPY|site_|sourceDirectory|NPCs\/Test/);
  const record=result.records.find(record=>record.href==='/wiki/people/test');assert.deepEqual(record.hexes,['0101']);assert.equal(record.requests[0].status,'resolved');
  await f.put('NPCs/Test.md',f.canonical('An updated shared public fact.\n\n<!-- campaign:related -->',{site_map:'region-i',site_hexes:['0101']}));
  await f.run();assert.match(await f.read('People/test.md'),/An updated shared public fact/);assert.doesNotMatch(await f.read('People/test.md'),/Public facts\./);
  await rename(path.join(f.vault,'NPCs/Test.md'),path.join(f.vault,'NPCs/Renamed.md'));
  // Canonical filename changes do not change public identity; update actual authoring links.
  await f.put('Campaign Site/Request.md','---\npublish: true\nkind: knowledge\nsummary: Public\npeople: [NPCs/Renamed]\n---\nAccount.');
  const renamed=await f.run();assert.ok(renamed.records.some(record=>record.href==='/wiki/people/test'));
});
test('missing, invalid, duplicate and private-target sources fail without fallback or replacing the previous snapshot',async t=>{
  const f=await fixture(t);await f.run();const before=await f.read('People/test.md');
  await f.put('Private/secret.png','PRIVATE_IMAGE');
  for(const text of [f.canonical().replace('## Player Knowledge','## Private'),f.canonical('![[NPCs/Test#GM Notes]]'),f.canonical('[Secret](#GM%20Notes)'),f.canonical('![Private](../../../outside.png)'),f.canonical('![[../Private/secret.png]]'),f.canonical('Public',{site_path:'../escape'}),f.canonical('Public',{site_kind:'private'}),f.canonical('Public',{site_publish:'true'})]) {
    await f.put('NPCs/Test.md',text);await assert.rejects(f.run(),undefined,text);assert.equal(await f.read('People/test.md'),before);
  }
  await f.put('NPCs/Test.md',f.canonical());await f.put('NPCs/Duplicate.md',f.canonical());await assert.rejects(f.run(),/Duplicate/);
  await rm(path.join(f.vault,'NPCs/Duplicate.md'));
  await rename(path.join(f.vault,'NPCs/Test.md'),path.join(f.vault,'NotSelected.md'));await assert.rejects(f.run(),/No old-source fallback/);
});
test('public note embeds and attachments resolve while unused assets, private sections and cycles cannot export',async t=>{
  const f=await fixture(t);await f.put('NPCs/Other.md',f.canonical('### Services\nPublic services.',{site_path:'people/other',site_title:'Other'}));
  await f.put('NPCs/Test.md',f.canonical('![[NPCs/Other#Services]]\n\n![[../attachments/photo.png]]'));
  await f.put('attachments/photo.png','PUBLIC_IMAGE');await f.put('attachments/unused.png','PRIVATE_IMAGE');
  const result=await f.run();assert.equal(result.assetCount,1);assert.equal((await readdir(path.join(f.destination,'assets'))).length,1);
  assert.match(await f.read('People/test.md'),/!\[\[People\/other#Services\]\]/);
  assert.ok(result.records.some(entry=>entry.href==='/wiki/people/other'));
  assert.doesNotMatch(await f.read('People/test.md'),/attachments\/photo|PRIVATE/);
  const firstImage=(await readdir(path.join(f.destination,'assets')))[0];
  await f.put('attachments/photo.png','UPDATED_PUBLIC_IMAGE');await f.run();
  assert.notEqual((await readdir(path.join(f.destination,'assets')))[0],firstImage);
  const before=await f.read('People/test.md');
  for(const text of ['![[NPCs/Other#GM Notes]]','[Outside][ref]\n\n[ref]: file:///private','<img src="file:///private">','![[NPCs/Other]]']) {
    await f.put('NPCs/Test.md',f.canonical(text));
    if(text==='![[NPCs/Other]]')await f.put('NPCs/Other.md',f.canonical('![[NPCs/Test]]',{site_path:'people/other',site_title:'Other'}));
    await assert.rejects(f.run(),undefined,text);assert.equal(await f.read('People/test.md'),before);
  }
});
test('unpublishing a canonical note never resurrects its retired duplicate; symlink roots are rejected',async t=>{
  const f=await fixture(t);await f.run();await f.put('NPCs/Test.md',f.canonical('Public',{site_publish:false}));
  const result=await f.run();assert.equal(result.noteCount,1);assert.deepEqual(await readdir(f.destination),['index.md']);
  const link=path.join(f.vault,'Linked');await symlink(path.join(f.vault,'NPCs'),link,process.platform==='win32'?'junction':'dir');
  f.publication.roots=['Linked'];await assert.rejects(f.run(),/symlink/);
});

test('shared directories list only opted-in subjects and preserve private coordinates and drafts',async t=>{
  const f=await fixture(t);
  f.publication.navigationFiles=['index.md','Party Knowledge/index.md'];
  await f.put('Campaign Site/index.md','---\npublish: true\ncollection: reference\n---\n<!-- campaign:entries -->');
  await f.put('Campaign Site/Party Knowledge/index.md','---\npublish: true\ncollection: knowledge\n---\n<!-- campaign:entries -->');
  await f.put('Campaign Site/Legacy.md','---\npublish: true\n---\nPRIVATE_LEGACY');
  const site={site_path:'places/quarry',site_kind:'place',site_title:'Quarry',hex:'0101'};
  await f.put('NPCs/Quarry.md',f.canonical('A public quarry.',site));
  await f.put('NPCs/Hidden.md',f.canonical('PRIVATE_SITE',{...site,site_path:'places/hidden',site_title:'Hidden',site_publish:false}));
  await f.put('NPCs/Report.md',f.canonical('A report.',{site_path:'party-knowledge/report',site_kind:'knowledge',site_title:'Lights',category:'rumor',site_map:'region-i',site_location:'approximate',site_hexes:['0101','0201'],places:['[[NPCs/Quarry]]']}));
  for(const kind of ['faction','world','item']){
    await f.put('NPCs/'+kind+'.md',f.canonical('Public.',{site_path:kind+'-entry',site_kind:kind,site_title:'Example '+kind}));
  }
  const result=await f.run(), home=await f.read('index.md');
  for(const label of ['People','Places','Party Knowledge','Factions','Items','World'])assert.ok(home.includes('|'+label+']]'));
  assert.match(await f.read('Settlements/index.md'),/Quarry/);
  assert.match(await f.read('places/quarry.md'),/Related knowledge[\s\S]*Lights/);
  assert.deepEqual(result.records.find(r=>r.title==='Quarry').hexes,[]);
  assert.deepEqual(result.records.find(r=>r.title==='Lights').hexes,['0101','0201']);
  assert.doesNotMatch(JSON.stringify(result.records),/Hidden|Legacy|SECRET|PRIVATE/);
  assert.doesNotMatch(await f.read('Settlements/index.md'),/Hidden|0101|SECRET|PRIVATE/);
  await f.put('NPCs/Quarry.md',f.canonical('A public quarry.',{...site,site_location:'probably'}));
  await assert.rejects(f.run(),/known or approximate/);
});
