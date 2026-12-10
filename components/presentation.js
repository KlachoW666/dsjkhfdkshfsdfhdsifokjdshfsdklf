const templates=new Map(),shared=new Map();
export function template(url){if(!templates.has(url))templates.set(url,fetch(url,{headers:{'ngrok-skip-browser-warning':'true'},signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error('Не удалось загрузить оформление');return r.text()}).catch(e=>{templates.delete(url);throw e}));return templates.get(url)}
export async function styleRoot(root,extra=[],viewport=false){
 const convert=css=>css.replaceAll(':root',':host').replace(/@container mainWrapper/g,viewport?'@media':'@container mainWrapper');
 if(!shared.has(viewport))shared.set(viewport,Promise.all(['/source-pages/common.css','/page-fixes.css'].map(async url=>{const s=new CSSStyleSheet();await s.replace(convert(await template(url)));return s})));
 const styles=await shared.get(viewport);
 const more=await Promise.all(extra.map(async url=>{const s=new CSSStyleSheet();await s.replace(convert(await template(url)));return s}));
 root.adoptedStyleSheets=[...styles,...more];
 await Promise.all([500,700,800].map(w=>document.fonts.load(w+' 16px "Figtree Variable"')));
}
