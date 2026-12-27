/* old phones (Safari < 15.4, Chrome < 103): no structuredClone, randomUUID, AbortSignal.timeout */
const clone = v => typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v));
const uuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const timeoutSignal = ms => { try { if (typeof AbortController === 'undefined') return undefined; const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; } catch (e) { return undefined; } };
const url = 'https://script.google.com/macros/s/AKfycbxnFnHBSKklxsscrqWAahKGwBpTDTxOxzAihwzFoDfzHCqZb0r_AFOCXp5h16EAFWtH/exec';
const sections = {cat:'Каталог десертов',tiers:'Цены тортов по весу',fmt:'Начинки',rates:'Бенто, декор и доставка',docs:'Документы и сертификаты',gallery:'Галерея работ',texts:'Тексты страницы',photos:'Фотографии страницы',links:'Контактные ссылки'};
const fields = {
 cat:[['n','Название'],['tag','Подпись на фото'],['p','Цена в карточке'],['d','Описание','long'],['details','Подробности, по одной на строку','long'],['img','Фото десерта','image']],
 fmt:[['n','Название'],['d','Состав','long'],['img','Картинка разреза','image']],
 tiers:[['n','Подпись, например 2 кг'],['w','Вес в кг, например 2.5','decimal'],['p','Цена, ₽','number']],
 docs:[['n','Подпись к документу','long'],['img','Фото документа','image']],
 gallery:[['n','Подпись к фото'],['f','Категории через пробел: yub, kid, berry, ins, vert, princess'],['img','Фото работы','image']]
};
const dialog = document.createElement('dialog');
dialog.className = 'master-dialog';
dialog.setAttribute('aria-labelledby','master-title');
document.body.append(dialog);
const draftKey = 'torty-stupino-editor-v1';
const authKey = draftKey + '-session';
let state, files, dirty, token, busy = false;
function el(tag, text, attrs={}) {
  const node=document.createElement(tag);
  if(text!==undefined) node.textContent=text;
  for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  return node;
}
function button(label, fn, primary=false) {
  const b=el('button',label,{type:'button'});
  if(primary) b.className='primary';
  b.onclick=fn;
  return b;
}
function page(title,back) {
  const header=el('header');
  if(back) header.append(button('Назад',back));
  header.append(el('h2',title,{id:'master-title'}),button('Закрыть',()=>dialog.close()));
  const body=el('div',undefined,{class:'master-body'});
  dialog.replaceChildren(header,body);
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  return body;
}
async function api(payload) {
  const res=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),signal:timeoutSignal(110000)});
  if(!res.ok) throw Error('Связь с сервером прервалась.');
  return await res.json();
}
function dbWrite(value) {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(draftKey,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('editor');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      const tx=db.transaction('editor',value===undefined?'readonly':'readwrite'), store=tx.objectStore('editor');
      const action=value===undefined?store.get('draft'):value===null?store.delete('draft'):store.put(value,'draft');
      tx.oncomplete=()=>{db.close();resolve(action.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
const pendingKey=draftKey+'-published';
async function freshVersion() {
  const response=await fetch('data.js?t='+Date.now(),{cache:'no-store',signal:timeoutSignal(12000)});
  if(!response.ok) throw Error();
  const match=(await response.text()).match(/\/\*rev:(\d+)\*\//);
  if(!match) throw Error();
  return Number(match[1]);
}
function waitForSite(rev){
  const body=page('Обновление сайта');
  const msg=el('p','Изменения приняты. Проверяю, когда они станут видны посетителям…',{role:'status'});
  const check=button('Проверить ещё раз',poll);
  body.append(msg,check);
  let attempts=0;
  async function poll(){
    if(!dialog.open || !body.isConnected || check.disabled)return;
    check.disabled=true;
    try{
      if(await freshVersion()>=rev){
        localStorage.removeItem(pendingKey);
        location.reload();
        return;
      }
    }catch{}
    check.disabled=false;
    msg.textContent='Изменения приняты. Сайт ещё обновляется. После обновления страница перезагрузится сама. Можно закрыть это окно.';
    if(++attempts<18)setTimeout(poll,7000);
  }
  poll();
}
async function enter() {
  const current=await freshVersion().catch(()=>0);
  if(current>window.SITE_DATA.rev){location.reload();return}
  const pending=Number(localStorage.getItem(pendingKey));
  if(pending>window.SITE_DATA.rev){waitForSite(pending);return}
  if(pending)localStorage.removeItem(pendingKey);
  const draft=await dbWrite();
  state=draft?.state || clone(window.SITE_DATA);
  for(const k of ['tiers','docs']) if(!state[k]) state[k]=clone(window.SITE_DATA[k]||[]);
  files=draft?.files || {};
  dirty=Boolean(draft);
  if(state.rev>window.SITE_DATA.rev){waitForSite(state.rev);return}
  if(state.rev<window.SITE_DATA.rev){recover();return}
  menu();
}
async function storeDraft(next,source=files){
  const referenced=JSON.stringify(next), pending={};
  for(const [path,b64] of Object.entries(source))if(referenced.includes(path))pending[path]=b64;
  await dbWrite({state:next,files:pending});state=next;files=pending;dirty=true;
}
function recover(){
  const body=page('На сайте уже есть новые изменения');
  body.append(el('p','На этом устройстве остался старый черновик. Выберите товары и фото, которые хотите перенести в свежую версию. Остальные изменения старого черновика не перенесутся.'));
  const picks=[];
  const norm=s=>String(s||'').toLowerCase().replace(/[^а-яёa-z0-9]/g,'');
  for(const key of ['cat','gallery']){
    for(const row of state[key]){
      if(!files[row.img])continue;
      const i=window.SITE_DATA[key].findIndex(x=>(row.id && row.id===x.id)||norm(x.n)===norm(row.n));
      const label=el('label',undefined,{class:'recover-row'});
      const box=el('input',undefined,{type:'checkbox'});
      label.append(box,el('img',undefined,{src:photoURL(row.img),alt:''}),el('span',sections[key]+' · '+row.n+(i>=0?' (заменить на сайте)':'')));
      body.append(label);picks.push({box,key,row,i});
    }
  }
  if(picks.length)body.append(button('Перенести выбранное в черновик',async()=>{
    const chosen=picks.filter(x=>x.box.checked);
    if(!chosen.length || !confirm('Создать свежий черновик с выбранными позициями? Остальные правки старого черновика будут удалены.'))return;
    const next=clone(window.SITE_DATA);
    for(const {key,row,i} of chosen){
      if(i<0)next[key].push(row);
      else next[key][i]={...row,...(key==='cat'?{id:next[key][i].id}:{})};
    }
    await storeDraft(next);menu('Проверьте перенесённые позиции и опубликуйте изменения.');
  },true));
  body.append(button('Посмотреть старый черновик',()=>menu('Старый черновик. Для публикации вернитесь к переносу изменений.')));
  body.append(button('Открыть сайт без старого черновика',async()=>{
    if(!confirm('Удалить неопубликованный черновик с этого устройства?'))return;
    await dbWrite(null);await enter();
  }));
}
async function login() {
  const body=page('Вход для мастера');
  const form=el('form'), label=el('label','Пароль мастера');
  const input=el('input',undefined,{type:'password',required:'',autocomplete:'current-password'});
  const submit=el('button','Войти',{class:'primary'}), msg=el('p','',{role:'status'});
  label.append(input); form.append(label,submit,msg); body.append(form);
  form.onsubmit=async e=>{
    e.preventDefault();submit.disabled=true;
    try {
      const result=await api({a:'login',pw:input.value});
      if(!result.ok) throw Error(result.err==='locked'?'Повторите через 15 минут.':'Проверьте пароль.');
      token=result.token;sessionStorage.setItem(authKey,token);input.value='';await enter();
    } catch(err){msg.textContent=err.message} finally{submit.disabled=false}
  };
}
async function openEditor(){
  token=sessionStorage.getItem(authKey);
  if(token) {
    try { if((await api({a:'check',token})).ok) {await enter();return} } catch{}
  }
  login();
}
document.getElementById('master-open').onclick=openEditor;
function menu(message=''){
  const body=page('Режим мастера');
  const nav=el('div',undefined,{class:'choices'});
  for(const [key,label] of Object.entries(sections)) nav.append(button(label,()=>list(key)));
  nav.prepend(el('a','Мои заказы и расчёты ↗',{href:'https://nb-book.leontiweb.ru/orders/',target:'_blank',rel:'noopener',class:'vk-editor'}));
  nav.append(el('a','Открытки с тортами ↗',{href:'./urok/',target:'_blank',rel:'noopener',class:'vk-editor'}));
  nav.append(el('a','Редактор карточек ВК ↗',{href:'./editor/',target:'_blank',rel:'noopener',class:'vk-editor'}));
  const status=el('p',message || (dirty?'Есть неопубликованные изменения.':''),{role:'status'});
  const publish=button('Опубликовать изменения',()=>save(),true);
  publish.disabled=!dirty || state.rev!==window.SITE_DATA.rev;
  if(state.rev<window.SITE_DATA.rev)body.append(button('Вернуться к переносу изменений',recover,true));
  body.append(nav,status,publish);
  if(dirty) body.append(button('Сбросить черновик',async()=>{
    if(!confirm('Сбросить все неопубликованные изменения?')) return;
    await dbWrite(null); await enter();
  }));
  body.append(button('Выйти',()=>{sessionStorage.removeItem(authKey);token=null;dialog.close()}));
}
function list(key, filter='') {
  const body=page(sections[key],()=>menu());
  const input=el('input',undefined,{type:'search',placeholder:'Поиск', 'aria-label':'Поиск'});
  input.value=filter;body.append(input);
  let rows=fields[key]?state[key]:staticFields[key];
  if(fields[key]) body.append(button('Добавить',()=>edit(key,-1,filter),true));
  const sortable=key==='cat'||key==='gallery';
  if(sortable)body.append(el('p','Нажмите на фото или название, чтобы изменить запись. После перестановки вернитесь назад и опубликуйте изменения.'));
  const result=el('div',undefined,{class:'editor-list'});body.append(result);
  const status=el('p','',{role:'status'});body.append(status);
  function draw(){
    result.replaceChildren();
    rows.forEach((row,i)=>{
      const title=fields[key]?(row.n || 'Запись'):(row.title+' · '+(row.label || state[key][row.key] || row.value).toString().trim());
      const shown=key==='cat'?title+' · '+(row.tag||'Без подписи'):title;
      if(!shown.toLowerCase().includes(input.value.trim().toLowerCase()))return;
      const b=button(shown,()=>edit(key,i,input.value));
      if(!sortable){result.append(b);return}
      const item=el('div',undefined,{class:'editor-row'});
      b.prepend(el('img',undefined,{src:photoURL(row.img),alt:'',loading:'lazy'}));
      item.append(b);
      const moves=el('div',undefined,{class:'editor-moves'});
      for(const [label,to] of [['В начало',0],['↑ Выше',i-1],['↓ Ниже',i+1]]){
        const move=button(label,async()=>{
          if(busy)return;
          busy=true;
          try{
            const next=clone(state),items=next[key];
            items.splice(to,0,items.splice(i,1)[0]);
            await storeDraft(next);rows=state[key];draw();
            const target=result.children[input.value.trim()?0:to];
            target?.scrollIntoView({block:'nearest'});
            status.textContent=title+' — позиция '+(to+1)+'. Сохранено в черновик.';
          }catch{status.textContent='Не удалось сохранить порядок на устройстве.'}
          finally{busy=false}
        });
        move.disabled=to<0||to===i||to>=rows.length;
        moves.append(move);
      }
      item.append(moves);result.append(item);
    });
    if(!result.children.length)result.append(el('p','Ничего не найдено. Очистите поиск, чтобы увидеть все записи.'));
  }
  input.oninput=draw;draw();
}
function photoURL(path){return files[path]?'data:image/jpeg;base64,'+files[path]:path}
async function resize(file){
  const bitmap=await createImageBitmap(file);
  const ratio=Math.min(1,1400/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  return canvas.toDataURL('image/jpeg',.84).split(',')[1];
}
function images(label, value, many, stage, changed) {
  let paths=[].concat(value||[]).filter(Boolean);
  const box=el('fieldset');box.append(el('legend',label));
  const preview=el('div'),input=el('input',undefined,{type:'file',accept:'image/*','aria-label':label});
  if(many)input.multiple=true;
  const msg=el('p','',{role:'status'});box.append(preview,input,msg);
  function paint(){
    preview.replaceChildren();
    paths.forEach((path,index)=>{
      const img=el('img',undefined,{src:stage[path]?'data:image/jpeg;base64,'+stage[path]:photoURL(path),alt:label});
      preview.append(img);
      if(many) preview.append(button('Убрать фото '+(index+1),()=>{paths.splice(index,1);paint();changed(paths)}));
    });
  }
  input.onchange=async()=>{
    const saveButton=box.closest('form').querySelector('[type=submit]');
    box.disabled=true;saveButton.disabled=true;
    try{
      const added=[];
      for(const file of input.files){
        const path='img/u/c/'+uuid().split('-').join('')+'.jpg';
        stage[path]=await resize(file);added.push(path);
      }
      paths=many?paths.concat(added):added;changed(many?paths:paths[0]);paint();msg.textContent='';
    }catch{msg.textContent='Не удалось прочитать фото. Выберите JPG, PNG или WebP.'}
    finally{box.disabled=false;saveButton.disabled=false;input.value=''}
  };
  paint();return box;
}
function edit(key,index,filter){
  const back=()=>list(key,filter);
  const body=page(index<0?'Добавить · '+sections[key]:sections[key],back), form=el('form');
  const fixed=!fields[key], original=fixed?staticFields[key][index]:state[key][index];
  const row=fixed?{value:state[key][original.key]??original.value}:clone(original||{});
  const schema=fields[key]||[['value',original.label||original.title,key==='photos'?'image':key==='texts'?'long':key==='rates'?'number':'url']];
  const stage={};
  for(const [name,label,type] of schema){
    if(type==='images'||type==='image'){
      form.append(images(label,row[name],type==='images',stage,v=>row[name]=v));continue;
    }
    const l=el('label',label);let input;
    if(type && typeof type==='object'){
      input=el('select');
      for(const [k,v] of Object.entries(type))input.append(el('option',v,{value:k}));
      input.value=String(row[name]??Object.keys(type)[0]);
    }else{
      input=el(type==='long'?'textarea':'input');
      if(type==='number'||type==='decimal'){input.type='number';input.min='0';input.step=type==='decimal'?'0.1':'1';if(type==='decimal')input.inputMode='decimal'}
      input.value=row[name]??(type==='number'?0:'');
      input.required=['n','group','value','p'].includes(name);
    }
    const read=()=>{row[name]=type==='number'||type==='decimal'||name==='tier'?Number(String(input.value).replace(',','.')):input.value};
    input.oninput=read;input.onchange=read;read();l.append(input);form.append(l);
  }
  const msg=el('p','',{role:'status'});const submit=el('button','Сохранить в черновик',{type:'submit',class:'primary'});
  form.append(msg,submit);body.append(form);
  async function record(next) {
    await storeDraft(next,{...files,...stage});list(key,index<0?'':filter);
  }
  form.onsubmit=async e=>{
    e.preventDefault();
    if(schema.some(([k,,type])=>(type==='images'&&!row[k]?.length)||(type==='image'&&!row[k]))){msg.textContent='Добавьте фото.';return}
    if(key==='links'&&!/^(https?:\/\/|tel:)/i.test(row.value)){msg.textContent='Укажите ссылку https:// или tel:.';return}
    const next=clone(state);
    if(key==='cat' && !row.id) row.id=uuid();
    if(fixed) next[key][original.key]=row.value;
    else if(index<0){if(key==='gallery')next[key].unshift(row);else next[key].push(row)}
    else next[key][index]=row;
    try{await record(next)}catch{msg.textContent='Не удалось сохранить черновик на устройстве.'}
  };
  if(!fixed && index>=0 && !((key==='fmt'||key==='tiers') && state[key].length===1))form.append(button('Удалить',async()=>{
    if(!confirm('Удалить эту запись из черновика?'))return;
    const next=clone(state);next[key].splice(index,1);await record(next);
  }));
}
async function save(){
  if(busy)return;
  busy=true;
  const body=page('Публикация'), msg=el('p','Сохраняю изменения…',{role:'status'});
  body.append(msg);dialog.querySelector('header button').disabled=true;
  try{
    const result=await api({a:'save',base:state.rev,token,data:state,files:Object.entries(files).map(([path,b64])=>({path,b64}))});
    if(!result.ok){
      if(result.err==='conflict' && result.rev>window.SITE_DATA.rev){waitForSite(result.rev);return}
      const errors={auth:'Срок входа истёк. Войдите снова.',conflict:'Сайт уже изменился. Черновик сохранён. Откройте свежую версию перед следующей правкой.',too_big:'Слишком большой объём данных.',too_many_files:'Слишком много новых фото за одну публикацию.',no_gh_token:'Публикация ещё не подключена.'};
      throw Error(errors[result.err]||'Сервер отклонил публикацию. Черновик сохранён.');
    }
    state.rev=result.rev;localStorage.setItem(pendingKey,String(result.rev));await dbWrite(null);files={};dirty=false;
    waitForSite(result.rev);
  }catch(err){menu(err.message)}finally{busy=false}
}
