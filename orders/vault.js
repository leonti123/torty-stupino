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
export const snapshot=()=>previous
async function request(action,fields={}){
  const res=await fetch('https://nb-book.leontiweb.ru/'+action,{
    method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'omit',
    body:JSON.stringify({auth,...fields}),signal:AbortSignal.timeout(25000)
  })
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
  if(previous)return decrypt(previous,key)
  return {orders:[],people:[],recipes:[]}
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
  const db=await decrypt(raw,await derive(password,unpack(JSON.parse(raw).s)))
  await save(db)
  return db
}
export async function save(db){
  const iv=random(12)
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(db)))
  const data=JSON.stringify({v:1,s:pack(salt),i:pack(iv),data:pack(new Uint8Array(cipher))})
  const result=await request('write',{v:version,data})
  version=result.v;previous=data
}
