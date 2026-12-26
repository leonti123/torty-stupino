const paths={
 'Заказы':'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2',
 'Заказчики':'M2 21v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2M9 10a4 4 0 1 0 0-8 4 4 0 1 0 0 8M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v2',
 'Рецепты':'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15M5 9h3m8 0h3m-14 4h3m8 0h3',
 'Покупки':'M3 9h18l-2 12H5L3 9M7 9V7a5 5 0 1 1 10 0v2m-10 3V9m10 3V9',
 'Финансы':'M3 21h18M5 17v-6h3v6zm6 0V7h3v10zm6 0V3h3v14z'
}
export function navigation(tab){
 return Object.entries(paths).map(([name,path])=>`<button id="${name}" class="${name===tab?'active':''}" aria-pressed="${name===tab}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>${name}</button>`).join('')
}
