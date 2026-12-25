import {readFile, readdir, lstat} from 'node:fs/promises';
import path from 'node:path';
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import {directories} from './wiki-collections.mjs';

const processor = unified().use(remarkParse);
const parse = text => processor.parse(text);
const textOf = node => node.type === 'text' || node.type === 'inlineCode' ? node.value : (node.children ?? []).map(textOf).join('');
export const pathKey = value => value.replaceAll('\\','/').normalize('NFC').replace(/\.md$/i,'').toLowerCase();
export function parseNote(text,yaml) {
  text=text.replace(/^\uFEFF/,'');
  const match=text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  return match ? {data:yaml.parse(match[1])??{},body:text.slice(match[0].length)} : {data:{},body:text};
}
function codeRanges(tree) {
  const ranges=[];
  function walk(node) { if(['code','inlineCode'].includes(node.type))ranges.push([node.position.start.offset,node.position.end.offset]); else node.children?.forEach(walk); }
  walk(tree); return ranges;
}
export function cleanPublicComments(body) {
  const ranges=codeRanges(parse(body));
  const inCode=offset=>ranges.some(([start,end])=>offset>=start&&offset<end);
  const masked=body.replace(/%%[\s\S]*?%%|<!--[\s\S]*?-->/g,(match,offset)=> {
    if(inCode(offset) || /^<!-- campaign:(?:related|entries|requests [^>\n]+) -->$/.test(match))return match;
    return match.replace(/[^\r\n]/g,' ');
  });
  for(const match of masked.matchAll(/%%|<!--/g)) {
    if(inCode(match.index))continue;
    if(masked.slice(match.index).match(/^<!-- campaign:(?:related|entries|requests [^>\n]+) -->/))continue;
    throw new Error('Unclosed hidden comment in selected note');
  }
  return masked;
}
export function extractPlayerKnowledge(body) {
  body=cleanPublicComments(body);
  const tree=parse(body);
  const matches=tree.children.filter(node=>node.type==='heading'&&node.depth===2&&textOf(node)==='Player Knowledge');
  if(matches.length!==1)throw new Error('Selected notes need exactly one ## Player Knowledge heading');
  const start=tree.children.indexOf(matches[0]);
  const following=tree.children.slice(start+1);
  const boundary=following.findIndex(node=>node.type==='heading'&&node.depth<=2);
  const children=boundary<0?following:following.slice(0,boundary);
  const end=boundary<0?body.length:following[boundary].position.start.offset;
  const begin=matches[0].position.end.offset;
  // Lift nested headings one level, retaining the existing website anchors.
  let result=body.slice(begin,end);
  for(const node of children.filter(node=>node.type==='heading'&&node.depth>2).reverse()) {
    const offset=node.position.start.offset-begin;
    if(result[offset]==='#')result=result.slice(0,offset)+result.slice(offset+1);
  }
  function validate(node) {
    if(node.type==='definition')throw new Error('Use inline Markdown or wiki links in public sections, not reference definitions');
    if(node.type==='html'&&!/^<!-- campaign:(?:related|entries|requests [^>\n]+) -->$/.test(node.value.trim()))throw new Error('Use Markdown in public sections; raw HTML is not exported');
    node.children?.forEach(validate);
  }
  validate(parse(result));
  return result.trim()+'\n';
}
export function headingInPublic(body,fragment) {
  if(!fragment)return true;
  if(fragment.startsWith('^'))return new RegExp(`(?:^|\\s)\\^${fragment.slice(1).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?:\\s|$)`).test(body);
  const normalize=value=>decodeURIComponent(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
  return parse(body).children.some(node=>node.type==='heading'&&normalize(textOf(node))===normalize(fragment));
}
export async function checkedPath(root,relative,{directory=false}={}) {
  const absolute=path.resolve(root,relative);
  if(absolute!==root&&!absolute.startsWith(root+path.sep))throw new Error('A publication source escapes its configured folder');
  const parts=path.relative(root,absolute).split(path.sep).filter(Boolean);
  if(parts.some(part=>part.startsWith('.')||/^(private|node_modules)$/i.test(part)))throw new Error('Private/hidden publication paths are not exported');
  let current=root;
  for(const part of ['',...parts]) {
    if(part)current=path.join(current,part);
    if((await lstat(current)).isSymbolicLink())throw new Error('Publication sources and assets cannot use symlinks');
  }
  const stat=await lstat(absolute);
  if(directory?!stat.isDirectory():!stat.isFile())throw new Error('Invalid publication source type');
  return absolute;
}
export async function sectionNotes(publication,yaml,slugify) {
  if(!publication)return {notes:[],identities:new Set(),retired:{},watchRoots:[]};
  const vault=path.resolve(publication.vault);
  if(!Array.isArray(publication.roots)||!publication.roots.length)throw new Error('Configure explicit section source folders');
  const paths=new Set(),watchRoots=[];
  async function walk(folder) {
    for(const item of await readdir(folder,{withFileTypes:true})) {
      if(item.name.startsWith('.')||/^(private|templates)$/i.test(item.name))continue;
      const absolute=path.join(folder,item.name);
      if(item.isSymbolicLink())throw new Error('Section source folders cannot contain symlinks');
      if(item.isDirectory())await walk(absolute);
      else if(item.isFile()&&item.name.endsWith('.md'))paths.add(absolute);
    }
  }
  for(const relative of publication.roots) {
    if(typeof relative!=='string'||!relative||path.isAbsolute(relative)||relative.split(/[\\/]/).includes('..'))throw new Error('Use explicit vault-relative source folders');
    const folder=await checkedPath(vault,relative,{directory:true});
    watchRoots.push(folder); await walk(folder);
  }
  const retired=publication.retired??{};
  const reverse=new Map();
  for(const [file,sitePath] of Object.entries(retired)) {
    if(reverse.has(sitePath))throw new Error('Two retired notes cannot select the same public page');
    reverse.set(sitePath,file);
  }
  const notes=[],identities=new Set();
  for(const absolute of paths) {
    const sourceText=await readFile(await checkedPath(vault,path.relative(vault,absolute)),'utf8');
    // Unselected private notes need not have valid YAML for this publisher.
    const header=sourceText.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/);
    if(!header||!/^site_(?:publish|path):/m.test(header[1]))continue;
    const {data,body}=parseNote(sourceText,yaml);
    if(data.site_publish!=null&&typeof data.site_publish!=='boolean')throw new Error('site_publish must be a checkbox');
    if(!data.site_path&&data.site_publish!==true)continue;
    const sitePath=data.site_path;
    if(typeof sitePath!=='string'||!sitePath||slugify(sitePath+'.md')!==sitePath||!/^[a-z0-9]+(?:[\/-][a-z0-9]+)*$/.test(sitePath))throw new Error('Use a stable lowercase site_path without extensions or traversal');
    if(identities.has(sitePath))throw new Error(`Duplicate section page identity: ${sitePath}`);
    identities.add(sitePath);
    if(data.site_publish!==true||data.site_draft===true||data.draft===true)continue;
    if(!directories.some(group=>group.kinds.includes(data.site_kind)))throw new Error(`Set site_kind on ${sitePath}`);
    if(data.site_kind==='knowledge' && data.category!=null && !['rumor','request','knowledge'].includes(data.category))throw new Error(`Choose rumor, request or knowledge on ${sitePath}`);
    if(data.site_location!=null && !['known','approximate'].includes(data.site_location))throw new Error(`Choose known or approximate on ${sitePath}`);
    if(typeof data.site_title!=='string'||!data.site_title.trim())throw new Error(`Set a public site_title on ${sitePath}`);
    const safe={publish:true,title:data.site_title,kind:data.site_kind};
    for(const [raw,key] of [['site_summary','summary'],['site_map','map'],['site_hexes','hexes'],['site_location','location'],['site_aliases','aliases']])if(data[raw]!=null)safe[key]=data[raw];
    if(safe.kind==='knowledge')for(const key of ['category','status','resolution','people','places'])if(data[key]!=null)safe[key]=data[key];
    // Keep new entries in the existing Quartz folders on case-sensitive hosts.
    const folder=directories.find(group=>sitePath.startsWith(group.folder.toLowerCase().replaceAll(' ','-')+'/'))?.folder;
    const file=reverse.get(sitePath)??(folder?folder+sitePath.slice(sitePath.indexOf('/')):sitePath)+'.md';
    if(slugify(file)!==sitePath)throw new Error(`Retired source changes the public URL: ${sitePath}`);
    if(data.site_source_aliases!=null&&(!Array.isArray(data.site_source_aliases)||data.site_source_aliases.some(value=>typeof value!=='string')))throw new Error('site_source_aliases must be a list of former source paths');
    let publicBody;
    try {publicBody=extractPlayerKnowledge(body);}catch(error){throw new Error(`${sitePath}: ${error.message}`);}
    if(!publicBody.trim())throw new Error(`Write the Player Knowledge section on ${sitePath} before publishing`);
    // Session dates are private. Only the relative order goes to the overview.
    const session=safe.kind==='knowledge' ? data.site_session : null;
    if(session!=null && (typeof session!=='string'||!/^\d{4}-\d\d-\d\d$/.test(session)||!Number.isFinite(Date.parse(session))||new Date(session).toISOString().slice(0,10)!==session))
      throw new Error(`Use YYYY-MM-DD for site_session on ${sitePath}`);
    let dueDay;
    if(safe.category==='request' && data.site_due!=null){
      const due=/^(1[0-3]|[1-9])\/([1-9]|1\d|2[0-8])$/.exec(String(data.site_due));
      if(!due)throw new Error(`Use Turn/day for site_due on ${sitePath}`);
      dueDay=(Number(due[1])-1)*28+Number(due[2]);
    }
    notes.push({file,data:safe,body:publicBody,slug:sitePath,canonical:true,session,dueDay,
      authoringPaths:[path.relative(vault,absolute).replaceAll('\\','/').replace(/\.md$/i,''),...data.site_source_aliases??[]],
      sourceDirectory:path.dirname(absolute),vault});
  }
  for(const sitePath of Object.values(retired))if(!identities.has(sitePath))throw new Error(`Selected canonical source is missing: ${sitePath}. No old-source fallback was used.`);
  return {notes,identities,retired,watchRoots};
}
