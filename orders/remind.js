import {remind} from './vault.js?v=6'
const active=['Подтверждён','В работе','Готов']
// The bot sends the last batch at 20:00 Moscow time on the day before.
export function late(o){
  const msk=new Date(Date.now()+108e5),next=new Date(+msk+864e5).toISOString().slice(0,10)
  return o.date<next||o.date===next&&msk.getUTCHours()>=20
}
export const missed=o=>wanted(o)&&active.includes(o.status)&&late(o)
export const wanted=o=>o.remind??Boolean(o.lead)
export function place(o){
  const m=o.note?.match(/доставка[\s·:.,-]*([^\n]*)/i)
  return {get:o.get??(m?'доставка':'самовывоз'),address:o.address??(m?m[1].slice(0,240):'')}
}
export const remindMarkup=on=>`<section class="tip" id="reminder"><label class="check"><input type="checkbox" name="remind" ${on?'checked':''}> Напомнить заказчику за сутки</label>
  <small>Накануне бот MAX попросит подтвердить заказ или написать другое время. При первом подключении отправьте заказчику ссылку после сохранения заказа. Если отправить напоминание в MAX не получится, бот пришлёт вам текст для SMS. Боту передаются имя, телефон, торт, дата и адрес.</small>
  <div id="remindState" role="status"></div></section>`
// Send only what the reminder needs. Orders never switched on are not sent at all.
export async function sync(o,p,gone){
  const status=gone||o.status==='Отменён'?'отменён':o.status==='Выдан'?'выполнен':'подтверждён'
  const on=wanted(o)&&!gone&&active.includes(o.status)&&!late(o)
  if(!on&&!o.bot)return o.bot
  const {bot}=await remind({order:{ref:o.id,person:o.client,on,status,number:o.number||(o.lead&&o.note?.match(/^Заявка №(\d+)/)?.[1])||'',
    name:p?.name||'',phone:p?.phone||'',what:o.title,weight:o.weight?String(o.weight).replace('.',',')+' кг':'',date:o.date,time:o.time||'',...place(o)}})
  return bot?{id:bot.id,link:bot.link,opened:bot.opened}:undefined
}
export const inviteText=link=>'Здравствуйте! Это Наталья, торты на заказ. Откройте заказ в MAX, чтобы накануне получить напоминание и уточнить время. Хотите первыми узнавать о записи на праздники, свободных окошках и акциях? Нажмите «Да, хочу!» под заказом. Подписка по желанию. '+link
export function inviteButtons(node,link,phone,notice){
  const text=inviteText(link),sms='https://tortystupino.ru/sms.html#to='+encodeURIComponent((phone||'').replace(/[^\d+]/g,''))+'&b='+encodeURIComponent(text)
  node.insertAdjacentHTML('beforeend','<div class="line invite"><button type="button" class="primary">Скопировать сообщение</button><a class="link" target="_blank" rel="noopener">Отправить по SMS</a></div>')
  const [copy,link2]=node.lastElementChild.children
  link2.href=sms
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(text);notice('Сообщение со ссылкой скопировано')}
    catch{prompt('Скопируйте сообщение',text)}
  }
}
export async function showState(node,o,phone,notice,setTime,reinvite){
  if(!o.bot){
    if(missed(o))node.textContent='Срок напоминания прошёл. Уточните время у заказчика сами.'
    return
  }
  node.textContent='Проверяю бота…'
  let s
  try{s=(await remind({state:o.id})).bot}catch{node.textContent='Не удалось узнать состояние напоминания.';return}
  if(!node.isConnected)return
  node.textContent=''
  if(!s)return
  const line=t=>{const p=document.createElement('p');p.textContent=t;node.append(p)}
  if(s.status==='отменён'&&o.status!=='Отменён')line('В боте этот заказ отмечен отменённым, напоминание не придёт.')
  if(s.reminded)line('Напоминание · '+s.reminded)
  if(s.reply)line('Ответ заказчика · '+s.reply)
  if(s.time&&s.time!==o.time){
    line('Время от заказчика · '+s.time)
    const b=document.createElement('button');b.type='button';b.textContent='Поставить '+s.time
    b.onclick=()=>{setTime(s.time);b.remove()};node.append(b)
  }
  if(o.syncFailed||!wanted(o)||!active.includes(o.status)||s.status==='отменён'||s.reminded)return
  if(late(o))line('Напоминание уже не придёт, до выдачи меньше суток. Уточните время у заказчика сами.')
  else if(!s.link||s.link.endsWith('_'))line('Не удалось получить ссылку на заказ.')
  else if(s.opened){
    line('Заказчик уже подключал MAX. Если он удалил бота, отправьте ссылку повторно.')
    const b=document.createElement('button')
    b.type='button';b.className='primary';b.textContent='Отправить ссылку ещё раз'
    b.onclick=()=>reinvite(s.link)
    node.append(b)
  }
  else{line('Заказчик ещё не открыл ссылку.');inviteButtons(node,s.link,phone,notice)}
}
