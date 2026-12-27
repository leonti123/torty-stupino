import {addImage,readImage} from './vault.js?v=6'
import {compress} from './studio.js?v=7'
const groups=[['refs','Эскиз или фото от заказчика'],['done','Фото готового торта']]
export const photosMarkup=`<h3>Фото к заказу</h3><div class="grid shots">${groups.map(([key,label])=>`<div data-shots="${key}">
  <b>${label}</b><div class="pics"></div><label class="attach">+ Добавить фото<input type="file" accept="image/*" multiple hidden></label></div>`).join('')}</div>`
export function attachPhotos(sheet,extra,o,notice,download){
  let pending=0
  const lists={},urls=[],dirty=()=>sheet.dataset.dirty='1'
  sheet.addEventListener('close',()=>urls.forEach(u=>URL.revokeObjectURL(u)),{once:true})
  const blob=item=>item.blob??=readImage(item.photo).catch(e=>{item.blob=null;throw e})
  const address=async item=>{
    if(!item.url){item.url=URL.createObjectURL(await blob(item));urls.push(item.url)}
    return item.url
  }
  for(const [key,label] of groups){
    const box=sheet.querySelector(`[data-shots=${key}]`),pics=box.querySelector('.pics'),input=box.querySelector('input')
    const list=lists[key]=(o[key]||[]).map(photo=>({photo}))
    const draw=()=>{
      pics.replaceChildren(...list.map((item,i)=>{
        const b=document.createElement('button'),img=new Image()
        b.type='button';b.setAttribute('aria-label',label+' '+(i+1));img.alt='';b.append(img)
        address(item).then(u=>img.src=u,()=>b.title='Нажмите, чтобы повторить загрузку')
        b.onclick=()=>open(item)
        return b
      }))
    }
    async function open(item){
      let url
      try{url=await address(item)}catch{return notice('Фото не загрузилось. Проверьте соединение.')}
      extra.innerHTML=`<form><div class="heading"><h2>${label}</h2><button type="button" class="link" data-act="close">Закрыть</button></div><img class="full" alt="${label}"><div class="actions"><button type="button" class="danger" data-act="remove">Убрать</button><button type="button" data-act="get">Скачать</button></div></form>`
      extra.querySelector('.full').src=url;extra.dataset.dirty='';extra.oninput=null;extra.oncancel=null
      extra.querySelector('form').onsubmit=e=>e.preventDefault()
      extra.querySelector('[data-act=close]').onclick=()=>extra.close()
      extra.querySelector('[data-act=get]').onclick=async()=>download(await blob(item),(o.title||'Торт').replace(/[\\/:*?"<>|]/g,' ')+'.jpg')
      extra.querySelector('[data-act=remove]').onclick=()=>{
        if(!confirm('Убрать фото из заказа?'))return
        list.splice(list.indexOf(item),1);dirty();draw();extra.close()
      }
      extra.showModal()
    }
    input.onchange=async()=>{
      const files=[...input.files];input.value=''
      if(list.length+files.length>10)return notice('В одном окошке до 10 фото')
      pending++;box.classList.add('busy')
      try{for(const f of files){list.push({blob:Promise.resolve(await compress(f))});dirty();draw()}}
      catch{notice('Выберите фото JPG или PNG размером до 22 МБ.')}
      finally{pending--;box.classList.remove('busy')}
    }
    draw()
  }
  return {async store(){
    if(pending)throw Error('Дождитесь загрузки фото')
    for(const [key] of groups){
      for(const item of lists[key])item.photo??=await addImage(await blob(item))
      if(lists[key].length)o[key]=lists[key].map(x=>x.photo)
      else delete o[key]
    }
  }}
}
