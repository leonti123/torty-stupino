export const amt=v=>Number(String(v??'').trim().replace(',','.'))||0
export const round=v=>Math.round((v+Number.EPSILON)*100)/100
export const cost=row=>round(amt(row.qty)*amt(row.price)/(amt(row.pack)||1))
export function totals(o){
  const materials=round(o.rows.reduce((a,r)=>a+cost(r),0))
  const total=round(materials+['decor','box','travel','work','other'].reduce((a,k)=>a+amt(o[k]),0))
  return {materials,total,profit:round(amt(o.price)-total),left:round(amt(o.price)-amt(o.paid))}
}
export function groceries(list){
  const map=new Map()
  for(const order of list)for(const r of order.rows){
    const key=r.name.toLowerCase().trim()+'|'+r.unit
    if(!map.has(key))map.set(key,{name:r.name,unit:r.unit,qty:0})
    map.get(key).qty+=amt(r.qty)
  }
  return [...map.values()].map(r=>({...r,qty:round(r.qty)}))
}
export function parse(text){
  let rows=[],unknown=[]
  for(const part of text.split(/[\n;]|,(?!\d)/)){
    const line=part.trim()
    if(!line)continue
    const m=line.match(/^(.+?)\s*[-–—:]?\s*(\d+(?:[.,]\d+)?)\s*(кг|гр?\.?|мл|л|шт\.?|штук[аи]?|грамм(?:ов|а)?|стакан[аов]*|ст\.?\s*л(?:ожк[аи])?\.?|ч\.?\s*л\.?)$/i)
    if(!m){unknown.push(line);continue}
    const name=m[1].trim().replace(/[-–—:]$/,'').trim(),u=m[3].toLowerCase()
    let qty=amt(m[2]),unit='г'
    if(u==='л'||u==='мл')unit='мл'
    if(u==='кг'||u==='л')qty=round(qty*1000)
    if(u.startsWith('ш'))unit='шт'
    if(u.startsWith('ст')||u.startsWith('ч')){
      const measures=[[/сахар/i,200,25,8],[/мук/i,160,20,7],[/какао/i,100,15,5],[/вод[аы]|молок/i,250,15,5]].find(a=>a[0].test(name))
      if(!measures){unknown.push(line);continue}
      qty=round(qty*measures[u.startsWith('стак')?1:u.startsWith('ч')?3:2])
      if(measures[1]===250)unit='мл'
    }
    rows.push({name,qty,unit,pack:unit==='шт'?1:1000,price:''})
  }
  return {rows,unknown}
}
