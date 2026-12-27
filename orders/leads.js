const phone=s=>s.replace(/\D/g,'').slice(-10)
export function absorb(db,items=[]){
  for(const x of items){
    if(db.orders.some(o=>o.lead===x.id))continue
    let p=db.people.find(c=>phone(c.phone)===phone(x.phone))
    if(!p){
      p={id:crypto.randomUUID(),name:x.name,phone:x.phone,note:''}
      db.people.unshift(p)
    }
    const w=x.weight.match(/^(\d+(?:[.,]\d+)?)\s*(кг|г)/i)
    const price=x.calc.match(/Примерно\s*([0-9\s]+)/i)?.[1].replace(/\s/g,'')||''
    const note=[x.number?'Заявка №'+x.number:'Заявка с сайта',x.name+' · '+x.phone,
      x.weight,x.filling,x.text&&'Надпись «'+x.text+'»',x.get==='delivery'?'Доставка · '+x.address:'Самовывоз',
      x.contact&&'Связь · '+x.contact,x.calc,x.comment].filter(Boolean).join('\n')
    db.orders.unshift({id:crypto.randomUUID(),lead:x.id,client:p.id,title:x.what.slice(0,120),status:'Новый',
      time:x.time,date:x.date,weight:w?Number(w[1].replace(',','.'))/(w[2]==='г'?1000:1):'',
      price,paid:'',rows:[],number:x.number,get:x.get==='delivery'?'доставка':'самовывоз',address:x.get==='delivery'?x.address:'',remind:true,note:note.slice(0,3000)})
  }
}
