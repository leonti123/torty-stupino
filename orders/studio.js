import {styles} from './design.js'
import {addImage,readImage,usage,generate} from './vault.js?v=6'
export const studioMarkup=`<section class="studio">
  <button type="button" class="primary" id="createImages">Создать 3 варианта</button>
  <small id="meter"></small>
  <small>Для генерации в Cloudflare уйдут описание, стиль, цвет и число ярусов. Не указывайте личные данные. Надпись добавляется на устройстве.</small>
  <div id="artStatus" role="status"></div><div id="historyTitle" hidden>История вариантов <b id="historyCount"></b></div>
  <div id="proposals"></div>
  <div id="picture" hidden>
    <div id="selection"></div>
    <canvas id="result" aria-label="Фото торта с надписью"></canvas>
    <div class="retouch">
      <label>Что изменить на фото?<textarea id="change" rows="2" maxlength="240" placeholder="Например, заменить розы на малину"></textarea></label>
      <button type="button" class="primary" id="applyEdit">Изменить фото</button>
      <small>Одна правка расходует одну генерацию. В Cloudflare уйдут выбранное фото без добавленной надписи и текст правки. Используйте фото без людей и личных данных.</small>
    </div>
    <div id="lettering" hidden>
      <small>Передвиньте надпись пальцем по фото</small>
      <div class="grid">
        <label>Размер<input type="range" min="2" max="14" step=".5" id="scale"></label>
        <label>Цвет текста<select id="ink"><option value="auto">Авто</option><option value="#522532">Шоколад</option><option value="#fff7e8">Айвори</option><option value="#ad103a">Вишня</option><option value="#a96c27">Золото</option></select></label>
      </div>
    </div>
    <div class="line"><button type="button" id="getPhoto">Скачать фото</button><button type="button" class="danger" id="removePhoto">Снять выбор</button></div>
  </div>
  <label class="attach">Загрузить своё фото<input type="file" id="upload" accept="image/*" hidden></label>
  <small>При сохранении заказа останутся все варианты. Перед показом проверьте детали декора.</small>
</section>`
export async function compress(file,sizes=[1024,800,600],limit=335000){
  if(!file?.type.startsWith('image/')||file.size>22000000)throw Error()
  let image=await createImageBitmap(file),retried=false
  // Some phones return a black JPEG from a GPU canvas, so keep it in memory.
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  for(const size of sizes){
    const ratio=Math.min(1,size/Math.max(image.width,image.height))
    canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio))
    const draw=()=>{ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height)}
    draw()
    // A decoder glitch gives a fully black picture. Decode the file once more before saving it.
    if(!retried&&ctx.getImageData(0,0,canvas.width,canvas.height).data.every((v,i)=>i%4===3||v===0)){
      retried=true;image.close();image=await createImageBitmap(file);draw()
    }
    const result=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.84))
    if(result&&result.size<limit){image.close();return result}
  }
  image.close();throw Error()
}
export function attachStudio(sheet,o,d,notice,download,suggest){
  const $=s=>sheet.querySelector(s),frame=$('#picture'),file=$('#upload'),btn=$('#createImages'),canvas=$('#result')
  const status=$('#artStatus'),proposals=$('#proposals'),ink=$('#ink'),scale=$('#scale')
  const layout=d.lettering??={x:.5,y:.65,scale:7,ink:'auto'}
  ink.value=layout.ink;scale.value=layout.scale
  let image,busy=false,selecting=false,revision=0
  const dirty=()=>sheet.dataset.dirty='1'
  function report(){
    const available=Math.max(0,usage.limit-usage.used)
    btn.disabled=busy||selecting||!available
    if(!btn.isConnected)return
    apply.disabled=busy||selecting||!available
    change.disabled=file.disabled=$('#removePhoto').disabled=busy
    proposals.inert=busy
    apply.textContent=busy?'Подождите…':'Изменить фото'
    const saveButton=sheet.querySelector('.actions .primary')
    if(btn.isConnected&&saveButton)saveButton.disabled=busy||selecting
    btn.textContent=busy?'Рисую торт…':!usage.limit?'Генерация временно недоступна':!available?'Лимит на сегодня исчерпан':available<3?'Создать '+available+(available===1?' вариант':' варианта'):'Создать 3 варианта'
    $('#meter').textContent=usage.limit?'Сегодня '+usage.used+' из '+usage.limit+' · Сброс в 03:00 МСК':''
  }
  function update(){
    if(!image)return
    const ctx=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width,h=canvas.height
    ctx.drawImage(image,0,0,w,h)
    const text=d.caption?.trim()
    $('#lettering').hidden=!text
    canvas.style.touchAction=text?'none':'auto'
    if(!text)return
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='italic 600 '+Math.round(w*layout.scale/100)+'px Georgia, serif'
    const max=.86*w,half=Math.min(max,ctx.measureText(text).width)/2
    const x=Math.min(w-half-2,Math.max(half+2,layout.x*w)),y=Math.max(.08*h,Math.min(.92*h,layout.y*h))
    if(layout.ink==='auto'){
      const pixels=ctx.getImageData(x-half,y,Math.max(1,Math.floor(half*2)),1).data
      let level=0
      for(let i=0;i<pixels.length;i+=4)level+=pixels[i]*.299+pixels[i+1]*.587+pixels[i+2]*.114
      ctx.fillStyle=level*4/pixels.length<146?'#fff7e8':'#421327'
    }else ctx.fillStyle=layout.ink
    ctx.shadowColor='#21051b60';ctx.shadowBlur=w*.003;ctx.shadowOffsetY=w*.002
    ctx.fillText(text,x,y,max);ctx.shadowColor='transparent'
  }
  function position(e){
    if(!d.caption?.trim())return
    const box=canvas.getBoundingClientRect()
    layout.x=(e.clientX-box.left)/box.width;layout.y=(e.clientY-box.top)/box.height
    update();dirty()
  }
  canvas.onpointerdown=e=>{if(d.caption?.trim()){canvas.setPointerCapture(e.pointerId);position(e)}}
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))position(e)}
  ink.oninput=()=>{layout.ink=ink.value;update();dirty()}
  scale.oninput=()=>{layout.scale=Number(scale.value);update();dirty()}
  // Only encrypted media references go into the order. Full images stay outside the snapshot.
  const history=d.history??=[],cache=new Map()
  if(o.photo&&!history.some(item=>item.photo?.id===o.photo.id))history.push({photo:o.photo,prompt:d.prompt})
  let chosen=o.photo?history.find(item=>item.photo?.id===o.photo.id):null
  const change=$('#change'),apply=$('#applyEdit'),info=$('#selection')
  report()
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries)if(isIntersecting){
      observer.unobserve(target)
      load(history[Number(target.dataset.index)]).catch(()=>target.title='Нажмите, чтобы повторить загрузку')
    }
  })
  sheet.addEventListener('close',()=>{
    observer.disconnect();revision++;image?.close()
    for(const el of proposals.querySelectorAll('img'))URL.revokeObjectURL(el.src)
    cache.clear()
  },{once:true})
  function load(item){
    if(!cache.has(item)){
      const img=proposals.children[history.indexOf(item)].querySelector('img')
      cache.set(item,readImage(item.photo).then(blob=>{
        if(img.isConnected)img.src=URL.createObjectURL(blob)
        return blob
      }).catch(e=>{cache.delete(item);throw e}))
    }
    return cache.get(item)
  }
  function thumbnail(item,index,blob){
    const button=document.createElement('button'),img=new Image(),number=document.createElement('span')
    button.type='button';button.dataset.index=index
    button.setAttribute('aria-pressed',String(item===chosen))
    button.setAttribute('aria-label','Вариант '+(index+1)+(item.from?' · правка №'+item.from:''))
    number.textContent=index+1;img.alt=''
    button.append(img,number);proposals.append(button)
    if(blob){
      cache.set(item,Promise.resolve(blob))
      img.src=URL.createObjectURL(blob)
    }else observer.observe(button)
    button.onclick=()=>select(item)
    $('#historyTitle').hidden=false
    $('#historyCount').textContent=history.length
  }
  async function select(item){
    const v=++revision
    selecting=true;report()
    if(!busy)status.textContent='Открываю фото…'
    try{
      const bitmap=await createImageBitmap(await load(item))
      if(v!==revision||!frame.isConnected){bitmap.close();return}
      if(chosen!==item){chosen=item;dirty()}
      image?.close();image=bitmap
      canvas.width=image.width;canvas.height=image.height
      const index=history.indexOf(item)
      Array.from(proposals.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
      info.textContent='№ '+(index+1)+(item.from?' · Из № '+item.from:'')+' · '+(item.prompt||'Исходное фото')
      frame.hidden=false;update()
      if(!busy)status.textContent=''
    }catch{if(v===revision)status.textContent='Фото не загрузилось. Нажмите на него ещё раз.'}
    finally{if(v===revision){selecting=false;report()}}
  }
  history.forEach((item,i)=>thumbnail(item,i))
  if(chosen)select(chosen)
  async function append(blob,item,show){
    history.push(item);thumbnail(item,history.length-1,blob);dirty()
    proposals.scrollTop=proposals.scrollHeight
    if(show)await select(item)
  }
  $('#getPhoto').onclick=()=>canvas.toBlob(blob=>download(blob,'Торт.jpg'),'image/jpeg',.94)
  $('#removePhoto').onclick=()=>{
    revision++;selecting=false;report();chosen=null;image?.close();image=null;dirty();frame.hidden=true
    for(const el of proposals.children)el.setAttribute('aria-pressed','false')
    status.textContent='Фото осталось в истории. Можно выбрать другое.'
  }
  file.onchange=async()=>{
    if(!file.files[0]||busy)return
    busy=true;report()
    try{
      const data=await compress(file.files[0])
      if(file.isConnected){await append(data,{prompt:'Своё фото'},true);status.textContent=''}
    }catch{notice('Выберите фото JPG или PNG размером до 22 МБ.')}
    finally{busy=false;report();file.value=''}
  }
  const dimension=(n,max)=>Math.max(256,Math.round(32*n/max)*32)
  async function reference(){
    const blob=await load(chosen)
    const data=await new Promise((ok,fail)=>{
      const reader=new FileReader()
      reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=fail
      reader.readAsDataURL(blob)
    })
    const {width:w,height:h}=image,max=Math.max(w,h)
    return {reference:data,width:dimension(w,max),height:dimension(h,max)}
  }
  async function create(edit){
    if(busy||!usage.limit||usage.used>=usage.limit)return
    const prompt=edit?change.value.trim():d.prompt?.trim()||styles[d.style][0]
    if(!prompt){change.focus();return notice('Напишите, что изменить на фото')}
    if(/@|(?:\d[ ().+-]*){7,}/.test(prompt)){notice('Уберите контакты из описания.');return}
    const from=edit?history.indexOf(chosen)+1:null
    const count=edit?1:Math.min(3,usage.limit-usage.used)
    busy=true;dirty();report()
    try{
      if(!edit&&!d.manualStyle&&d.prompt?.trim())await suggest()
      if(!btn.isConnected)return
      const args=edit?await reference():{style:d.style,color:d.color,tiers:d.tiers}
      for(let i=0;i<count&&btn.isConnected;i++){
        status.textContent=edit?'Изменяю вариант № '+from+'…':'Создаю вариант '+(i+1)+' из '+count+'…'
        const data=await generate({...args,prompt,variant:i})
        if(!btn.isConnected)return
        const photo=await compress(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/jpeg'}))
        if(!btn.isConnected)return
        await append(photo,{prompt,from},!i)
        report()
      }
      if(edit)change.value=''
      status.textContent=edit?'Правка готова. Исходное фото осталось в истории.':'Выберите основное фото заказа'
      if(edit&&frame.isConnected)info.scrollIntoView({block:'start'})
    }catch(e){status.textContent=(e.name==='Error'&&e.message||'Не удалось закончить подбор.')+' Предыдущие варианты доступны.'}
    finally{busy=false;report()}
  }
  btn.onclick=()=>create(false)
  apply.onclick=()=>create(true)
  return {update,async store(){
    if(busy||selecting)throw Error('Дождитесь загрузки фото')
    for(const item of history)if(!item.photo)item.photo=await addImage(await load(item))
    if(chosen)o.photo=chosen.photo
    else delete o.photo
  }}
}
