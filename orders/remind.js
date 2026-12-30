import {remind} from './vault.js?v=6'
const active=['Подтверждён','В работе','Готов']
// The bot sends the last batch at 20:00 Moscow time on the day before.
export function late(o){
  const msk=new Date(Date.now()+108e5),next=new Date(+msk+864e5).toISOString().slice(0,10)
  return o.date<next||o.date===next&&msk.getUTCHours()>=20
}
const past=o=>o.date<new Date(Date.now()+108e5).toISOString().slice(0,10)
export const missed=o=>wanted(o)&&active.includes(o.status)&&late(o)
export const wanted=o=>o.remind??Boolean(o.lead)
export function place(o){
  const m=o.note?.match(/доставка[\s·:.,-]*([^\n]*)/i)
  return {get:o.get??(m?'доставка':'самовывоз'),address:o.address??(m?m[1].slice(0,240):'')}
}
export const remindMarkup=on=>`<section class="tip" id="reminder"><label class="check"><input type="checkbox" name="remind" ${on?'checked':''}> Напомнить заказчику за сутки</label>
  <div id="remindState" role="status"><button type="button" class="primary" hidden></button><p></p><div></div></div>
  <small>Ссылку отправляете вы. Бот получает имя, телефон, торт, дату и адрес. Если напоминание не дойдёт в MAX, бот пришлёт вам текст для SMS.</small></section>`
// Send only what the reminder needs. Orders never switched on are not sent at all.
export async function sync(o,p,gone=false,withLink=false){
  const status=gone||o.status==='Отменён'?'отменён':o.status==='Выдан'?'выполнен':'подтверждён'
  const on=wanted(o)&&!gone&&active.includes(o.status)&&(!late(o)||withLink&&!past(o))
  if(!on&&!o.bot)return o.bot
  const {bot}=await remind({order:{ref:o.id,person:o.client,on,status,number:o.number||(o.lead&&o.note?.match(/^Заявка №(\d+)/)?.[1])||'',
    name:p?.name||'',phone:p?.phone||'',what:o.title,weight:o.weight?String(o.weight).replace('.',',')+' кг':'',date:o.date,time:o.time||'',...place(o)}})
  return bot?{id:bot.id,link:bot.link,opened:bot.opened,reminded:!!bot.reminded}:undefined
}
export const inviteText=(link,pending)=>'Здравствуйте! Это Наталья, торты на заказ. Откройте заказ в MAX, чтобы '+(pending?'накануне получить напоминание и уточнить время':'посмотреть детали и уточнить время')+'. Хотите первыми узнавать о записи на праздники, свободных окошках и акциях? Нажмите «Да, хочу!» под заказом. Подписка по желанию. '+link
export function inviteButtons(node,text,phone,notice){
  const sms='https://tortystupino.ru/sms.html#to='+encodeURIComponent((phone||'').replace(/[^\d+]/g,''))+'&b='+encodeURIComponent(text)
  node.insertAdjacentHTML('beforeend','<div class="line invite"><button type="button" class="primary">Скопировать сообщение</button><a class="link" target="_blank" rel="noopener">Отправить по SMS</a></div>')
  const [copy,link2]=node.lastElementChild.children
  link2.href=sms
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(text);notice('Сообщение со ссылкой скопировано')}
    catch{prompt('Скопируйте сообщение',text)}
  }
}
export function bindReminder(node,existing,setTime,reinvite,saveAndInvite){
  const [button,hint,details]=node.children
  const original=existing&&{...existing,...place(existing)}
  let order,bot,loading=false,error=false
  const render=()=>{
    if(!order)return
    const o=order
    node.hidden=!wanted(o)
    button.hidden=true
    button.onclick=null
    const saved=original&&wanted(original)&&['client','date','status','title','time','weight','get','address'].every(k=>
      String(o[k]??'')===String(original[k]??''))
    details.hidden=!saved
    if(node.hidden)return
    const message=text=>{hint.textContent=text}
    if(!o.date)return message('Укажите дату выдачи, чтобы получить ссылку.')
    if(!active.includes(o.status))return message(o.status==='Новый'
      ?'После согласования выберите статус «Подтверждён», чтобы получить ссылку.'
      :'Для выданных и отменённых заказов напоминания отключены.')
    if(past(o))return message('Дата выдачи прошла. Напоминание недоступно.')
    if(!o.client)return message('Выберите заказчика, чтобы получить ссылку.')
    if(saved&&loading)return message('Проверяю бота…')
    const action=(label,fn)=>{button.textContent=label;button.onclick=fn;button.hidden=false}
    if(saved&&error){
      action('Проверить ещё раз',load)
      return message('Нет связи с ботом. Проверьте подключение.')
    }
    if(saved&&['отменён','выполнен'].includes(bot?.status))return message('В боте заказ отменён или выдан. Проверьте статус перед сохранением.')
    if(!saved||existing.syncFailed||!bot?.link||bot.link.endsWith('_')){
      action('Сохранить и получить ссылку',saveAndInvite)
      return message(late(o)?'Срок напоминания прошёл. По ссылке можно открыть заказ в MAX.':'После сохранения откроется сообщение для заказчика.')
    }
    action('Отправить ссылку ещё раз',()=>reinvite(bot))
    message(bot.reminded?'Повторная отправка ссылки не создаст второе напоминание.':
      late(o)?'Срок напоминания прошёл. По ссылке можно открыть заказ в MAX.':
      bot.opened?'Заказчик уже подключал MAX. Если он удалил бота, отправьте ссылку повторно.':'Заказчик ещё не открыл ссылку.')
  }
  async function load(){
    loading=true;error=false;render()
    try{bot=(await remind({state:existing.id})).bot}catch{error=true}
    loading=false
    if(!node.isConnected)return
    const line=t=>{const p=document.createElement('p');p.textContent=t;details.append(p)}
    if(bot?.reminded)line('Напоминание · '+bot.reminded)
    if(bot?.reply)line('Ответ заказчика · '+bot.reply)
    if(bot?.time&&bot.time!==existing.time){
      line('Время от заказчика · '+bot.time)
      const b=document.createElement('button');b.type='button';b.textContent='Поставить '+bot.time
      b.onclick=()=>{setTime(bot.time);b.remove()};details.append(b)
    }
    render()
  }
  if(existing?.bot)load()
  return o=>{order=o;render()}
}
