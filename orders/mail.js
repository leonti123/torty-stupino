import {remind} from './vault.js?v=6'

const errors={
  empty:'В этой группе пока нет подписчиков. Пригласите заказчиков или выберите другую группу.',
  expired:'Предпросмотр устарел. Проверьте рассылку заново.',
  duplicate:'Отправка уже идёт или такой текст отправляли за последние 5 минут. Проверьте историю.'
}
async function request(action,data={}){
  const {bot}=await remind({mail:{action,...data}})
  if(bot.error)throw Error(errors[bot.error])
  return bot
}
function copyButton(button,link,notice){
  const text='Я Наталья, пеку торты в Ступино. Хотите первыми узнавать об открытии записи на праздничные даты, свободных окошках и специальных предложениях? Откройте бота в MAX и нажмите «Да, хочу!». Отписаться можно в любой момент. '+link
  button.onclick=async()=>{
    try{await navigator.clipboard.writeText(text);notice('Приглашение скопировано')}
    catch{prompt('Скопируйте приглашение',text)}
  }
}
export function contactMail(node,person,notice){
  node.innerHTML='<b>Рассылка в MAX</b><small>Проверяю подписку…</small>'
  const show=async()=>{
    try{
      const data=await request('invite',{person})
      if(!node.isConnected)return
      node.querySelector('small').textContent=data.sub?'Подписка на акции и новости активна.':data.linked?
        'Подписки нет. Заказчик может включить её в меню бота или по личной ссылке.':
        'Отправьте личное приглашение только этому заказчику. Он сам подтвердит подписку в боте.'
      if(!data.sub){
        node.insertAdjacentHTML('beforeend','<button type="button" class="mailButton">Скопировать приглашение</button>')
        copyButton(node.querySelector('button'),data.link,notice)
      }
    }catch{
      node.querySelector('small').innerHTML='Бот временно недоступен. <button type="button">Повторить</button>'
      node.querySelector('button').onclick=()=>{node.querySelector('small').textContent='Проверяю…';show()}
    }
  }
  show()
}
const group=scope=>scope==='book'?'Заказчики из блокнота':'Все подписчики бота'
function progress(job){
  const label=job.state==='sending'?'Отправляю… ': 'Отправлено '
  let text=label+job.sent+' из '+job.total
  if(job.skipped)text+=' · Пропущено '+job.skipped
  if(job.failed)text+=' · Ошибок '+job.failed
  if(job.unknown)text+=' · Без подтверждения '+job.unknown
  if(job.archive==='error')text+=' · В архив бота записать не удалось'
  return text
}
export function openMail(dialog,contacts,notice){
  const people=contacts.map(x=>x.id)
  dialog.innerHTML=`<form class="mailForm">
    <div class="heading"><h2>Рассылка в MAX</h2><button type="button" class="link" id="mailClose">Закрыть</button></div>
    <div id="mailEdit">
      <label>Кому отправить<select id="audience"><option value="book">Заказчики из блокнота</option><option value="all">Все подписчики бота</option></select></label>
      <small id="audienceHint"></small>
      <label>Сообщение<textarea id="mailText" rows="5" maxlength="3000" placeholder="Например, на субботу освободилось место для одного торта."></textarea></label>
      <div class="mailMeta"><small>Бот добавит кнопку «Отписаться».</small><small id="mailCount"></small></div>
      <div class="actions"><button type="button" id="reviewMail" class="primary" disabled>Предпросмотр</button></div>
      <details id="joinInfo"><summary>Как пригласить заказчиков</summary>
        <p>Откройте карточку сохранённого заказчика и скопируйте личное приглашение. После подтверждения в боте заказчик попадёт в обе группы.</p>
        <p>Для публикации в канале используйте общее приглашение. Оно добавляет людей только в общий список бота.</p>
        <button type="button" id="genericInvite" disabled>Скопировать общее приглашение</button>
      </details>
      <details id="mailHistory"><summary>Последние рассылки из блокнота</summary><div></div></details>
    </div>
    <section id="mailView" hidden>
      <b id="mailTarget"></b><div class="mailBubble"><div></div><small>Отписаться　 ·　 Меню</small></div>
      <div class="actions"><button type="button" id="mailBack">Изменить</button><button type="button" id="mailSend" class="primary">Отправить</button></div>
    </section>
    <section hidden id="mailResult"><h3 role="status"></h3><p></p><button type="button" id="mailRefresh">Обновить</button></section>
    <p role="alert"></p>
  </form>`
  const form=dialog.firstElementChild, $=s=>form.querySelector(s)
  const edit=$('#mailEdit'),view=$('#mailView'),result=$('#mailResult'),alert=$('[role=alert]')
  const scope=$('#audience'),input=$('#mailText'),review=$('#reviewMail'),send=$('#mailSend')
  let draft,stats,timer
  const here=()=>dialog.open&&form.isConnected
  const close=()=>{if(!result.hidden||!input.value.trim()||confirm('Закрыть без сохранения текста?'))dialog.close()}
  dialog.oninput=null
  dialog.oncancel=e=>{e.preventDefault();close()}
  $('#mailClose').onclick=close
  form.onsubmit=e=>e.preventDefault()
  dialog.showModal();dialog.scrollTop=0
  function ready(){
    $('#mailCount').textContent=input.value.length+' / 3000'
    review.disabled=!input.value.trim()||!stats||!stats[scope.value]
  }
  function hint(){
    const book=scope.value==='book'
    $('#audienceHint').textContent=book?'Только подписчики, связанные с карточкой через личное приглашение или напоминание. Одного номера телефона недостаточно.':'Все, кто подписался на акции в боте, включая людей без карточки в блокноте.'
    if(stats&&!stats[scope.value]){
      $('#audienceHint').textContent=book&&stats.all?
        'В блокноте пока нет связанных подписчиков. В боте подписаны '+stats.all+'. Чтобы написать им, выберите «Все подписчики бота».':
        'Пока нет подписчиков. Скопируйте приглашение ниже или в карточке заказчика.'
      $('#joinInfo').open=true
    }
    ready()
  }
  input.oninput=ready
  scope.onchange=hint
  hint()
  async function load(){
    alert.textContent=''
    try{
      stats=await request('status',{people})
      for(const o of scope.options)o.textContent=group(o.value)+' · '+stats[o.value]
      hint()
      const button=$('#genericInvite')
      copyButton(button,stats.link,notice);button.disabled=false
      const list=$('#mailHistory div')
      list.textContent=stats.jobs.length?'':'Здесь появятся результаты отправки.'
      for(const job of stats.jobs){
        const row=document.createElement('p')
        row.textContent=job.at+' МСК · '+group(job.scope)+'\n'+job.text+'\n'+progress(job)
        list.append(row)
      }
      if(stats.jobs.some(j=>j.state==='sending'))$('#mailHistory').open=true
    }catch{
      alert.innerHTML='Не удалось проверить подписки. <button type="button">Повторить</button>'
      alert.querySelector('button').onclick=load
    }
  }
  load()
  review.onclick=async()=>{
    alert.textContent='';edit.inert=true;review.textContent='Проверяю подписки…'
    try{
      send.disabled=false;draft=await request('preview',{people,scope:scope.value,text:input.value})
      if(!here())return
      $('#mailTarget').textContent=group(draft.scope)+' · Получателей '+draft.total
      $('.mailBubble div').textContent=draft.text
      edit.hidden=true;view.hidden=false;dialog.scrollTop=0
      $('#mailBack').focus()
    }catch(e){alert.textContent=Object.values(errors).includes(e.message)?e.message:'Не удалось проверить подписки. Попробуйте ещё раз.';alert.scrollIntoView({block:'nearest'})}
    finally{edit.inert=false;review.textContent='Предпросмотр'}
  }
  $('#mailBack').onclick=()=>{view.hidden=true;edit.hidden=false;draft=null;alert.textContent='';input.focus()}
  function display(job){
    if(!here()||result.hidden)return
    clearTimeout(timer)
    view.hidden=true;result.hidden=false;dialog.scrollTop=0
    $('#mailResult h3').textContent=progress(job)
    $('#mailResult p').textContent=group(job.scope)+' · '+job.at+' МСК'+(job.state==='sending'?'. Можно закрыть окно. Результат появится в истории.':'')
    $('#mailRefresh').hidden=job.state==='done'
    if(job.state==='sending')timer=setTimeout(check,2200)
  }
  async function check(){
    if(!here()||result.hidden)return
    clearTimeout(timer)
    $('#mailRefresh').disabled=true
    try{
      const job=await request('result',{job:draft.job})
      alert.textContent=''
      if(job.state==='draft'){
        result.hidden=true;view.hidden=false;send.disabled=false
        alert.textContent='Отправка не началась. Проверьте сообщение.'
      }else display(job)
    }catch{alert.textContent='Нет подтверждения. Обновите статус или проверьте историю перед повтором.'}
    finally{$('#mailRefresh').disabled=false}
  }
  $('#mailRefresh').onclick=check
  send.onclick=async()=>{
    send.disabled=true;view.hidden=true;result.hidden=false;alert.textContent=''
    $('#mailRefresh').hidden=true
    $('#mailResult h3').textContent='Проверяю отправку…'
    try{display(await request('confirm',{job:draft.job}))}
    catch(e){
      if(Object.values(errors).includes(e.message)){
        result.hidden=true;view.hidden=false;alert.textContent=e.message
      }else{
        $('#mailRefresh').hidden=false
        await check()
      }
    }
  }
}
