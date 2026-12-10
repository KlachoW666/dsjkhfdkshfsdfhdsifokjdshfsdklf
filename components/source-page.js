'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {LanguagePicker,originalText,watchTranslations} from './locale';
import {styleRoot} from './presentation';
import {escapeHtml,money,useSite} from './site-context';
import {animateWins,bindFeedback,hydrateAccount,hydrateReferrals,hydrateStatistics} from './page-behavior';
import SlotCatalog from './slot-catalog';
function textNodes(root,replace){const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;while(node=walker.nextNode()){if(node.parentElement?.closest('style,script,svg'))continue;node.textContent=replace(node.textContent)}}
function label(button,text){const target=button.querySelector('.button__text')||button;target.textContent=text}
function hydrateBonuses(root,data,user){
 const bind=(card,code)=>{const rule=data.find(b=>b.code===code),button=card.querySelector('.regular-bonus__button,button:last-child');if(!button)return;if(!user){button.disabled=false;button.dataset.action='login';return}if(!rule){button.disabled=true;return}button.disabled=!rule.eligible;button.title=rule.reason||'';button.dataset.claim=rule.id;if(code==='wheel')button.dataset.action='wheel';label(button,rule.eligible?(code==='wheel'?'Вращать колесо':'Получить'):rule.reason);const info=card.querySelector('.regular-bonus__info');if(info&&rule.pendingCount)info.textContent=money(rule.available)+(rule.availableSpins?' + '+rule.availableSpins+' FS':'');if(rule.kind==='cashback')textNodes(card,s=>s.replace(/\d+(?:[.,]\d+)?\s*%/g,(rule.rate/100)+'%'))};
 root.querySelectorAll('.regular-bonus').forEach((card,i)=>bind(card,['wheel','cashback','rakeback','weekly','sport','monthly'][i]));
 root.querySelectorAll('.vip-bonus').forEach((card,i)=>bind(card,['vip-bounty','vip-welcome','vip-personal','birthday-vip'][i]));
 root.querySelectorAll('.bonus__card').forEach((card,index)=>{const rule=data.find(b=>b.code===['welcome','second-deposit','third-deposit'][index%3]);if(!rule)return;const value=card.querySelector('.bonus__card-value');if(value)value.textContent=(rule.rate/100)+'%';const spins=card.querySelector('.bonus__free-spins');if(spins)spins.textContent='+ '+rule.spins+' Фри спины';textNodes(card,s=>s.replace('NaN%',rule.rate/100+'%').replace('bonusWPCard.header.title.0','Первый депозит'));const button=card.querySelector('button');if(button){button.dataset.deposit='welcome';if(user&&rule.pendingCount){button.dataset.claim=rule.id;label(button,'Получить '+money(rule.available));button.disabled=!rule.eligible}else if(user){button.disabled=!rule.enabled||!!rule.last;label(button,rule.last?'Бонус получен':'Депозит')}}});
 root.querySelectorAll('.special-bonuses__body .card').forEach((card,index)=>{const rule=data.find(b=>b.code===['sport-risk-10','sport-risk-50'][index]);if(!rule)return;const b=card.querySelector('button:last-child');if(!b)return;b.dataset.deposit=rule.code;b.disabled=!rule.enabled||!!rule.last;if(rule.pendingCount){b.dataset.claim=rule.id;b.disabled=!rule.eligible;label(b,'Получить '+money(rule.available))}else if(rule.last)label(b,'Бонус получен');const values=card.querySelectorAll('.detail__value');if(values[0])values[0].textContent=money(rule.amount);if(values[1])values[1].textContent=money(rule.min_deposit)});
 const rank=root.querySelectorAll('.rank-progress .user-lvl');if(user){if(rank[0])rank[0].textContent=user.rank;if(rank[1])rank[1].textContent=Math.min(15,user.rank+1)}
 const total=root.querySelector('.user-info__content .balance');if(total)total.textContent=(data.reduce((sum,b)=>sum+(b.available||0),0)/100).toLocaleString('ru-RU',{minimumFractionDigits:2});
}
async function prepare(root,route,site){
 const promotion=await site.api('promotions'),data=promotion.bonuses;
 root.querySelectorAll('.sport_success').forEach(e=>e.remove());
 root.querySelectorAll('a[href]').forEach(a=>{const value=a.getAttribute('href');if(value.startsWith('#/'))a.setAttribute('href',value.slice(1));else if(value.startsWith('/ru'))a.setAttribute('href',value.replace(/^\/ru/,'')||'/');else if(value.startsWith('?'))a.setAttribute('href',route+value)});
 root.querySelectorAll('.embla__viewport').forEach(v=>{v.style.overflowX='auto';v.style.scrollbarWidth='none';const c=v.querySelector('.embla__container');if(c)c.style.transform='none'});
 root.querySelectorAll('.faq-element__wrapper').forEach(w=>{w.tabIndex=0;w.setAttribute('role','button');w.setAttribute('aria-expanded','false');const toggle=()=>{const d=w.parentElement.querySelector('.faq-element__description');if(!d)return;const open=d.style.display==='none';d.style.display=open?'block':'none';w.setAttribute('aria-expanded',String(open))};w.addEventListener('click',e=>{e.stopPropagation();toggle()});w.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();toggle()}})});
 if(route==='/'){
  const hero=root.querySelector('.home__image img');if(hero)hero.src='/assets/035278825635cf92.avif';
  if(!site.user){const title=root.querySelector('.home__text .title-text');if(title)title.innerHTML='<p><span style="color:#ff1748">Приветственный бонус</span><br>до 590 %</p>';const sub=root.querySelector('.home__subtext');if(sub)sub.textContent='+ 225 бесплатных вращений';const wrap=root.querySelector('.home__wrap');if(wrap)wrap.innerHTML='<button data-v-5c152216 class="home__btn button button--xl button--red" data-action="register">Зарегистрируйтесь и играйте</button><span style="color:#a1a9b7">Или</span><div style="display:flex;gap:6px">'+['google','metamask','telegram','ton-network','trust-wallet'].map(name=>'<button data-v-5c152216 class="button button--l button--transparent button--only-icon" data-action="register" aria-label="'+name+'"><svg width="22" height="22" viewBox="0 0 24 24"><use href="/source-pages/symbols.svg#icon-'+name+'"></use></svg></button>').join('')+'</div>'}
 }
 hydrateBonuses(root,data,site.user);
 const totalRate=data.filter(b=>b.kind==='deposit'&&b.deposit_mode==='standard'&&b.enabled).reduce((sum,b)=>sum+b.rate/100,0);
 textNodes(root,s=>s.replace(/590\s*%/g,totalRate+'%'));
 const cashback=data.find(b=>b.code==='cashback'),combo=data.find(b=>b.code==='combo-boost');
 const sportLink=root.querySelector('a[href*="sports-cashback"]');if(sportLink)textNodes(sportLink,s=>s.replace(/25\s*%/g,(cashback?.rate||0)/100+'%'));
 const comboLink=root.querySelector('a[href*="combo-boost"]');if(comboLink)textNodes(comboLink,s=>s.replace(/50\s*%/g,(combo?.rate||0)/100+'%'));
 const campaign=promotion.campaigns.find(c=>route==='/promo/'+c.slug);
 if(campaign){
  if(campaign.rule?.rate&&['sports-cashback','combo-boost'].includes(campaign.slug))textNodes(root,s=>s.replace(/\d+(?:[.,]\d+)?\s*%/g,campaign.rule.rate/100+'%'));
  const panel=document.createElement('section');panel.className='local-campaign-panel';panel.innerHTML='<h2>'+escapeHtml(campaign.title)+'</h2><p>'+escapeHtml(campaign.description)+'</p><div class="campaign-state">'+(campaign.rule?'Действующая ставка: '+campaign.rule.rate/100+'%. '+(campaign.rule.kind==='cashback'?'База — подтверждённый чистый убыток профиля.':campaign.slug==='combo-boost'?'База — подтверждённый оборот категории combo.':'Начисление по правилам бонуса.'):'Призовой фонд: '+money(campaign.prize_pool)+' · Участников: '+campaign.participants)+'</div>';
  if(campaign.kind==='bonus')panel.innerHTML+='<button class="button button--red button--l" data-action="'+(campaign.slug==='welcome-pack-bonus'?'deposit':'bonus-menu')+'">'+(campaign.slug==='welcome-pack-bonus'?'Выбрать бонус':'Мои начисления')+'</button>';
  else if(campaign.kind==='promo')panel.innerHTML+='<button class="button button--red button--l" data-action="promo">Введите промо-код</button>';
  else if(campaign.entry)panel.innerHTML+='<p>'+escapeHtml(campaign.entry.status==='awarded'?'Награда зачислена: '+money(campaign.entry.award):'Вы участвуете. Заявка #'+campaign.entry.id)+'</p>';
  else panel.innerHTML+='<form data-campaign="'+campaign.id+'">'+(campaign.kind==='submission'?'<label>Ссылка на публикацию<input name="submission" type="url" required maxlength="2000"></label>':'')+'<button class="button button--red button--l" '+(!campaign.enabled?'disabled':'')+'>Участвовать</button></form>';
  root.querySelector('.container')?.append(panel);
 }
 if(route.includes('referral-cabinet')){const input=root.querySelector('input');if(input)input.value=location.origin+'/?r='+(site.user?.username||'LocalUser');textNodes(root,s=>s.replaceAll('LocalUser',site.user?.username||'LocalUser'))}
 if(route==='/news'){const posts=await site.api('content');if(posts.length){const section=document.createElement('section');section.className='local-news';section.innerHTML=posts.map(p=>'<a href="/info/'+encodeURIComponent(p.slug)+'"><h2>'+escapeHtml(p.title)+'</h2><p>'+escapeHtml(p.body.slice(0,160))+'</p></a>').join('');root.querySelector('#main-wrapper')?.prepend(section)}}
 await Promise.all([hydrateAccount(root,route,site),hydrateReferrals(root,route,site)]);bindFeedback(root,site);const stopTable=await hydrateStatistics(root,site),stopWins=animateWins(root);return()=>{stopTable();stopWins()};
}
export default function SourcePage({route,html}){
 const container=useRef(),site=useSite(),siteRef=useRef(site),[languageSlot,setLanguageSlot]=useState(null),[catalogTarget,setCatalogTarget]=useState(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);siteRef.current=site;
 useEffect(()=>{
  if(!site.ready)return;setError('');let disposed=false,cleanup=()=>{};
  (async()=>{
   const hasCatalog=['/','/casino','/casino/slots'].includes(route),extraStyles=route.startsWith('/account')?['/source-pages/account.css']:route==='/'?['/source-pages/home-extra.css']:route==='/casino'?['/source-pages/casino-extra.css']:route==='/bonuses'?['/source-pages/bonus-marketing.css']:[];
   if(hasCatalog)extraStyles.push('/slot-catalog.css');
   const host=document.createElement('div');host.className='original-page';host.dataset.route=route;const root=host.attachShadow({mode:'open'});await styleRoot(root,extraStyles);let content=html;
   if(route.startsWith('/info/')){const posts=await siteRef.current.api('content'),p=posts.find(p=>p.slug===decodeURIComponent(route.slice(6)));if(!p)throw Error('Страница не найдена');content='<article class="local-article"><h1>'+escapeHtml(p.title)+'</h1>'+(p.image?'<img src="/'+escapeHtml(p.image)+'" alt="">':'')+'<p>'+escapeHtml(p.body)+'</p></article>'}
   root.innerHTML=content;cleanup=await prepare(root,route,siteRef.current);if(disposed){cleanup();return}
   const getSite=()=>siteRef.current;
   root.addEventListener('click',async e=>{
    const s=getSite(),a=e.target.closest('a[href]'),b=e.target.closest('button');
    if(a){e.preventDefault();s.navigate(a.getAttribute('href'));return}if(!b||b.disabled)return;
    const t=originalText(b).trim(),name=b.querySelector('[data-name]')?.dataset.name;
    try{
     if(b.dataset.action){s.open(b.dataset.action);return}if(b.dataset.claim){await s.claim(Number(b.dataset.claim));return}if(b.dataset.deposit){s.open('deposit',{bonus:b.dataset.deposit});return}
     if(/Зарегистрир/i.test(t))return s.open('register');
     if(/промо.?код/i.test(t))return s.open('promo');
     if(/депозит|пополнить|купить крипт|купить BFG|обмен/i.test(t))return s.open('deposit');
     if(/поддержка|менеджер|станьте VIP|свяжитесь|отзыв/i.test(t))return s.open('support');
     if(/колесо|вращать|получить бонус/i.test(t))return s.open('bonus-menu');
     if(/история/i.test(t))return s.open('history');
     if(/все ранги|систем.*ранг/i.test(t))return s.open('ranks');
     if(/VIP бонусы|Регулярные бонусы/.test(t)){const vip=/VIP/.test(t);const regular=root.querySelector('.regular-bonus')?.closest('.embla'),special=root.querySelector('.regular__vip-tab-panel');if(regular)regular.style.display=vip?'none':'';if(special)special.style.display=vip?'block':'none';return}
     if(/копировать|поделитесь/i.test(t)){const input=root.querySelector('input');if(input){await navigator.clipboard.writeText(input.value);s.notify('Ссылка скопирована')}return}
     if(route==='/promo'&&/^(Все акции|Казино|Спорт)$/.test(t)){b.parentElement.querySelectorAll('button').forEach(x=>x.disabled=x===b);root.querySelectorAll('a:has(article)').forEach(card=>{const sport=/sport|combo-boost/.test(card.getAttribute('href'));card.style.display=t==='Все акции'||(t==='Спорт'?sport:!sport)?'':'none'});return}
     if(name==='chevron-left'||name==='chevron-right'){let p=b.parentElement;for(let i=0;i<5&&p;i++,p=p.parentElement){const view=p.querySelector('.embla__viewport');if(view){view.scrollBy({left:view.clientWidth*(name==='chevron-left'?-.8:.8),behavior:'smooth'});return}}if(/btn-back/.test(b.className))s.navigate(route.startsWith('/news')?'/news':'/promo');return}
     if(/FAQ|подробнее|информац/i.test(t)){const card=b.closest('.regular-bonus,.vip-bonus');if(card)return s.open('info',{title:card.querySelector('h3')?.textContent||'Условия бонуса',body:card.textContent});root.querySelector('.faq')?.scrollIntoView({behavior:'smooth'});return}
     if(/Играть|битве|турнир/.test(t))return s.navigate(route.includes('sport')?'/sports':'/casino');
    }catch(error){s.notify(error.message)}
   });
   root.addEventListener('submit',async e=>{e.preventDefault();const s=getSite(),f=e.target;if(f.dataset.campaign){if(!s.user)return s.open('login');const button=f.querySelector('button');button.disabled=true;try{await s.api('promotions/join',{id:Number(f.dataset.campaign),submission:new FormData(f).get('submission')||''});await s.refresh();s.notify('Участие сохранено в профиле')}catch(err){s.notify(err.message);button.disabled=false}}else s.open('promo')});
   root.addEventListener('input',e=>{if(e.target.matches('input[type="search"],input[placeholder*="Поиск"],input[placeholder*="Искать"]')){const q=e.target.value.toLowerCase();root.querySelectorAll('a[href*="/casino/games/"]').forEach(a=>a.style.display=(a.textContent+' '+a.querySelector('img')?.alt).toLowerCase().includes(q)?'':'none')}});
   if(disposed)return;
   const language=[...root.querySelectorAll('.dropdown.block__list')].find(e=>/Русский|English/.test(e.textContent));if(language){language.replaceChildren();language.className='footer-language-slot';setLanguageSlot(language)}else setLanguageSlot(null);
   root.querySelectorAll('svg:has(use):not([viewBox])').forEach(svg=>{const id=svg.querySelector('use').getAttribute('href')?.split('#')[1],symbol=id&&root.querySelector('symbol[id="'+id+'"]');svg.setAttribute('viewBox',symbol?.getAttribute('viewBox')||'0 0 24 24')});
   let catalogSlot=null;if(hasCatalog){const anchor=root.querySelector(route==='/casino/slots'?'.slots>.main':route==='/casino'?'.lobby__slots':'.sliders');if(anchor){catalogSlot=document.createElement('div');catalogSlot.className='provider-catalog-slot';anchor.before(catalogSlot)}}
   const unwatch=watchTranslations(root),previousCleanup=cleanup;cleanup=()=>{unwatch();previousCleanup()};container.current.replaceChildren(host);setCatalogTarget(catalogSlot?{slot:catalogSlot,host}:null);window.scrollTo({top:0,behavior:'instant'});
  })().catch(e=>{if(!disposed){setError('Не удалось загрузить страницу');siteRef.current.notify(e.message)}});
  return()=>{disposed=true;cleanup()};
 },[route,html,site.ready,site.revision,attempt]);
 return <>{(error||site.loadError)&&<div className="page-loading" role="alert"><p>{error||site.loadError}</p><button onClick={()=>site.loadError?site.refresh().catch(()=>setError('Не удалось загрузить страницу')):setAttempt(v=>v+1)}>Повторить загрузку</button></div>}<div ref={container} hidden={!!(error||site.loadError)} className="next-page-content" aria-label="Содержимое страницы"><div className="page-loading" role="status">Загрузка…</div></div>{languageSlot&&createPortal(<LanguagePicker/>,languageSlot)}{catalogTarget&&createPortal(<SlotCatalog host={catalogTarget.host} route={route}/>,catalogTarget.slot)}</>;
}
