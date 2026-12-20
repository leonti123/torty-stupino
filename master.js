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
 gallery:[['n','Подпись к фото'],['f','Категории через пробел: yub, kid, berry, ins'],['img','Фото работы','image']]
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
async function enter() {
  const draft=await dbWrite();
  state=draft?.state || clone(window.SITE_DATA);
  for(const k of ['tiers','docs']) if(!state[k]) state[k]=clone(window.SITE_DATA[k]||[]);
  files=draft?.files || {};
  dirty=Boolean(draft);
  menu();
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
  nav.append(el('a','Редактор карточек ВК ↗',{href:'./editor/',target:'_blank',rel:'noopener',class:'vk-editor'}));
  const status=el('p',message || (dirty?'Есть неопубликованные изменения.':''),{role:'status'});
  const publish=button('Опубликовать изменения',()=>save(),true);
  publish.disabled=!dirty;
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
  const rows=fields[key]?state[key]:staticFields[key];
  if(fields[key]) body.append(button('Добавить',()=>edit(key,-1,filter),true));
  const result=el('div',undefined,{class:'master-body'});body.append(result);
  function draw(){
    result.replaceChildren();
    rows.forEach((row,i)=>{
      const title=fields[key]?(row.n || 'Запись'):(row.title+' · '+(row.label || state[key][row.key] || row.value).toString().trim());
      if(!title.toLowerCase().includes(input.value.toLowerCase()))return;
      const b=button(title,()=>edit(key,i,input.value));
      if(key==='gallery'){const img=el('img',undefined,{src:photoURL(row.img),alt:''});b.prepend(img)}
      result.append(b);
    });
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
    const referenced=JSON.stringify(next), pending={};
    for(const [path,b64] of Object.entries({...files,...stage}))if(referenced.includes(path))pending[path]=b64;
    await dbWrite({state:next,files:pending});state=next;files=pending;dirty=true;back();
  }
  form.onsubmit=async e=>{
    e.preventDefault();
    if(schema.some(([k,,type])=>(type==='images'&&!row[k]?.length)||(type==='image'&&!row[k]))){msg.textContent='Добавьте фото.';return}
    if(key==='links'&&!/^(https?:\/\/|tel:)/i.test(row.value)){msg.textContent='Укажите ссылку https:// или tel:.';return}
    const next=clone(state);
    if(key==='cat' && !row.id) row.id=uuid();
    if(fixed) next[key][original.key]=row.value;
    else if(index<0)next[key].push(row);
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
      const errors={auth:'Срок входа истёк. Войдите снова.',conflict:'Сайт уже изменился. Черновик сохранён. Откройте свежую версию перед следующей правкой.',too_big:'Слишком большой объём данных.',too_many_files:'Слишком много новых фото за одну публикацию.',no_gh_token:'Публикация ещё не подключена.'};
      throw Error(errors[result.err]||'Сервер отклонил публикацию. Черновик сохранён.');
    }
    state.rev=result.rev;await dbWrite(null);files={};dirty=false;
    const done=page('Изменения отправлены');done.append(el('p','Изменения появятся на сайте после обновления GitHub Pages.'),button('Закрыть',()=>location.reload()));
  }catch(err){menu(err.message)}finally{busy=false}
}
