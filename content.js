/* Capture static content before the catalog and calculator render. */
/* Без :has() и Object.hasOwn: на старых телефонах они роняли скрипт и списки мастера были пустыми. */
function skipSmall(el){
  const sm = el.closest('small'); if (!sm) return false;
  const tg = sm.closest('.tg'); if (!tg) return false;
  return !!tg.querySelector('[value=pic],[value=balls],[value=topper]');
}
const staticFields = {texts: [], photos: [], links: []};
const data = window.SITE_DATA;
const regions = document.querySelectorAll('header.top,main > section,footer.foot,.fab');
for (const [index, region] of [...regions].entries()) {
  const title = region.querySelector('h2,h1')?.textContent.trim() || (region.matches('header') ? 'Шапка' : 'Контакты');
  const prefix = 'section-' + index;
  const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
  let node, i = 0;
  while ((node = walker.nextNode())) {
    if (!node.textContent.trim() || node.parentElement.closest('svg,script,option,#master-open,[data-c],#ins,#wVal,#plateW,#sum,#checkList,#wRow') || skipSmall(node.parentElement)) continue;
    const key = prefix + '-' + i++;
    if (Object.prototype.hasOwnProperty.call(data.texts,key)) node.textContent = data.texts[key];
    staticFields.texts.push({key,title,value:node.textContent});
  }
  for (const [j, img] of [...region.querySelectorAll('img[src]')].entries()) {
    const key = prefix + '-' + j;
    if (data.photos[key]) img.setAttribute('src',data.photos[key]);
    staticFields.photos.push({key,title,label:img.alt,value:img.getAttribute('src')});
  }
  for (const [j, link] of [...region.querySelectorAll('a[href]:not([href^="#"])')].entries()) {
    const key = prefix + '-' + j;
    const url = data.links[key];
    if (url && /^(https?:\/\/|tel:)/i.test(url)) link.href = url;
    staticFields.links.push({key,title,label:link.textContent.trim(),value:link.getAttribute('href')});
  }
}

const rateLabels = {bento:'Бенто 650 г, ₽',delivery:'Доставка, ₽'};
staticFields.rates=Object.entries(rateLabels).map(([key,label])=>({key,label,title:'Калькулятор',value:data.rates[key]}));
