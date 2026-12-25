import {copyFile,readFile,readdir,writeFile} from "node:fs/promises";
import path from "node:path";
export async function finishPages(out){
  // Next's client prefetch requests a dotted alias for each nested page segment.
  for(const route of await readdir(out,{withFileTypes:true})){
    if(!route.isDirectory()||!/^[-_a-z0-9]+$/.test(route.name))continue;
    const dir=path.join(out,route.name);
    const name="__next."+route.name;
    if((await readdir(dir)).includes(name)){
      await copyFile(path.join(dir,name,"__PAGE__.txt"),path.join(dir,name+".__PAGE__.txt"));
    }
  }
  // Use the site's own favicon at every Quartz directory depth.
  const wiki=path.join(out,"wiki");
  for(const name of await readdir(wiki,{recursive:true})){
    if(!name.endsWith(".html"))continue;
    const file=path.join(wiki,name);
    const html=await readFile(file,"utf8");
    const updated=html.replace(/(<link rel="icon" href=")[^"]*static\/icon\.png"/g,'$1/campaign-gazetteer/favicon.svg"');
    if(updated!==html)await writeFile(file,updated);
  }
}
