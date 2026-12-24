'use strict';
const $ = id => document.getElementById(id);
const card = $('card'), ctx = card.getContext('2d');
const template = [
  ['Торт', ['Заголовок','Подпись'], ['Торт с вишней','К весеннему празднику']],
  ['Праздник',['Заголовок','Праздник','Подпись'],['Торты','на 8 Марта','Подарите любимым сладкое настроение!']],
  ['Детали',['Первая строка','Вторая строка','Третья строка','Четвёртая строка'],['Нежный крем','Любимая начинка','Цветочный декор','Подарок к 8 Марта']],
  ['Заказы',['Заголовок','Дата или повод','Уточнение','Как заказать','Контакт'],['Принимаю заказы','к 8 Марта','Количество мест ограничено','Напишите мне в сообщения','tortystupino.ru']]
];
const original = new Image();
original.src='../img/g05.jpg';
let index = 0, loaded = false;
const settings = (image, top=50) => ({image, zoom:100, top, left:50, light:100});
const photos = [settings(original,9),settings(null)];
const current = () => photos[+!!index];
const ranges = ['zoom','top','left','light'];
const ink = '#641831', red = '#981c40', gold = '#ad712d';
const pi = Math.PI;
function gradient(x1,y1,x2,y2,colors){
  const g=ctx.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function shape(d,fill){
  ctx.fillStyle=fill;
  ctx.fill(new Path2D(d));
}
function stroke(d,color,width){
  ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle=color;ctx.stroke(new Path2D(d));
}
function tulip(x,y,angle,size){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);
  shape('M-7 70Q-30 240 34 680L64 685Q-6 280 10 70Z',gradient(-8,100,16,100,['#547139','#aac06c','#638343']));
  shape('M16 530Q-136 310 -106 90Q-13 221 16 530',gradient(-120,350,10,320,['#395738','#8aab58','#335327']));
  shape('M18 484Q-6 265 136 120Q105 355 18 484',gradient(25,286,136,331,['#335025','#92ac5d','#ced991']));
  shape('M0 104C-105 74 -85 -83 -46 -109Q-21 -121 0 -105Q60 -143 80 -24C93 28 59 98 0 104',gradient(-75,0,66,-20,['#b00038','#ed3163','#ffc7bd','#c81044']));
  shape('M-8 108C-93 99 -115 -27 -70 -94Q-4 -80 27 33L24 96Z',gradient(-95,8,7,-24,['#ffd3c1','#fa6e89','#c71a4c','#9e1939']));
  shape('M-21 94Q-76 6 -33 -107Q59 -131 50 14Q28 93 -21 94',gradient(-53,-7,42,19,['#f87990','#ffe4cd','#ff97a8','#dc3354']));
  shape('M-23 101C-14 -55 54 -38 74 -91C121 21 62 126 -23 101',gradient(-15,8,83,36,['#a50839','#e22758','#ff8297','#ffcfbc']));
  shape('M-76 -87C-56 -41 34 -35 39 96C-55 140 -111 12 -76 -87',gradient(-87,45,20,-21,['#fbb393','#ee4165','#de1f55','#ff9d9a']));
  for(let i=0;i<12;i++){
    stroke('M'+(-74+i*6)+' '+(-77+i*6)+'Q'+(-88+i*9)+' 17 '+(-13+i*4)+' 98','#fff2c015',1.7);
  }
  ctx.restore();
}
function lights(){
  for(const [x,y,r] of [[56,93,43],[172,230,31],[100,310,47],[1147,146,58],[1126,292,27],[1072,65,21],[70,426,24],[1026,210,12],[275,58,18],[227,127,11]]){
    const glow=ctx.createRadialGradient(x,y,0,x,y,2.4*r);
    glow.addColorStop(0,'#fffef2ee');glow.addColorStop(.38,'#fffde7a8');glow.addColorStop(.45,'#ffd27a5c');glow.addColorStop(1,'#ffb64f00');
    ctx.fillStyle=glow;ctx.fillRect(x-3*r,y-3*r,6*r,6*r);
  }
}
function spring(){
  ctx.fillStyle=gradient(0,0,1150,1150,['#f5c5b7','#fff4e8','#ffeddf','#facdc1']);
  ctx.fillRect(0,0,1200,1200);
  lights();
  ctx.save();
  ctx.shadowColor='#90233230';ctx.shadowBlur=25;ctx.shadowOffsetY=16;
  tulip(93,420,.15,1.26);
  tulip(183,661,.42,1.18);
  tulip(18,858,.18,1.39);
  tulip(159,974,.78,1.22);
  tulip(28,1149,.62,1.58);
  ctx.restore();
  ctx.save();ctx.translate(1270,1240);ctx.scale(.82,.82);ctx.rotate(-.24);
  shape('M-440 0Q-216 -107 -102 -84L25 -84V-25Q-200 -37 -440 0',gradient(-230,-88,-214,0,['#a3113b','#ff7885','#bb1a43']));
  for(let i=0;i<2;i++){
    shape('M-116 -62C-337 -309 -449 -32 -116 -48C-386 -5 -356 -259 -116 -62',gradient(-310,-183,-204,-35,['#921339','#f66d7a','#b50936']));
    ctx.translate(-116,-55);ctx.rotate(1.05);ctx.translate(116,55);
  }
  ctx.restore();
}
function heart(x,y){
  ctx.save();ctx.translate(x,y);
  stroke('M-112 12 C-55 19 -6 15 13 -7 C0 -55 -43 -21 19 8 C89 -57 24 -57 13 -7 C36 9 63 17 111 10',gold,4);
  ctx.restore();
}
function line(text,x,y,size,face='C',width=875,color=ink,align='center'){
  if(!text)return;
  ctx.font=size+'px '+face+', G, sans-serif';
  const fit=Math.min(size,size*width/Math.max(1,ctx.measureText(text).width));
  ctx.font=fit+'px '+face+', G, sans-serif';
  ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';
  ctx.fillText(text,x,y);
}
function wrap(text,x,y,size,width,align='center',color=ink){
  ctx.font=size+'px G';
  const words=text.split(/\s+/);
  if(ctx.measureText(text).width<=width||words.length<2)return line(text,x,y,size,'G',width,color,align);
  let split=1, score=Infinity;
  for(let i=1;i<words.length;i++){
    const length=Math.max(...[words.slice(0,i),words.slice(i)].map(row=>ctx.measureText(row.join(' ')).width));
    if(length<score){score=length;split=i;}
  }
  line(words.slice(0,split).join(' '),x,y-size*.59,size,'G',width,color,align);
  line(words.slice(split).join(' '),x,y+size*.59,size,'G',width,color,align);
}
function backdrop(n){
  const {image,zoom,top,left,light}=photos[+!!n];
  if(!image)return spring();
  const scale=Math.max(1200/image.width,1200/image.height)*zoom/100;
  const w=image.width*scale,h=image.height*scale;
  ctx.fillStyle='#ffefe8';ctx.fillRect(0,0,1200,1200);
  ctx.drawImage(image,(1200-w)*left/100,(1200-h)*top/100,w,h);
  ctx.save();ctx.globalAlpha=light/100;
  ctx.fillStyle=n?'#fff5ea91':gradient(0,0,0,482,['#fff3eaff','#ffefe6f2','#fff1e9e9','#fff5ed62','#fff4eb00']);
  ctx.fillRect(0,0,1200,n?1200:482);
  if(!n)lights();
  ctx.restore();
}
function paint(n=index){
  const [a,b,c,d,e]=template[n][2].map(s=>s.trim());
  backdrop(n);
  if(n===0){
    line(a,600,b?110:148,115,'C',985);
    line(b,600,a?232:150,70,'B',980);
    if((a||b)&&photos[0].image!==original)heart(600,316);
  }else if(n===1){
    line(a,706,339,180,'C',800);
    line(b,695,560,144,'B',827);
    heart(704,724);
    wrap(c,715,871,54,730);
  }else if(n===2){
    const paths=['M0 26C-82 -30 -13 -50 0 -15C16 -50 80 -30 0 26Z','M-30 22H30V-9L-30 5ZM-30 5L8 -26L30 -9M-30 14L30 5','M0 29V-4M0 17Q-30 18 -29 -5Q-4 -3 0 17M0 8Q27 8 28 -17Q1 -10 0 8M0 -3Q-19 -18 0 -33Q19 -18 0 -3','M-26 -1V28H26V-1M-31 -14H31V-1H-31ZM0 -14V28M0 -14C-41 -13 -17 -51 0 -14C39 -13 18 -51 0 -14'];
    const rows=[a,b,c,d].map((s,i)=>[s,paths[i]]).filter(([s])=>s);
    heart(690,145);
    rows.forEach(([s,path],i)=>{
      const y=610+(i-(rows.length-1)/2)*219;
      ctx.save();ctx.translate(413,y);
      ctx.beginPath();ctx.arc(0,0,72,0,2*pi);ctx.fillStyle=red;ctx.fill();
      stroke(path,'#fff3e6',4);ctx.restore();
      wrap(s,525,y,55,608,'left');
    });
  }else{
    heart(688,169);
    line(a,674,304,97,'C',872);
    line(b,690,460,121,'B',812);
    if(c){
      ctx.beginPath();ctx.roundRect(304,595,798,161,80);ctx.fillStyle=red;ctx.fill();
      wrap(c,703,677,49,683,'center','#fff7ef');
    }
    wrap(d,727,863,45,730);
    line(e,728,983,61,'G',735);
  }
}
function draw(){
  if(!loaded)return;
  paint();
  const thumb=document.querySelectorAll('nav canvas')[index];
  thumb.getContext('2d').drawImage(card,0,0,thumb.width,thumb.height);
  card.setAttribute('aria-label',template[index][2].join(' · '));
}
function sync(){
  const photo=current();
  $('choose').textContent=index?'Выбрать свой фон':'Выбрать фото торта';
  $('settings').hidden=!photo.image;
  $('reset').hidden=photo.image===original;
  card.classList.toggle('drag',!!photo.image);
  ranges.forEach(key=>$(key).value=photo[key]);
  draw();
}
function select(n){
  index=n;
  $('step').textContent=n?'1. Выберите фон':'1. Выберите фото';
  $('tip').textContent=n?'Тюльпаны уже на открытке. Можно заменить фон сразу на трёх открытках без торта.':'Сдвиньте фото пальцем, чтобы над тортом осталось место для надписи.';
  $('sliders').hidden=true;$('adjust').setAttribute('aria-expanded','false');
  $('notice').textContent='JPG, 1200 × 1200 пикселей. Фото остаётся на устройстве.';
  document.querySelectorAll('nav button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
  const fields=$('fields');fields.replaceChildren();
  template[n][1].forEach((name,i)=>{
    const label=document.createElement('label'),input=document.createElement('input');
    label.textContent=name;input.type='text';input.value=template[n][2][i];
    input.maxLength=n===2?37:n===3&&i===4?30:i<2?32:55;
    input.oninput=()=>{template[n][2][i]=input.value;draw()};
    label.append(input);fields.append(label);
  });
  sync();
}
function updatePreviews(){
  template.forEach((_,n)=>{
    const thumb=document.querySelectorAll('nav canvas')[n];
    paint(n);thumb.getContext('2d').drawImage(card,0,0,thumb.width,thumb.height);
  });
  sync();
}
template.forEach(([name],n)=>{
  const button=document.createElement('button'),thumb=document.createElement('canvas');
  thumb.width=thumb.height=240;thumb.setAttribute('aria-hidden','true');
  button.append(thumb,name);button.onclick=()=>select(n);document.querySelector('nav').append(button);
});
$('adjust').onclick=()=>{
  $('sliders').hidden=!$('sliders').hidden;
  $('adjust').setAttribute('aria-expanded',String(!$('sliders').hidden));
};
ranges.forEach(key=>$(key).oninput=()=>{current()[key]=+$(key).value;draw()});
$('reset').onclick=()=>{
  photos[+!!index]=index?settings(null):settings(original,9);updatePreviews();
};
$('file').onchange=async event=>{
  const file=event.target.files[0];if(!file)return;
  const group=+!!index, url=URL.createObjectURL(file);
  const next=new Image();next.src=url;$('save').disabled=true;
  try{
    await next.decode();
    photos[group]=settings(next,group?50:34);updatePreviews();
    $('notice').textContent='Перед скачиванием проверьте надпись и края кадра.';
  }catch{
    $('notice').textContent='Не удалось открыть фото. Попробуйте JPG, PNG или WebP.';
  }finally{URL.revokeObjectURL(url);event.target.value='';$('save').disabled=!loaded}
};
let drag;
card.onpointerdown=e=>{
  const p=current();if(!p.image)return;
  card.setPointerCapture(e.pointerId);
  const scale=card.clientWidth*p.zoom/100/Math.min(p.image.width,p.image.height);
  drag={x:e.clientX,y:e.clientY,left:p.left,top:p.top,w:p.image.width*scale-card.clientWidth,h:p.image.height*scale-card.clientWidth};
};
card.onpointermove=e=>{
  if(!drag)return;
  const p=current(),clamp=v=>Math.min(100,Math.max(0,v));
  if(drag.w>1)p.left=clamp(drag.left-100*(e.clientX-drag.x)/drag.w);
  if(drag.h>1)p.top=clamp(drag.top-100*(e.clientY-drag.y)/drag.h);
  sync();
};
card.onlostpointercapture=()=>drag=null;
$('save').onclick=()=>{
  const a=document.createElement('a');
  a.download=template[index][0]+'.jpg';a.href=card.toDataURL('image/jpeg',.97);a.click();
  $('notice').textContent='Если файл не появился в галерее, проверьте папку «Загрузки» в браузере.';
};
$('help').onclick=()=>{$('lesson').showModal();$('lesson').scrollTop=0};
document.querySelectorAll('.copy').forEach(button=>button.onclick=async()=>{
  const prompt=button.previousElementSibling,old=button.textContent;
  try{await navigator.clipboard.writeText(prompt.textContent);button.textContent='Запрос скопирован'}
  catch{window.getSelection().selectAllChildren(prompt);button.textContent='Выделите текст и нажмите «Копировать»'}
  setTimeout(()=>button.textContent=old,3000);
});
select(0);
Promise.all([original.decode(),...['G','C','B'].map(f=>document.fonts.load('60px '+f,'Торт ABC 8'))])
.then(()=>{loaded=true;updatePreviews();$('save').disabled=false})
.catch(()=>{$('notice').textContent='Пример или шрифты не загрузились. Проверьте соединение и обновите страницу.'});
$('review').onclick=()=>card.scrollIntoView({block:'start'});
