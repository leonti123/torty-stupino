import {amt,totals,round,incomplete} from './math.js?v=6'
const sum=(a,f)=>round(a.reduce((s,o)=>s+f(o),0))
const revenue=a=>sum(a,o=>amt(o.price)),paid=a=>sum(a,o=>amt(o.paid))
const money=n=>n.toLocaleString('ru-RU')+' ₽'
const monthLabel=s=>new Date(s+'-01T12:00').toLocaleString('ru-RU',{year:'numeric',month:'long'}).replace(' г.','')
function offset(m,d){
 const [year,month]=m.split('-').map(Number)
 const dt=new Date(year,month-1+d,1)
 return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')
}
export function report(orders,month,change){
 const range=Array.from({length:6},(_,i)=>offset(month,i-5))
 const active=orders.filter(o=>o.date.startsWith(month)&&o.status!=='Отменён')
 const done=active.filter(o=>o.status==='Выдан')
 const plan=active.filter(o=>o.status!=='Новый')
 const expenses=a=>sum(a,o=>totals(o).total)
 const margin=a=>round(revenue(a)-expenses(a))
 const unsure=a=>{const n=a.filter(incomplete).length;return n?'Заказов с неполными расходами · '+n+', прибыль пока завышена.':''}
 const series=range.map(m=>{
   const a=orders.filter(o=>o.date.startsWith(m)&&o.status==='Выдан')
   return {m,r:revenue(a),profit:margin(a)}
 })
 const max=Math.max(1,...series.flatMap(x=>[x.r,Math.abs(x.profit)]))
 const breakdown=[['Продукты',sum(done,o=>totals(o).materials)],...[['Декор','decor'],['Упаковка','box'],['Доставка','travel'],['Работа','work'],['Прочее и налоги','other']].map(([l,k])=>[l,sum(done,o=>amt(o[k]))])]
 const rows=items=>items.map(([l,v])=>`<div class="detail"><span>${l}</span><b>${money(v)}</b></div>`).join('')
 const main=document.querySelector('main')
 main.innerHTML=`<div class="heading"><h1>Финансы</h1><div class="month"><button id="prev" aria-label="Предыдущий месяц">‹</button><strong>${monthLabel(month)}</strong><button id="next" aria-label="Следующий месяц">›</button></div></div>
 <div class="report"><section><div class="earnings"><span>Прибыль по выданным заказам</span><strong>${money(margin(done))}</strong>
 <div>Выдано · ${done.length} <span>Маржа · ${revenue(done)?round(margin(done)*100/revenue(done))+'%':'—'}</span></div></div>
 ${rows([['Выручка',revenue(done)],['Затраты',expenses(done)]])}
 <small>По дате выдачи. ${unsure(done)||'Прибыль учитывает только внесённые расходы.'}</small>
 <h3>План на месяц</h3>${rows([['Подтверждённые, включая выданные',revenue(plan)],['Ожидаемая прибыль',margin(plan)],['Получено по ним',paid(plan)],['Ещё к оплате',sum(plan,o=>totals(o).left)]])}
 <small>Без новых и отменённых заказов. ${unsure(plan)}</small></section>
 <section><h2>За полгода</h2><p class="legend"><i></i> Выручка <i></i> Прибыль</p>
 ${series.map(({m,r,profit})=>`<div class="bar"><span>${monthLabel(m).slice(0,3)}</span><div><i style="width:${100*r/max}%"></i><i style="width:${100*Math.abs(profit)/max}%" class="${profit<0?'negative':''}"></i></div><b>${money(r)}<small>${money(profit)}</small></b></div>`).join('')}
 <h3>Расходы по выданным заказам</h3>${rows(breakdown)}
 </section></div>`
 main.querySelector('#prev').onclick=()=>change(offset(month,-1))
 main.querySelector('#next').onclick=()=>change(offset(month,1))
}
