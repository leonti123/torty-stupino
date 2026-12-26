import {styles} from './design.js'
import {addImage,readImage,usage,generate} from './vault.js?v=3'
export const studioMarkup=`<section class="studio">
  <button type="button" class="primary" id="createImages">Создать 3 варианта</button>
  <small id="meter"></small>
  <small>Для генерации в Cloudflare уйдут описание, стиль, цвет и число ярусов. Не указывайте личные данные. Надпись добавляется на устройстве.</small>
  <div id="artStatus" role="status"></div><div id="proposals"></div>
  <div id="picture" hidden>
    <canvas id="result" aria-label="Фото торта с надписью"></canvas>
    <div id="lettering" hidden>
      <small>Передвиньте надпись пальцем по фото</small>
      <div class="grid">
        <label>Размер<input type="range" min="2" max="14" step=".5" id="scale"></label>
        <label>Цвет текста<select id="ink"><option value="auto">Авто</option><option value="#522532">Шоколад</option><option value="#fff7e8">Айвори</option><option value="#ad103a">Вишня</option><option value="#a96c27">Золото</option></select></label>
      </div>
    </div>
    <div class="line"><button type="button" id="getPhoto">Скачать фото</button><button type="button" class="danger" id="removePhoto">Убрать фото</button></div>
  </div>
  <label class="attach">Загрузить своё фото<input type="file" id="upload" accept="image/*" hidden></label>
  <small>В заказе сохранится выбранное фото. Перед показом проверьте детали декора.</small>
</section>`
async function compress(file){
  if(!file?.type.startsWith('image/')||file.size>22000000)throw Error()
  const image=await createImageBitmap(file)
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  for(const size of [1024,800,600]){
    const ratio=Math.min(1,size/Math.max(image.width,image.height))
    canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio))
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height)
    const result=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.84))
    if(result&&result.size<335000){image.close();return result}
  }
  image.close();throw Error()
}
export function attachStudio(sheet,o,d,notice,download,suggest){
  const $=s=>sheet.querySelector(s),frame=$('#picture'),file=$('#upload'),btn=$('#createImages'),canvas=$('#result')
  const status=$('#artStatus'),proposals=$('#proposals'),ink=$('#ink'),scale=$('#scale')
  const layout=d.lettering??={x:.5,y:.65,scale:7,ink:'auto'}
  ink.value=layout.ink;scale.value=layout.scale
  let pending=null,image,busy=false,revision=0
  const release=()=>{for(const t of proposals.querySelectorAll('img'))URL.revokeObjectURL(t.src)}
  sheet.addEventListener('close',()=>{release();image?.close()},{once:true})
  const dirty=()=>sheet.dataset.dirty='1'
  function report(){
    const available=Math.max(0,usage.limit-usage.used)
    btn.disabled=busy||!available
    const saveButton=sheet.querySelector('.actions .primary')
    if(btn.isConnected&&saveButton)saveButton.disabled=busy
    btn.textContent=busy?'Рисую торт…':!usage.limit?'Генерация временно недоступна':available<3?'Создать вариант':'Создать 3 варианта'
    $('#meter').textContent=usage.limit?'Сегодня использовано '+usage.used+' из '+usage.limit+' · Обновление в 03:00 МСК':''
  }
  report()
  function update(){
    if(!image)return
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height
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
  async function display(blob,selected){
    const v=++revision
    const bitmap=await createImageBitmap(blob)
    if(v!==revision||!frame.isConnected){bitmap.close();return}
    image?.close();image=bitmap
    canvas.width=image.width;canvas.height=image.height
    if(selected){pending=blob;dirty()}
    frame.hidden=false;update()
  }
  if(o.photo){
    status.textContent='Загружаю фото…'
    readImage(o.photo).then(async blob=>{
      if(!revision&&frame.isConnected){await display(blob,false);if(!busy)status.textContent=''}
    }).catch(()=>{if(!revision)status.textContent='Не удалось открыть фото. Попробуйте позже.'})
  }
  $('#getPhoto').onclick=()=>canvas.toBlob(blob=>download(blob,'Торт.jpg'),'image/jpeg',.94)
  function select(index){
    Array.from(proposals.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
  }
  $('#removePhoto').onclick=()=>{
    revision++;pending=null;image?.close();image=null;delete o.photo;dirty();select(-1);frame.hidden=true
  }
  file.onchange=async()=>{
    if(!file.files[0])return
    file.disabled=true
    try{const data=await compress(file.files[0]);select(-1);await display(data,true)}
    catch{notice('Выберите фото JPG или PNG размером до 22 МБ.')}
    finally{file.disabled=false;file.value=''}
  }
  btn.onclick=async()=>{
    if(busy||!usage.limit)return
    if(!d.manualStyle&&d.prompt?.trim()){
      btn.disabled=true
      try{await suggest()}
      finally{if(!btn.isConnected)return;btn.disabled=false}
    }
    const prompt=d.prompt?.trim()||styles[d.style][0]
    if(/@|(?:\d[ ().+-]*){7,}/.test(prompt)){notice('Уберите контакты из описания.');return}
    const args={prompt,style:d.style,color:d.color,tiers:d.tiers}
    const count=Math.min(3,usage.limit-usage.used)
    busy=true;report();release();proposals.replaceChildren()
    const first=!image&&!o.photo
    try{
      for(let i=0;i<count&&btn.isConnected;i++){
        status.textContent='Создаю вариант '+(i+1)+' из '+count+'. Подождите немного…'
        const data=await generate({...args,variant:i})
        if(!btn.isConnected)return
        const photo=await compress(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/jpeg'}))
        if(!btn.isConnected)return
        const b=document.createElement('button'),img=new Image()
        b.type='button';b.setAttribute('aria-pressed','false')
        img.src=URL.createObjectURL(photo);img.alt='Вариант '+(i+1)
        b.append(img);proposals.append(b)
        b.onclick=async()=>{select(i);await display(photo,true);status.textContent='Выбран вариант '+(i+1)}
        if(first&&!i&&!image){select(0);await display(photo,true)}
        report()
      }
      status.textContent='Выберите фото для заказа'
    }catch{status.textContent='Не удалось закончить подбор. Уже загруженные фото доступны. Попробуйте позже.'}
    finally{busy=false;report()}
  }
  return {update,async store(){
    if(file.disabled||busy)throw Error('Дождитесь загрузки фото')
    if(pending){o.photo=await addImage(pending);pending=null}
  }}
}
