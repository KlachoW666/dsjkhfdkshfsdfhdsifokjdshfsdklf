import fs from 'node:fs/promises';
import path from 'node:path';
import {cache} from 'react';
export const manifest=cache(async()=>JSON.parse(await fs.readFile(path.resolve('public/source-pages/manifest.json'),'utf8')));
export const readPage=cache(async(route)=>{
  const index=await manifest(),item=index.pages[route];
  if(!item)return null;
  return {...item,html:await fs.readFile(path.resolve('public/source-pages',item.file),'utf8')};
});
