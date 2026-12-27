import {absorb} from './leads.js?v=5'
// The only persistent value is a password-encrypted snapshot. No customer data in URLs or analytics.
const enc=new TextEncoder()
let key,salt,previous
function pack(bytes){
  let s=''
  for(let i=0;i<bytes.length;i+=16384) s+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(s)
}
const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
const random=n=>crypto.getRandomValues(new Uint8Array(n))
async function derive(password,salt){
  const k=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
let auth,version
export let usage={}, imported=0
export const snapshot=()=>previous
async function request(action,fields={}){
  const res=await fetch('https://nb-book.leontiweb.ru/'+action,{
    method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'omit',
    body:JSON.stringify({auth,...fields}),signal:AbortSignal.timeout(action==='generate'?95000:action==='recipe'?50000:25000)
  })
  if(action==='generate'&&!res.ok){
    if(res.status===429){usage.used=usage.limit;throw Error('Лимит на сегодня исчерпан.')}
    const details=await res.json().catch(()=>null)
    if(details?.usage)usage=details.usage
    throw Error('Генерация не подтверждена. Проверьте расход перед повтором.')
  }
  if(res.status===409)throw Error('Есть изменения на другом устройстве. Скопируйте свои правки и войдите заново.')
  if(res.status===403)throw Error('Проверьте пароль мастера')
  if(res.status===429)throw Error('Много попыток. Попробуйте через 10 минут.')
  if(!res.ok)throw Error('Ошибка сервера. Изменения не сохранены.')
  return res.json()
}
export async function unlock(password){
  const info=await request('salt')
  const k=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits'])
  const bytes=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('orders-login:'+info.salt),iterations:600000,hash:'SHA-256'},k,256)
  auth=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
  const result=await request('read')
  version=result.v;previous=result.data
  salt=previous?unpack(JSON.parse(previous).s):random(16)
  key=await derive(password,salt)
  const db=previous?await decrypt(previous,key):{orders:[],people:[],recipes:[]}
  await collect(db,result)
  return db
}
async function decrypt(raw,k){
  const box=JSON.parse(raw)
  if(box.v!==1)throw Error('Другая версия файла')
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unpack(box.i)},k,unpack(box.data))
  const db=JSON.parse(new TextDecoder().decode(plain))
  for(const name of ['orders','people','recipes'])if(!Array.isArray(db[name]))throw Error('Файл повреждён')
  return db
}
export async function restore(password,raw){
  const saved=JSON.parse(raw)
  const db=await decrypt(raw,await derive(password,unpack(saved.s)))
  const ids=new Map()
  for(const ref of photos(db)){
    const old=ref.id
    if(!ids.has(old)){
      const box=saved.photos?.[old]
      if(!box)throw Error('Нет фото в копии')
      await readImage(ref,box)
      ids.set(old,crypto.randomUUID())
      await request('media',{id:ids.get(old),box})
    }
    ref.id=ids.get(old)
  }
  await save(db)
  return db
}
export async function save(db,ack=[]){
  const iv=random(12)
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(db)))
  const data=JSON.stringify({v:1,s:pack(salt),i:pack(iv),data:pack(new Uint8Array(cipher))})
  const result=await request('write',{v:version,data,ack})
  version=result.v;previous=data
}
async function collect(db,result){
  usage=result.usage||{}
  imported=result.inbox?.length||0
  if(imported){
    absorb(db,result.inbox)
    await save(db,result.inbox.map(x=>x.id))
  }
}
export async function refresh(){
  const result=await request('read')
  if(result.data&&JSON.parse(result.data).s!==pack(salt))throw Error('Для обновления войдите заново')
  const db=result.data?await decrypt(result.data,key):{orders:[],people:[],recipes:[]}
  version=result.v;previous=result.data
  await collect(db,result)
  return db
}
export async function generate(args){
  const result=await request('generate',args)
  usage=result.usage
  return result.image
}
export const readRecipe=image=>request('recipe',{image})
export const remind=args=>request('remind',args)
async function mediaKey(bytes){
  return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt'])
}
export async function addImage(blob){
  const id=crypto.randomUUID(),k=random(32),iv=random(12)
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await mediaKey(k),await blob.arrayBuffer())
  const box=pack(new Uint8Array(encrypted))
  await request('media',{id,box})
  return {id,k:pack(k),iv:pack(iv)}
}
export async function readImage(ref,box){
  if(!box)box=(await request('media',{id:ref.id})).box
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unpack(ref.iv)},await mediaKey(unpack(ref.k)),unpack(box))
  return new Blob([plain],{type:'image/jpeg'})
}
function* photos(db){
  for(const o of db.orders){
    if(o.photo)yield o.photo
    yield* o.refs||[]
    yield* o.done||[]
    for(const entry of o.design?.history||[])if(entry.photo)yield entry.photo
  }
}
export async function bundle(db){
  const result=JSON.parse(previous)
  result.photos={}
  for(const {id} of photos(db))if(!result.photos[id]){
    result.photos[id]=(await request('media',{id})).box
  }
  return JSON.stringify(result)
}
