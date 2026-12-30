import {openMail,contactMail} from './mail.js?v=14'
import {save,unlock,readImage,snapshot,restore,bundle,refresh,imported,readRecipe} from './vault.js?v=6'
import {attachStudio,studioMarkup,compress} from './studio.js?v=8'
import {attachPhotos,photosMarkup} from './photos.js?v=8'
import {wanted,missed,place,remindMarkup,sync,bindReminder,inviteButtons,inviteText} from './remind.js?v=17'
import {workbook} from './xlsx.js?v=5'
import {report} from './reports.js?v=6'
import {navigation} from './nav.js'
import {round,amt,cost,totals,groceries,parse,gaps,incomplete,pantry} from './math.js?v=6'
import {styles,palettes,predict,sketch} from './design.js'
const $=(s,root=document)=>root.querySelector(s),all=(s,root=document)=>[...root.querySelectorAll(s)]
const app=$('#app'),sheet=$('#sheet'),extra=$('#extra')
for(const dlg of [sheet,extra])dlg.addEventListener('close',()=>{if(!dlg.open){if(dlg.contains(alertNode))document.body.append(alertNode);dlg.replaceChildren()}})
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(id,label,cls='')=>`<button type="button" id="${id}" class="${cls}">${label}</button>`
const uid=()=>crypto.randomUUID()
const fmt=n=>round(n).toLocaleString('ru-RU'), rub=n=>fmt(n)+'\u00a0₽'
const pad=n=>String(n).padStart(2,'0'),iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const today=iso(new Date())
const dateLabel=s=>new Date(s+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',weekday:'short'})
let db,tab='Заказы',month=today.slice(0,7),day='',noticeTimer,writing=false
const statuses=['Новый','Подтверждён','В работе','Готов','Выдан','Отменён']
const brand='<div class="brand"><svg aria-hidden="true" width="38" height="38" viewBox="0 0 42 42" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 25h28v10H7zM11 25v-8h20v8M4 35h34M7 28q3.5 6 7 0 3.5 6 7 0 3.5 6 7 0 3.5 6 7 0M15 13l-2-7 5 4 3-7 3 7 5-4-2 7z"/></svg>Наталья Борисова</div>'
function notice(text){
  const node=$('#message');node.textContent=text
  if(node.hidePopover&&node.matches(':popover-open'))node.hidePopover()
  if(node.showPopover){if(!node.matches(':popover-open'))node.showPopover()}
  else{(extra.open?extra:sheet.open?sheet:document.body).append(node);node.hidden=false}
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>node.hidePopover?node.hidePopover():node.hidden=true,text.length<42?2300:5200)
}
const alertNode=$('#message')
alertNode.popover='manual'
if(!alertNode.showPopover)alertNode.hidden=true
function download(data,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function backup(){
  if(!snapshot())return notice('В блокноте пока нет записей')
  const data=await bundle(db)
  download(new Blob([data],{type:'application/json'}),'Торты-'+iso(new Date())+'.json')
}
function gate(){
  app.innerHTML=`<section class="gate"><div class="cover"><img src="../img/g39.jpg" alt="Розовый торт с короной"></div>
    <form id="open">${brand}<h1>Моя кондитерская</h1>
    <p>Планируйте выдачи, считайте прибыль и создавайте дизайн торта по описанию.</p>
    <label>Пароль режима мастера<input id="pass" type="password" required autocomplete="current-password"></label>
    <button class="primary">Открыть блокнот</button>
    <div role="alert"></div>
    <small>Ваши записи зашифрованы. С тем же паролем их можно открыть на телефоне и компьютере.</small></form></section>`
  $('#open').onsubmit=async e=>{
    e.preventDefault()
    const b=$('#open button')
    b.disabled=true;b.textContent='Открываю…'
    try{db=await unlock($('#pass').value)}
    catch(err){
      $('[role=alert]').textContent=err.name==='Error'?err.message:'Не удалось открыть блокнот. Проверьте соединение.'
      b.disabled=false;b.textContent='Открыть блокнот';return
    }
    $('#pass').value=''
    home()
    if(imported)notice('Новых заявок с сайта · '+imported)
  }
}
async function commit(change,after){
  if(writing)return
  writing=true
  const dialog=extra.open?extra:sheet
  dialog.inert=true
  const submit=$('.actions .primary',dialog),label=submit?.textContent
  if(submit)submit.textContent='Сохраняю…'
  try{
    const next=structuredClone(db);await change(next);numberOrders(next);await save(next);db=next
  }catch(err){
    notice(err.name==='Error'?err.message:'Не сохранено. Проверьте подключение и повторите.');return
  }finally{writing=false;dialog.inert=false;if(submit)submit.textContent=label}
  notice(after()||'Сохранено на сервере')
}
const put=(db,key,item)=>db[key]=[item,...db[key].filter(x=>x.id!==item.id)]
// Keep the first number even when a reminder is added later. Only site IDs go to sync().
const localNumber=o=>o.bookNo?'Б'+String(o.bookNo).padStart(3,'0'):''
const orderNumber=o=>localNumber(o)||o.number||o.maxNo||o.bot?.id||''
const maxNumber=o=>o.bot?.id||o.maxNo||''
const maxLabel=o=>maxNumber(o)&&String(maxNumber(o))!==String(orderNumber(o))?'MAX №'+esc(maxNumber(o)):''
function numberOrders(book){
  let last=book.lastBookNo||0
  for(const o of book.orders)last=Math.max(last,o.bookNo||0)
  for(let i=book.orders.length-1;i>=0;i--){
    const o=book.orders[i]
    // Preserve legacy site IDs before the baker edits the note, and IDs of expired reminders.
    if(o.lead&&!o.number)o.number=o.note?.match(/^Заявка №(\d+)/)?.[1]||''
    if(o.bot?.id)o.maxNo=o.bot.id
    if(!orderNumber(o))o.bookNo=++last
  }
  book.lastBookNo=last
}
const numberedTitle=o=>esc((orderNumber(o)?'№'+orderNumber(o)+' · ':'')+o.title)
const person=id=>db.people.find(p=>p.id===id)
const signup=(v,a)=>a.map(([key,label])=>`<option value="${esc(key)}" ${String(v)===String(key)?'selected':''}>${esc(label)}</option>`).join('')
const options=(v,a)=>signup(v,a.map(x=>[x,x]))
const field=(key,label,value,props='')=>`<label>${label}<input name="${key}" value="${esc(value)}" ${props}></label>`
const num=(k,l,v,props='')=>field(k,l,v,'type="number" step="0.01" max="99999999" inputmode="decimal" placeholder="0" '+(props.includes('min=')?'':'min="0" ')+props)
const memo=(k,l,v)=>`<label>${l}<textarea name="${k}" rows="2" maxlength="3000">${esc(v)}</textarea></label>`
function home(){
  numberOrders(db)
  app.innerHTML=`<header>${brand}<nav>${navigation(tab)}</nav><div class="tools">${btn('sync','Обновить','link')}${btn('lock','Выйти','link')}</div></header>
    <main></main><section class="more"><b>Ещё инструменты</b>
      ${[['urok/','Открытки с тортами'],['editor/','Карточки для ВК'],['','Мой сайт']].map(([p,l])=>`<a class="link" href="https://tortystupino.ru/${p}" target="_blank" rel="noopener">${l} ↗</a>`).join('')}</section><footer><small>Новые заявки и изменения с другого устройства появятся после обновления.</small>${btn('copy','Скачать копию','link')}<label class="link">Восстановить<input type="file" accept=".json" hidden id="load"></label></footer>`
  $('nav').onclick=e=>{const b=e.target.closest('button');if(b){tab=b.id;day='';home();scrollTo(0,0)}}
  $('#sync').onclick=async e=>{
    if(writing||sheet.open||extra.open)return
    writing=true;app.inert=true;e.target.textContent='Загрузка…'
    try{db=await refresh();home();notice(imported?'Новых заявок с сайта · '+imported:'Данные обновлены')}
    catch{notice('Не удалось обновить блокнот. Войдите заново.')}
    finally{app.inert=false;writing=false;e.target.textContent='Обновить'}
  }
  $('#lock').onclick=()=>{app.replaceChildren();location.reload()}
  $('#copy').onclick=()=>backup().catch(()=>notice('Копия не создана. Проверьте соединение.'))
  $('#load').onchange=async e=>{
    const f=e.target.files[0];if(!f)return
    if(!confirm('Заменить все записи копией? Сначала скачается текущая версия.'))return
    if(snapshot())try{await backup()}catch{notice('Не удалось создать копию. Данные не изменены.');return}
    extra.innerHTML=`<form><h2>Восстановить копию</h2>${field('pwd','Пароль от файла','','type="password" required autocomplete="off"')}<button class="primary">Открыть</button>${btn('stop','Отмена')}</form>`
    extra.showModal();$('#stop').onclick=()=>extra.close()
    $('form',extra).onsubmit=async ev=>{
      ev.preventDefault()
      try{db=await restore(ev.target.elements.pwd.value,await f.text())}
      catch{notice('Не удалось прочитать файл. Проверьте пароль.');return}
      extra.close();extra.innerHTML='';home();notice('Копия восстановлена')
    }
  }
  if(tab==='Заказы'||tab==='Покупки')agenda()
  else if(tab==='Финансы')report(db.orders,month,m=>{month=m;home()})
  else directory()
}
let weekly=matchMedia('(max-width:710px)').matches,anchor=today
const shift=(date,n)=>{
  const d=new Date(date+'T12:00')
  d.setDate(d.getDate()+n)
  return iso(d)
}
function orderRow(o,withYear=false){
  return `<button class="order" data-order="${esc(o.id)}"><span>${dateLabel(o.date)}${withYear?' '+esc(o.date.slice(0,4)):''}<small>${esc(o.time)}</small></span><span>${numberedTitle(o)}<small>${esc(person(o.client)?.name)} · <em>${esc(o.status)}</em>${o.lead?' · Сайт':''}${maxLabel(o)?' · '+maxLabel(o):''}</small>${o.syncFailed?'<small>Проверьте напоминание</small>':''}</span><span>${o.price===''?'Уточнить':rub(amt(o.price))}<small>${o.status==='Отменён'?'':o.price===''?'цену':totals(o).left?'Остаток '+rub(totals(o).left):'Оплачено'}</small></span></button>`
}
function agenda(){
  const shop=tab==='Покупки'
  const first=new Date(month+'-01T12:00'),year=first.getFullYear(),m=first.getMonth()
  if(day)anchor=day
  if(!anchor.startsWith(month))anchor=month===today.slice(0,7)?today:month+'-01'
  const monday=shift(anchor,-((new Date(anchor+'T12:00').getDay()+6)%7))
  const start=weekly?monday:month+'-01',end=weekly?shift(monday,6):iso(new Date(year,m+1,0))
  const dates=weekly?7:Number(end.slice(-2)),offset=weekly?0:(first.getDay()+6)%7
  const label=key=>new Date(key+'T12:00').toLocaleString('ru-RU',{day:'numeric',month:'short'}).replace('.','')
  const heading=weekly?label(start)+' – '+label(end)+' '+end.slice(0,4):first.toLocaleDateString('ru-RU',{month:'long',year:'numeric'}).replace(' г.','')
  const list=db.orders.filter(o=>o.date>=start&&o.date<=end).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
  const counts=new Map()
  for(const o of list)if(o.status!=='Отменён')counts.set(o.date,(counts.get(o.date)||0)+1)
  const selected=list.filter(o=>!day||o.date===day)
  const active=selected.filter(o=>o.status!=='Отменён')
  const firm=active.filter(o=>o.status!=='Новый')
  const sum=fn=>rub(firm.reduce((s,o)=>s+fn(o),0))
  const unsure=firm.filter(incomplete).length
  const groceriesList=groceries(firm.filter(o=>o.status!=='Выдан'))
  const fresh=db.orders.filter(o=>o.lead&&o.status==='Новый').sort((a,b)=>a.date.localeCompare(b.date))
  const upcoming=db.orders.filter(o=>!['Выдан','Отменён'].includes(o.status)&&o.date>=today).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0]
  const focus=fresh[0]||upcoming,cover=focus&&(focus.photo||focus.refs?.[0])
  $('main').innerHTML=`<div class="heading"><h1>${tab}</h1>${btn('add','+ Заказ','primary')}</div>
  ${!shop&&focus?`<button class="focus" data-order="${esc(focus.id)}">${cover?'<img alt="" hidden>':''}<i class="dateBadge">${Number(focus.date.slice(-2))}<small>${new Date(focus.date+'T12:00').toLocaleString('ru-RU',{month:'short'}).replace('.','')}</small></i><span><small>${fresh.length?'Новых заявок с сайта · '+fresh.length:'Ближайшая выдача'}</small><strong>${numberedTitle(focus)} · ${esc(person(focus.client)?.name)}</strong></span><b>${esc(focus.time||'')}<small>Открыть ›</small></b></button>`:''}
  <div class="layout"><aside>
    <div class="month">${btn('prev','‹')}<strong>${heading}</strong>${btn('next','›')}</div>
    <div class="cal">${'Пн Вт Ср Чт Пт Сб Вс'.split(' ').map(x=>'<small>'+x+'</small>').join('')}${'<i></i>'.repeat(offset)}
    ${Array.from({length:dates},(_,i)=>{
      const key=shift(start,i),count=counts.get(key)||0
      return `<button aria-label="${dateLabel(key)}, заказов ${count}" aria-pressed="${day===key}" class="${day===key?'active':''} ${today===key?'now':''} ${count?'marked':''}" data-date="${key}">${Number(key.slice(-2))}${count?'<span>'+'•'.repeat(Math.min(3,count))+'</span>':''}</button>`
    }).join('')}</div>
    <div class="line">${btn('today','Сегодня','link')}<div class="range">${btn('week','Неделя',weekly&&!day?'active':'')}${btn('month','Месяц',!weekly&&!day?'active':'')}</div></div>
  </aside><section>
  <h2 class="period">${day?dateLabel(day):weekly?'За неделю':'За месяц'} <span>${selected.length}</span></h2>
  ${shop?`<p>Для подтверждённых заказов до выдачи. Одинаковые продукты в одних единицах складываются.</p>
    <div class="paper">${groceriesList.map(r=>`<label class="grocery"><input type="checkbox">${esc(r.name)}<b>${fmt(r.qty)} ${esc(r.unit)}</b></label>`).join('')||'Добавьте продукты в расчёт заказа.'}</div>
    ${groceriesList.length?btn('list','Скачать список'):''}`:
    `<div class="summary">${[['План',sum(o=>amt(o.price))],['Затраты',sum(o=>totals(o).total)],['Прибыль',sum(o=>totals(o).profit)]].map(([l,v])=>`<div>${l}<b>${v}</b></div>`).join('')}</div>
    <small>План без новых и отменённых заказов. ${unsure?'Заказов с неполными расходами · '+unsure+', прибыль пока завышена.':'Расходы по записям.'}</small>
    ${db.orders.length?`<div class="filters"><input type="search" id="findOrder" aria-label="Поиск по номеру за все даты, по торту, имени или телефону за период" placeholder="№, торт, имя, телефон"><select id="state" aria-label="Фильтр по статусу"><option value="">Все статусы</option>${options('',statuses)}</select></div><small id="found" role="status"></small>`:''}
    <div id="outside" hidden></div>
    ${selected.length?selected.map(o=>orderRow(o)).join(''):`<div class="empty"><img src="../img/g02.jpg" alt=""><div><h3>Здесь пока нет заказов</h3><p>Выберите день и добавьте торт. В карточке можно рассчитать расходы и подобрать дизайн.</p>${btn('first','Создать заказ','link')}</div></div>`}`}
    ${!shop&&db.orders.length?`<div class="line excel"><span>Скачать в Excel</span>${selected.length?btn('excelPart',day?'За день':weekly?'За неделю':'За месяц'):''}${btn('excelAll','Все заказы')}</div>`:''}
    </section></div>`
  if($('#excelPart'))$('#excelPart').onclick=()=>excel(selected,day||(weekly?start:month))
  if($('#excelAll'))$('#excelAll').onclick=()=>excel(db.orders,'все',true)
  function choose(v){
    day=v;anchor=v||anchor;month=anchor.slice(0,7)
    agenda()
  }
  for(const [id,n] of [['prev',-1],['next',1]]){
    const button=$('#'+id)
    button.ariaLabel=weekly?(n<0?'Предыдущая неделя':'Следующая неделя'):(n<0?'Предыдущий месяц':'Следующий месяц')
    button.onclick=()=>{
      anchor=weekly?shift(anchor,7*n):iso(new Date(year,m+n,1))
      choose('')
    }
  }
  $('#today').onclick=()=>choose(iso(new Date()))
  $('#month').onclick=()=>{weekly=false;choose('')}
  $('#week').onclick=()=>{weekly=true;choose('')}
  all('[data-date]').forEach(b=>b.onclick=()=>choose(b.dataset.date===day?'':b.dataset.date))
  let touch
  const calendar=$('aside')
  calendar.ontouchstart=e=>{touch=e.touches.length===1?e.touches[0]:null}
  calendar.ontouchend=e=>{
    if(!touch)return
    const t=e.changedTouches[0],x=t.clientX-touch.clientX
    if(Math.abs(x)>55&&Math.abs(x)>2*Math.abs(t.clientY-touch.clientY))$(x<0?'#next':'#prev').click()
    touch=null
  }
  const face=$('.focus img')
  if(face)readImage(cover).then(blob=>{
    if(!face.isConnected)return
    const url=URL.createObjectURL(blob)
    face.onload=()=>{URL.revokeObjectURL(url);face.hidden=false}
    face.onerror=()=>URL.revokeObjectURL(url)
    face.src=url
  }).catch(()=>{})
  $('#add').onclick=()=>order()
  if($('#first'))$('#first').onclick=()=>order()
  all('[data-order]').forEach(b=>b.onclick=()=>order(db.orders.find(o=>o.id===b.dataset.order)))
  if($('#findOrder')){
    const rows=all('.order'),outside=$('#outside')
    const filter=()=>{
      let count=0
      const value=$('#findOrder').value.toLowerCase().trim()
      const number=value.replace(/^max\s*/, '').match(/^[№#]?\s*([бb]?\s*\d+)$/)?.[1].replace(/\s/g,'').replace(/^[бb]/,'Б')
      const byNumber=o=>number&&(String(orderNumber(o))===number||String(maxNumber(o))===number||
        (o.bookNo&&(localNumber(o)===number||localNumber(o).slice(1)===number)))
      const status=o=>!$('#state').value||$('#state').value===o.status
      const exact=number?db.orders.filter(byNumber):[]
      rows.forEach((el,i)=>{
        const o=selected[i],p=person(o.client)
        const match=exact.length?byNumber(o):(o.title+' '+(p?.name||'')+' '+(p?.phone||'')).toLowerCase().includes(value)
        el.hidden=!match||!status(o)
        if(!el.hidden)count++
      })
      const other=exact.filter(o=>!selected.includes(o)&&status(o))
      outside.hidden=!other.length
      outside.innerHTML=other.map(o=>orderRow(o,true)).join('')
      all('.order',outside).forEach((el,i)=>el.onclick=()=>order(other[i]))
      if($('.empty'))$('.empty').hidden=!!value
      $('#found').textContent=other.length?'Заказ за другую дату. В суммы за выбранный период не входит.':
        number&&!count?'Ничего не найдено. Поиск по номеру работает за все даты.':
        count===selected.length&&!value?'':'Найдено · '+count+'. Суммы выше за весь выбранный период.'
    }
    $('#findOrder').oninput=filter;$('#state').onchange=filter
    $('#findOrder').onkeydown=e=>{
      if(e.key==='Enter'){
        e.preventDefault();e.target.blur()
        const result=$('.order:not([hidden])')
        if(result)result.scrollIntoView({block:'center'})
      }
    }
  }
  if($('#list'))$('#list').onclick=()=>download(new Blob([groceriesList.map(r=>r.name+' — '+fmt(r.qty)+' '+r.unit).join('\n')],{type:'text/plain;charset=utf-8'}),'Покупки-'+(day||(weekly?start:month))+'.txt')
}
function clientSheet(){
  return {name:'Заказчики',columns:[['Имя',26],['Телефон или мессенджер',26],['Заказов',10,'number'],['Сумма заказов, ₽',18,'money'],['Пожелания и заметки',55]],
    rows:db.people.map(p=>{
      const own=db.orders.filter(o=>o.client===p.id&&!['Новый','Отменён'].includes(o.status))
      return [p.name,p.phone,own.length,round(own.reduce((s,o)=>s+amt(o.price),0)),p.note]
    })}
}
function excel(list,label,people){
  const sheets=[{name:'Заказы',columns:[['№ заказа',13],['Дата выдачи',13,'date'],['Время',8],['Торт или десерт',32],['Заказчик',22],['Телефон',20],['Статус',14],['Вес, кг',9,'number'],['Цена, ₽',12,'money'],['Оплачено, ₽',13,'money'],['Остаток, ₽',12,'money'],['Себестоимость, ₽',17,'money'],['Прибыль, ₽',12,'money'],['Получение',13],['Адрес',30],['Начинка, пожелания',55],['№ в MAX',14]],
    rows:[...list].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(o=>{
      const p=person(o.client),t=totals(o),{get,address}=place(o),off=o.status==='Отменён',blank=o.price===''
      return [orderNumber(o),o.date,o.time,o.title,p?.name,p?.phone,o.status,amt(o.weight)||'',blank?'':amt(o.price),amt(o.paid),blank||off?'':t.left,t.total,blank||off?'':t.profit,get,get==='доставка'?address:'',o.note,maxNumber(o)]
    })}]
  if(people)sheets.push(clientSheet())
  download(workbook(sheets),'Заказы-'+label+'.xlsx');notice('Файл Excel скачан')
}
function invite(o,bot=o.bot){
  const p=person(o.client)
  extra.innerHTML=`<form><div class="heading"><h2>Ссылка для заказчика</h2>${btn('cancel','Закрыть','link')}</div><p>Заказ №${esc(orderNumber(o))}${maxLabel(o)?' · '+maxLabel(o):''} · ${esc(p?.name)}</p><p>Отправьте это сообщение только заказчику. Попросите его перейти по ссылке и запустить бота в MAX.</p><p class="tip" id="inviteText"></p><div id="inviteBox"></div></form>`
  const text=inviteText(bot.link,!bot.reminded&&!missed(o))
  $('#inviteText').textContent=text
  inviteButtons($('#inviteBox'),text,p?.phone,notice)
  extra.oninput=null;extra.oncancel=null;extra.dataset.dirty=''
  $('form',extra).onsubmit=e=>e.preventDefault()
  $('#cancel',extra).onclick=()=>extra.close()
  extra.showModal()
}
function directory(){
  const clients=tab==='Заказчики',key=clients?'people':'recipes'
  $('main').innerHTML=`<div class="heading"><h1>${tab}</h1>${btn('new',clients?'+ Заказчик':'+ Рецепт','primary')}</div>
    <input id="search" type="search" placeholder="${clients?'Имя или телефон':'Название рецепта'}">${clients?`<div class="line excel">${btn('mail','Рассылка в MAX','mailButton')}${db.people.length?btn('excelClients','Скачать всех заказчиков в Excel'):''}</div>`:''}
    <section class="paper" id="results"></section>`
  if(clients)$('#mail').onclick=()=>openMail(sheet,db.people,notice)
  if($('#excelClients'))$('#excelClients').onclick=()=>{
    download(workbook([clientSheet()]),'Заказчики-'+today+'.xlsx');notice('Файл Excel скачан')
  }
  $('#new').onclick=()=>clients?client():recipe()
  const update=()=>{
    const match=db[key].filter(x=>(x.name+' '+(x.phone||'')).toLowerCase().includes($('#search').value.toLowerCase()))
    $('#results').innerHTML=match.map((x,i)=>`<button class="entry" data-index="${i}"><strong>${esc(x.name)}</strong><small>${clients?esc(x.phone)+' · Заказов '+db.orders.filter(o=>o.client===x.id).length:fmt(amt(x.weight))+' кг · '+rub(totals(x).total)+(gaps(x)?' · Без цены '+gaps(x):'')}</small><b>›</b></button>`).join('')||'Здесь пока нет записей'
    all('[data-index]').forEach(b=>b.onclick=()=>clients?client(match[b.dataset.index]):recipe(match[b.dataset.index]))
  }
  $('#search').oninput=update;update()
}
function modal(node,title,body,saveTitle,remove){
  node.innerHTML=`<form autocomplete="off"><div class="heading"><h2>${title}</h2>${btn('cancel','Закрыть','link')}</div>
    ${body}<div class="actions">${remove?btn('del','Удалить','danger'):''}<button class="primary">${saveTitle}</button></div></form>`
  const close=()=>{if(writing)return;if(!node.dataset.dirty||confirm('Закрыть без сохранения?'))node.close()}
  node.dataset.dirty='';node.oninput=()=>node.dataset.dirty='1'
  node.oncancel=e=>{e.preventDefault();close()}
  $('#cancel',node).onclick=close
  if(remove)$('#del',node).onclick=()=>{if(confirm('Удалить запись?'))remove()}
  node.showModal();node.scrollTop=0
  return $('form',node)
}
function removeItem(node,key,id){
  commit(next=>{next[key]=next[key].filter(x=>x.id!==id)},()=>{node.close();home()})
}
function client(existing,callback){
  const p=existing||{id:uid()}
  const history=db.orders.filter(o=>o.client===p.id)
  const form=modal(extra,existing?'Заказчик':'Новый заказчик',
    field('name','Имя',p.name,'required maxlength="100" pattern=".*\\S.*"')+field('phone','Телефон или мессенджер',p.phone,'maxlength="150"')+memo('note','Пожелания и заметки',p.note)+
    (existing?'<section class="tip" id="mailInvite"></section>'+btn('repeatOrder','+ Заказ для этого клиента')+history.map((o,i)=>`<button type="button" class="entry" data-history="${i}">${numberedTitle(o)}${maxLabel(o)?' · '+maxLabel(o):''} · ${esc(o.date)} · ${rub(o.price)}</button>`).join(''):''),'Сохранить заказчика',existing&&!history.length?()=>removeItem(extra,'people',p.id):null)
  if(existing){
    contactMail($('#mailInvite'),p.id,notice)
    $('#repeatOrder').onclick=()=>{extra.close();order(null,p.id)}
    all('[data-history]').forEach(b=>b.onclick=()=>{extra.close();order(history[b.dataset.history])})
  }
  form.onsubmit=e=>{
    e.preventDefault()
    const item={...p,...Object.fromEntries(new FormData(form))}
    if(!item.name.trim())return notice('Укажите имя заказчика')
    commit(next=>put(next,'people',item),()=>{extra.close();if(callback)callback(item.id);else home()})
  }
}
const priceTag=r=>String(r.price??'').trim()===''?'Без цены':rub(cost(r))
function rowEditor(node,rows,refresh){
  const known=pantry(db)
  node.innerHTML=rows.map((r,i)=>`<div class="ingredient">
    ${field('name','Продукт',r.name,'required maxlength="90" list="known"')}
    ${num('qty','Нужно',r.qty,'required min="0.01"')}
    <label>Ед.<select name="unit">${options(r.unit,['г','мл','шт'])}</select></label>
    ${num('pack','В пачке',r.pack,'required min="0.01"')}
    ${num('price','Пачка, ₽',r.price).replace('placeholder="0"','placeholder="Цена"')}
    <b>${priceTag(r)}</b><button type="button" class="danger" aria-label="Убрать продукт">×</button></div>`).join('')+`<datalist id="known">${known.names.map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>`
  all('.ingredient',node).forEach((el,i)=>{
    el.oninput=e=>{
      rows[i][e.target.name]=e.target.value
      if(['price','pack','unit'].includes(e.target.name))rows[i].at=Date.now()
      $('b',el).textContent=priceTag(rows[i]);refresh()
    }
    $('[name=name]',el).onchange=()=>{
      const r=rows[i],k=known.find(r.name)
      if(!k||String(r.price??'').trim()!=='')return
      for(const key of ['unit','pack','price'])$(`[name=${key}]`,el).value=r[key]=k[key]
      r.at=k.at;$('b',el).textContent=priceTag(r);refresh()
    }
    $('button',el).onclick=()=>{rows.splice(i,1);sheet.dataset.dirty='1';rowEditor(node,rows,refresh)}
  })
  refresh()
}
const newRow=()=>({qty:'',price:'',unit:'г',pack:1000})
const ingredients='<p>Укажите количество в рецепте, объём пачки в тех же единицах и цену всей пачки. Цены запоминаются и подставятся в следующий раз.</p><div id="rows"></div>'+btn('row','+ Продукт')
async function readPhoto(file){
  if(!window.Tesseract)await new Promise((ok,fail)=>{
    const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=fail;document.head.append(s)
  })
  const path=new URL('ocr/',location.href).href
  const worker=await window.Tesseract.createWorker('rus',1,{
    langPath:path,corePath:path+'tesseract-core-lstm.wasm.js',workerPath:path+'worker.min.js',
    workerBlobURL:false,gzip:false
  })
  try{
    await worker.setParameters({tessedit_pageseg_mode:'6'})
    const result=await worker.recognize(file)
    return result.data.text
  }finally{await worker.terminate()}
}
const scan=(title='Из фото или текста',extra='')=>`<details><summary>${title}</summary>
      <p>Печатный или рукописный рецепт. Фото уйдёт на распознавание в Cloudflare, снимайте только рецепт, без личных данных.</p>
      <label class="attach">Выбрать фото рецепта<input id="photo" type="file" accept="image/*" hidden></label>
      <small id="ocrStatus"></small><textarea rows="4" id="source" placeholder="Мука 200 г&#10;Сахар 1 стакан&#10;Молоко 250 мл"></textarea>
      ${extra}${btn('parse','Разобрать и добавить')}
      <p id="unread">Проверьте распознанные строки. Вес ложек и стаканов приблизительный.</p></details>`
function attachScan(add){
  $('#photo').onchange=async e=>{
    const f=e.target.files[0];if(!f)return
    const status=$('#ocrStatus'),source=$('#source')
    status.textContent='Читаю рецепт…';e.target.disabled=true
    try{
      let text
      try{
        const blob=await compress(f,[1600,1280,1024],950000)
        const data=await new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=fail;r.readAsDataURL(blob)})
        text=(await readRecipe(data)).text
      }catch{
        status.textContent='Сервис распознавания недоступен. Читаю на устройстве, только печатный текст…'
        text=await readPhoto(f)
      }
      source.value=text
      status.textContent=text.trim()?'Проверьте текст, затем нажмите «Разобрать и добавить».':'Текст не найден. Попробуйте более чёткое фото.'
    }catch{status.textContent='Не удалось прочитать. Проверьте соединение или вставьте текст.'}
    finally{e.target.disabled=false}
  }
  $('#parse').onclick=()=>{
    const {rows,unknown}=parse($('#source').value)
    add(rows.map(pantry(db).fresh));sheet.dataset.dirty='1'
    $('#source').value=unknown.join('\n')
    $('#unread').textContent='Добавлено строк · '+rows.length+'. Проверьте количества и цены. '+(unknown.length?'Нераспознанные строки остались в поле.':'Вес ложек и стаканов приблизительный.')
  }
}
function recipe(existing,copy){
  const r=structuredClone(existing||copy||{id:uid(),rows:[],weight:1})
  let base=amt(r.weight)
  const form=modal(sheet,existing?'Рецепт':copy?'Копия рецепта':'Новый рецепт',`
    ${existing?btn('duplicate','Скопировать рецепт'):''}
    ${copy?'<p>Исходный рецепт останется без изменений. Укажите новый вес и нажмите «Пересчитать» или поправьте количества вручную.</p>':''}
    <div class="grid">${field('recipe','Название',r.name,'required maxlength="100"')}${num('weight','Выход, кг',r.weight,'required min="0.01"')}</div>
    ${copy?'<div id="scaleBox" class="tip"><div class="line" style="align-items:center;margin:0"><small id="basis" role="status"></small>'+btn('rescale','Пересчитать')+'</div><div id="manual" hidden>'+btn('keepQty','Оставить мои количества','link')+'</div></div>':''}
    ${scan()}
    ${ingredients}${memo('note','Приготовление',r.note)}<h3 id="cost"></h3>`,'Сохранить рецепт',existing?()=>removeItem(sheet,'recipes',r.id):null)
  const draw=()=>rowEditor($('#rows'),r.rows,()=>$('#cost').textContent='Продукты на весь рецепт · '+rub(totals(r).total)+(gaps(r)?'. Без цены · '+gaps(r):''))
  $('#row').onclick=()=>{r.rows.push(newRow());draw();sheet.dataset.dirty='1'}
  attachScan(rows=>{r.rows.push(...rows);draw()})
  draw()
  const readFields=()=>{
    r.name=form.elements.recipe.value.trim();r.weight=form.elements.weight.value;r.note=form.elements.note.value
  }
  if(existing)$('#duplicate').onclick=()=>{
    if(!form.reportValidity())return
    readFields()
    const name=r.name.replace(/\s*\(копия\)$/i,'').slice(0,92)+' (копия)'
    recipe(null,{...r,id:uid(),name})
  }
  if(copy){
    sheet.dataset.dirty='1'
    const weight=form.elements.weight
    const portions=new WeakMap()
    const basis=()=>{
      const kg=amt(weight.value),changed=kg>0&&kg!==base
      $('#basis').textContent='Продукты на '+fmt(base)+' кг'
      $('#manual').hidden=!changed
      $('#rescale').disabled=!changed
      $('#rescale').classList.toggle('primary',changed)
      $('#rescale').textContent=changed?'Пересчитать на '+fmt(kg)+' кг':'Пересчитать'
    }
    weight.oninput=basis
    $('#keepQty').onclick=()=>{
      if(!weight.reportValidity())return
      base=amt(weight.value)
      r.rows.forEach(x=>portions.delete(x))
      basis()
    }
    basis()
    $('#rescale').onclick=()=>{
      if(!weight.reportValidity()||!form.reportValidity())return
      if(!r.rows.length)return notice('Добавьте продукты в рецепт')
      const target=amt(weight.value)
      // Keep the unrounded ratios across repeated weight changes. Respect manual edits.
      const quantities=r.rows.map(x=>{
        const prior=portions.get(x)
        const ratio=prior&&prior.qty===amt(x.qty)?prior.ratio:amt(x.qty)/base
        const qty=round(ratio*target)
        portions.set(x,{ratio,qty})
        return qty
      })
      if(quantities.some(q=>q<.01||q>99999999))return notice('Проверьте вес. Количество продукта выходит за допустимые пределы.')
      r.rows.forEach((x,i)=>x.qty=quantities[i])
      base=target;basis();draw()
      notice('Пересчитано на '+fmt(base)+' кг. Проверьте количества перед сохранением.')
    }
  }
  form.onsubmit=e=>{
    e.preventDefault()
    if(!r.rows.length)return notice('Добавьте продукты в рецепт')
    if(copy&&amt(form.elements.weight.value)!==base){
      $('#scaleBox').scrollIntoView({block:'center'})
      return notice('Вес изменился. Пересчитайте продукты или выберите «Оставить мои количества».')
    }
    readFields()
    if(!r.name)return notice('Укажите название')
    commit(next=>put(next,'recipes',r),()=>{sheet.close();home()})
  }
}
function order(existing,customer){
  const o=structuredClone(existing||{id:uid(),client:customer,date:day||(weekly&&anchor.startsWith(month)?anchor:month===today.slice(0,7)?today:month+'-01'),status:statuses[1],rows:[],weight:1,remind:true})
  const spot=place(o)
  const d=o.design??{style:1,color:'auto',tiers:1,variant:null}
  const form=modal(sheet,existing?(o.lead?'Заявка с сайта':'Заказ')+(orderNumber(o)?' №'+esc(orderNumber(o)):''):'Новый заказ',`
    ${maxLabel(o)?'<small>Номер в боте '+maxLabel(o)+'</small>':''}
    ${o.syncFailed?'<p class="tip" role="alert">Бот не подтвердил изменения. Проверьте дату и напоминание, затем сохраните заказ ещё раз.</p>':''}
    <div id="tabs">${['Детали','Расчёт','Дизайн'].map((l,i)=>btn('tab'+i,l)).join('')}</div>
    <section class="pane">
      ${o.lead&&o.status==='Новый'?'<p class="tip">Проверьте вес и цену. После согласования выберите статус «Подтверждён», чтобы добавить заказ в план.</p>':''}
      ${field('title','Торт или десерт',o.title,'required maxlength="120" placeholder="Например, Сникерс на юбилей"')}
      <div class="line"><label>Заказчик<select name="client" required></select></label>${btn('person','+ Заказчик')}</div>
      <div class="grid">${field('date','Дата выдачи',o.date,'type="date" required min="2000-01-01" max="2099-12-31"')}${field('time','Время',o.time,'type="time"')}</div>
      <div class="grid"><label>Статус<select name="status">${options(o.status,statuses)}</select></label>
      ${num('weight','Вес, кг',o.weight,'required min="0.01"')}</div>
      <div class="grid">${num('price','Цена заказа, ₽',o.price,'required')}${num('paid','Уже оплачено, ₽',o.paid)}</div>
      ${memo('note','Начинка, доставка, пожелания',o.note)}
      <div class="grid handover"><label>Получение<select name="get">${signup(spot.get,[['самовывоз','Самовывоз'],['доставка','Доставка']])}</select></label>${field('address','Адрес доставки',spot.address,'maxlength="240"')}</div>
      ${photosMarkup}
      ${remindMarkup(wanted(o))}
    </section>
    <section class="pane">
      <div class="line"><label>Добавить рецепт<select id="choose"><option value="">Выберите рецепт</option>${signup('',db.recipes.map(r=>[r.id,r.name]))}</select></label>
      ${num('portion','Нужно, кг',o.weight,'min="0.01"')}${btn('mix','Добавить')}</div>
      <small>Количество пересчитается на указанный вес и сохранится в заказе. При дальнейших изменениях веса проверьте продукты вручную.</small>
      ${scan('Рецепт из фото или текста',num('yield','Выход рецепта, кг. Если указать, продукты пересчитаются на вес в поле «Нужно»','','min="0.01"'))}
      ${ingredients}<h3 id="materials"></h3>
      <div class="grid">${[['decor','Декор'],['box','Упаковка'],['travel','Доставка'],['work','Работа'],['other','Прочее и налоги']].map(([k,l])=>num(k,l+', ₽',o[k])).join('')}</div>
    </section>
    <section class="pane">
      <h3 class="studioTitle">Дизайн торта</h3>
      <div class="line">${field('prompt','Какой нужен торт?',d.prompt,'maxlength="240" placeholder="Свадьба, жемчуг и кружево"')}${btn('ai','Подобрать стиль')}</div>
      <div class="grid"><label>Стиль<select name="style">${signup(d.style,styles.map(([n],i)=>[i,n]))}</select></label>
      <label>Цвет<select name="color">${signup(d.color,Object.entries(palettes))}</select></label></div>
      <div class="grid"><label>Ярусов<select name="tiers">${options(d.tiers,[1,2,3])}</select></label>${field('caption','Надпись',d.caption,'maxlength="36"')}</div>
      ${studioMarkup}
      <details class="quick" ${d.variant!=null?"open":""}><summary>Быстрые эскизы без генерации</summary><p id="choice"></p><div class="sketches">${[0,1,2].map(i=>`<button type="button" aria-label="Вариант ${i+1}"><canvas></canvas><span></span></button>`).join('')}</div>
      <canvas id="large" hidden></canvas><div class="line">${btn('png','Скачать эскиз')}${btn('clear','Убрать выбор','link')}</div>
      </details><h3>Примеры из ваших работ</h3><div id="examples"></div>
    </section>
    <div class="summary" id="totals"></div><small id="gap" role="status"></small>`,'Сохранить заказ',existing?()=>commit(async next=>{if(o.bot)await sync(o,person(o.client),true).catch(()=>{throw Error('Не удалось отключить напоминание. Повторите удаление.')});next.orders=next.orders.filter(x=>x.id!==o.id)},()=>{sheet.close();home()}):null)
  const studio=attachStudio(sheet,o,d,notice,download,suggest)
  const shots=attachPhotos(sheet,extra,o,notice,download)
  const input=k=>form.querySelector(`[name="${k}"]`)
  const state=$('#remindState')
  const updateReminder=bindReminder(state,existing,t=>{
    input('time').value=t;o.time=t;sheet.dataset.dirty='1';update()
  },bot=>invite(existing,bot),()=>saveOrder(true))
  const clients=id=>input('client').innerHTML='<option value="">Выберите заказчика</option>'+signup(id,db.people.map(p=>[p.id,p.name+' '+p.phone]))
  clients(o.client)
  $('#person').onclick=()=>client(null,id=>{clients(id);update();sheet.dataset.dirty='1'})
  function show(i){
    all('.pane').forEach((s,j)=>{s.hidden=i!==j;$('#tab'+j).classList.toggle('active',i===j)})
    sheet.scrollTop=0
    if(i===2&&d.history.length){
      $('#historyTitle').scrollIntoView({block:'start'})
      const choice=$('#proposals [aria-pressed=true]')
      if(choice)choice.scrollIntoView({block:'nearest'})
    }
  }
  all('#tabs button').forEach((b,i)=>b.onclick=()=>show(i))
  show(0)
  const keys=['title','client','date','time','status','weight','price','paid','note','get','address','decor','box','travel','work','other']
  const update=()=>{
    for(const k of keys)o[k]=input(k).value
    o.remind=input('remind').checked;input('address').closest('label').hidden=o.get!=='доставка'
    updateReminder(o)
    const t=totals(o)
    $('#materials').textContent='Продукты · '+rub(t.materials)
    $('#totals').innerHTML=[['Себестоимость',t.total],['Прибыль',t.profit],['К оплате',t.left]].map(([l,v])=>`<div>${l}<b>${rub(v)}</b></div>`).join('')
    const empty=gaps(o)
    $('#gap').textContent=empty?'Продуктов без цены · '+empty+'. Прибыль пока завышена.':t.total===0&&amt(o.price)?'Расходы ещё не внесены, поэтому прибыль равна цене. Заполните вкладку «Расчёт».':''
  }
  const draw=()=>rowEditor($('#rows'),o.rows,update)
  draw()
  $('#row').onclick=()=>{o.rows.push(newRow());draw();sheet.dataset.dirty='1'}
  attachScan(rows=>{
    const made=amt(input('yield').value),kg=amt(input('portion').value)
    o.rows.push(...rows.map(x=>made>0&&kg>0?{...x,qty:round(kg*amt(x.qty)/made)}:x));draw()
  })
  $('#mix').onclick=()=>{
    const r=db.recipes.find(x=>x.id===$('#choose').value)
    if(!r)return notice('Сначала выберите рецепт из раздела «Рецепты»')
    const kg=amt(input('portion').value)
    if(kg<=0)return notice('Укажите нужный вес')
    o.rows.push(...r.rows.map(pantry(db).fresh).map(x=>({...x,qty:round(kg*amt(x.qty)/amt(r.weight))})))
    draw();sheet.dataset.dirty='1';$('#choose').value=''
  }
  function preview(){
    studio.update()
    const style=styles[d.style]
    $('#choice').textContent=style[0]+' · '+(d.variant==null?'Нажмите на понравившийся вариант':'Выбран вариант '+(d.variant+1))
    all('.sketches button').forEach((b,i)=>{
      sketch($('canvas',b),d,i);b.classList.toggle('chosen',d.variant===i)
      $('span',b).textContent=d.variant===i?'Выбран':'Вариант '+(i+1)
      b.onclick=()=>{d.variant=i;sheet.dataset.dirty='1';preview()}
    })
    $('#large').hidden=d.variant==null
    if(d.variant!=null)sketch($('#large'),d,d.variant)
    $('#png').disabled=d.variant==null
    $('#examples').innerHTML=style[1].split(' ').map(g=>`<a href="../img/${g}.jpg" target="_blank" rel="noopener"><img src="../img/${g}.jpg" alt="Посмотреть работу"></a>`).join('')
  }
  preview()
  $('#clear').onclick=()=>{d.variant=null;preview();sheet.dataset.dirty='1'}
  $('#png').onclick=()=>$('#large').toBlob(blob=>download(blob,'Эскиз.png'))
  $('#ai').onclick=suggest
  async function suggest(){
    if(!input('prompt').value.trim())return notice('Опишите повод или декор')
    const button=$('#ai');button.disabled=true
    try{
      const prompt=input('prompt').value
      const style=await predict(prompt)
      const tone=[[/розов|пудр/i,'pink'],[/голуб(?!ик)|син[еия]/i,'blue'],[/фисташ|мятн|зел[её]н/i,'mint'],[/сирен|лаванд|фиолет/i,'purple'],[/айвори|молочн|белы/i,'cream'],[/коричнев/i,'dark']].find(([pattern])=>pattern.test(prompt))
      if(!button.isConnected)return
      if(tone){d.color=tone[1];input('color').value=d.color}
      if(/двухъярус|два яруса|2 яруса/i.test(prompt))d.tiers=2
      if(/тр[её]хъярус|три яруса|3 яруса/i.test(prompt))d.tiers=3
      if(/одноярус|один ярус|1 ярус/i.test(prompt))d.tiers=1
      input('tiers').value=d.tiers
      d.style=style;input('style').value=style;d.variant=null;preview()
      sheet.dataset.dirty='1';notice('Подобран стиль «'+styles[style][0]+'»')
    }catch{notice('Не удалось загрузить модель. Выберите стиль вручную.')}
    finally{button.disabled=false}
  }
  form.oninput=e=>{
    const k=e.target.name
    if(['style','tiers','color'].includes(k))d.manualStyle=true
    if(k==='weight')input('portion').value=e.target.value
    if(['style','color','caption','prompt','tiers'].includes(k)){
      d[k]=['style','tiers'].includes(k)?Number(e.target.value):e.target.value
      if(k!=='prompt')preview();else studio.update()
    }
    update()
  }
  form.noValidate=true
  form.onsubmit=e=>{e.preventDefault();saveOrder(false)}
  function saveOrder(withLink){
    update()
    input('weight').required=input('status').value!=='Новый'&&input('status').value!=='Отменён'
    input('price').required=input('weight').required
    input('address').required=o.remind&&o.get==='доставка'&&input('weight').required
    const bad=$(':invalid',form)
    if(bad){show(all('.pane').indexOf(bad.closest('.pane')));bad.reportValidity();return}
    if(!o.title.trim()){show(0);return notice('Укажите название заказа')}
    if(amt(o.paid)>amt(o.price)){show(0);return notice('Полученная сумма больше цены заказа')}
    o.design=d
    let failed=false
    const linked=o.bot?.link
    commit(async next=>{
      await studio.store();await shots.store();failed=false
      try{o.bot=await sync(o,person(o.client),false,withLink);delete o.syncFailed}catch{failed=true;o.syncFailed=true}
      put(next,'orders',structuredClone(o))
    },()=>{
      sheet.close();tab='Заказы';month=o.date.slice(0,7);day=o.date;home()
      if(failed)return 'Заказ сохранён, но бот не подтвердил изменения. Откройте заказ и сохраните ещё раз.'
      if(!o.bot&&missed(o)&&o.date>=iso(new Date()))return 'Заказ сохранён. До выдачи меньше суток, напоминание уже не придёт. Напишите заказчику сами.'
      if(withLink&&!o.bot?.link)return 'Заказ сохранён, но получить ссылку не удалось. Попробуйте ещё раз.'
      if(withLink||o.bot&&!linked&&!o.bot.opened)invite(o)
    })
  }
}
window.addEventListener('beforeunload',e=>{
  if(writing||[sheet,extra].some(x=>x.open&&x.dataset.dirty)){e.preventDefault();e.returnValue=''}
})
gate()
