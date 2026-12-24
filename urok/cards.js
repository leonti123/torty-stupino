'use strict';
const $ = id => document.getElementById(id);
const card = $('card'), ctx = card.getContext('2d');
const template = [
  ['Торт', ['Заголовок','Подпись'], ['Торт на юбилей','Со свежей клубникой']],
  ['Праздник',['Заголовок','Праздник','Подпись'],['Торты','на 8 Марта','Подарите любимым сладкое настроение!']],
  ['Детали',['Первая строка','Вторая строка','Третья строка','Четвёртая строка'],['Нежный крем','Любимая начинка','Цветочный декор','Подарок к 8 Марта']],
  ['Заказы',['Заголовок','Дата или повод','Уточнение','Как заказать','Контакт'],['Принимаю заказы','к 8 Марта','Количество мест ограничено','Напишите мне в сообщения','tortystupino.ru']]
];
const defaults=template.map(t=>t[2].slice()),undo=[];
const load=src=>Object.assign(new Image(),{src});
const original=load('../img/g01.jpg'), berry=load('assets/berry.png'), flowers=load('assets/flowers.jpg');
const settings=image=>({image,zoom:100,top:50,left:50,light:85});
const example=()=>({...settings(original),cut:{image:berry,x:108,y:255,w:517.5,h:705}});
let photo=example(),custom=settings(null),theme='spring',plain=false;
let index=0,loaded=false,busy=false,worker,task=0;
const isolated=()=>!plain&&photo.cut;
const current=()=>index?custom:photo;
const ranges=['zoom','top','left','light'];
const pi=Math.PI,gold='#ac7133';
let ink;
const layer=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
function gradient(x1,y1,x2,y2,colors){
  const g=ctx.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function stroke(d,color,width){
  ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle=color;ctx.stroke(new Path2D(d));
}
function lights(){
  for(const [x,y,r] of [[56,93,43],[172,230,31],[100,310,47],[1147,146,58],[1126,292,27],[1072,65,21],[70,426,24],[1026,210,12],[275,58,18],[227,127,11]]){
    const glow=ctx.createRadialGradient(x,y,0,x,y,2.4*r);
    glow.addColorStop(0,'#fffef2ee');glow.addColorStop(.38,'#fffde7a8');glow.addColorStop(.45,'#ffd27a5c');glow.addColorStop(1,'#ffb64f00');
    ctx.fillStyle=glow;ctx.fillRect(x-3*r,y-3*r,6*r,6*r);
  }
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
  if(face==='C'){ctx.lineWidth=fit*.012;ctx.strokeStyle=color;ctx.strokeText(text,x,y)}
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
const patterns={};
function background(style,cake){
  const key=style+cake;
  if(patterns[key])return ctx.drawImage(patterns[key],0,0);
  const dark=style==='berry';
  ctx.fillStyle=gradient(0,0,900,1200,dark?['#440d21','#8d2040','#4c0c22']:
    style==='gold'?['#e1ae79','#fff8e9','#ffefd7','#deb893']:['#f5cdd1','#fff6ed','#ffefe8','#f4cfc5']);
  ctx.fillRect(0,0,1200,1200);
  if(style==='spring'){
    const petals=layer(944,660),g=petals.getContext('2d');
    g.drawImage(flowers,0,0);
    g.globalCompositeOperation='destination-in';
    let grad=g.createLinearGradient(0,0,0,660);
    grad.addColorStop(0,'black');grad.addColorStop(.52,'black');grad.addColorStop(1,'transparent');
    g.fillStyle=grad;g.fillRect(0,0,944,660);
    grad=g.createLinearGradient(0,0,944,0);
    grad.addColorStop(0,'black');grad.addColorStop(.69,'black');grad.addColorStop(1,'transparent');
    g.fillStyle=grad;g.fillRect(0,0,944,660);
    ctx.save();ctx.translate(-35,-48);ctx.rotate(pi/2);ctx.scale(1,-1);
    ctx.drawImage(petals,0,0,cake?748:1150,cake?218:372);
    ctx.restore();
    ctx.save();ctx.translate(1240,1210);ctx.rotate(pi);
    ctx.drawImage(petals,0,0,cake?387:372,cake?234:194);ctx.restore();
    ctx.save();ctx.translate(-97,1220);ctx.scale(1,-1);
    ctx.drawImage(petals,0,0,cake?420:480,440);ctx.restore();
  }
  ctx.globalAlpha=dark ? .5 : .82;lights();
  ctx.save();ctx.translate(1200,1200);ctx.rotate(pi);lights();ctx.restore();ctx.globalAlpha=1;
  if(cake){
    ctx.fillStyle=gradient(0,820,0,1200,['#ffe8cd00',dark?'#db89901f':'#fff6ee7d']);
    ctx.fillRect(0,820,1200,380);
  }
  patterns[key]=layer(1200,1200);
  patterns[key].getContext('2d').drawImage(card,0,0);
}
function cover(p){
  const {image,zoom,top,left}=p;
  const scale=Math.max(1200/image.width,1200/image.height)*zoom/100;
  const w=image.width*scale,h=image.height*scale;
  ctx.fillStyle='#ffede5';ctx.fillRect(0,0,1200,1200);
  ctx.drawImage(image,(1200-w)*left/100,(1200-h)*top/100,w,h);
}
function backdrop(n){
  const raw=!n&&plain;
  const dark=!raw&&theme==='berry';
  ink=dark?'#fff5dc':'#5f1328';
  if(raw||theme==='custom'){
    const source=raw?photo:custom;
    cover(source);ctx.save();ctx.globalAlpha=source.light/100;
    ctx.fillStyle=n?'#fff4e8bf':gradient(0,0,0,540,['#fff3eb','#fff3ebfa','#fff3ebd9','#fff3eb00']);
    ctx.fillRect(0,0,1200,n?1200:540);ctx.restore();
  }else background(theme,!n);
  if(n||raw||!photo.cut)return;
  const box=photo.cut;
  const scale=Math.min(1030/box.w,754/box.h)*photo.zoom/100;
  const w=box.w*scale,h=box.h*scale;
  const cx=600+(photo.left-50)*11,cy=763+(photo.top-50)*11;
  ctx.save();
  ctx.translate(cx,cy+h*.47);
  ctx.scale(1,.125);
  const shade=ctx.createRadialGradient(0,0,0,0,0,w*.58);
  shade.addColorStop(0,'#2c0f0b9a');shade.addColorStop(.54,'#66271151');shade.addColorStop(1,'#66271100');
  ctx.fillStyle=shade;ctx.fillRect(-w,-w,w*2,w*2);ctx.restore();
  ctx.save();
  ctx.shadowColor='#46151235';ctx.shadowBlur=25;ctx.shadowOffsetY=16;
  ctx.drawImage(box.image,cx-w/2-box.x*scale,cy-h/2-box.y*scale,box.image.width*scale,box.image.height*scale);
  ctx.restore();
}
// Fit at natural word boundaries, respecting deliberate line breaks.
function headline(text,sub){
  const blocks=text.split(/\n+/).filter(Boolean);
  let rows=[],font;
  for(font=117;font>=27;font-=2){
    ctx.font=font+'px C, G';rows=[];
    for(const paragraph of blocks){
      let row='';
      for(const token of paragraph.trim().split(/\s+/)){
        const attempt=row?row+' '+token:token;
        if(row&&ctx.measureText(attempt).width>954){rows.push(row);row=token}
        else row=attempt;
      }
      if(row)rows.push(row);
    }
    if(font*rows.length<=(sub?218:293)&&rows.every(r=>ctx.measureText(r).width<960))break;
  }
  if(rows.length>3&&font*rows.length>205)font=205/rows.length;
  for(let i=1;i<rows.length&&blocks.length===1;i++){
    const parts=rows[i-1].split(' ');
    const last=parts[parts.length-1];
    if(parts.length>1&&last.length<=2&&ctx.measureText(last+' '+rows[i]).width<=954){
      rows[i-1]=parts.slice(0,-1).join(' ');rows[i]=last+' '+rows[i];
    }
  }
  const total=rows.length*font+(sub?110:0);
  const y=178-total/2;
  rows.forEach((s,i)=>line(s,600,y+font*(i+.48),font,'C',955));
  if(sub)line(sub,600,y+font*rows.length+68,74,'B',980);
  if((text||sub)&&total<250)heart(600,331);
}
function paint(n=index){
  const [a,b,c,d,e]=template[n][2].map(s=>s.trim());
  backdrop(n);
  ctx.save();
  if(n&&theme!=='spring'&&theme!=='custom')ctx.translate(-98,0);
  if(n===0){
    headline(a,b);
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
      ctx.beginPath();ctx.arc(0,0,72,0,2*pi);ctx.fillStyle='#97183b';ctx.fill();
      stroke(path,'#fff3e6',4);ctx.restore();
      wrap(s,525,y,55,608,'left');
    });
  }else{
    heart(688,169);
    line(a,703,304,94,'C',831);
    line(b,690,460,121,'B',812);
    if(c){
      ctx.beginPath();ctx.roundRect(304,595,798,161,80);ctx.fillStyle='#97183b';ctx.fill();
      wrap(c,703,677,49,683,'center','#fff7ef');
    }
    wrap(d,727,863,45,730);
    line(e,728,983,61,'G',735);
  }
  ctx.restore();
}
function draw(){
  if(!loaded)return;
  paint();
  const thumb=document.querySelectorAll('nav canvas')[index];
  thumb.getContext('2d').drawImage(card,0,0,thumb.width,thumb.height);
  card.setAttribute('aria-label',template[index][2].join(' · '));
}
const buttons=[...document.querySelectorAll('[data-bg]')];
const pressed=(button,active)=>button.setAttribute('aria-pressed',String(active));
function sync(){
  const p=current(),canMove=!index||theme==='custom';
  $('choose').textContent=index?'Выбрать свой фон':'Выбрать фото торта';
  $('options').hidden=!canMove;
  $('reset').hidden=!index&&photo.image===original&&plain===false&&photo.zoom===100&&photo.cut?.image===berry;
  $('retouch').hidden=!!index||!isolated();
  $('lightLabel').hidden=!index&&!plain;
  $('zoom').min=!index&&isolated()?45:100;
  card.classList.toggle('drag',canMove);
  buttons[0].hidden=!!index;
  const bg=!index&&plain?'original':theme;
  buttons.forEach(el=>pressed(el,el.dataset.bg===bg));
  $('backTitle').textContent=index?'Фон для серии':'Выберите фон';
  $('info').textContent=busy?'Отделяю торт от фона. При первом запуске нужно загрузить около 15 МБ.':
    index?'Фон общий для серии. Текст у каждой открытки свой.':
    plain?'Нажмите «Цветы», чтобы заменить фон. Фото останется на устройстве.':
    'Подвиньте торт пальцем. Проверьте декор и края подложки.';
  $('save').disabled=!loaded||busy;
  ranges.forEach(key=>$(key).value=p[key]);
  draw();
}
function editText(on){
  pressed($('textTab'),on);pressed($('photoTab'),!on);
  $('textPanel').hidden=!on;$('photoPanel').hidden=on;
  document.querySelector('.scroll').scrollTop=0;
}
$('photoTab').onclick=()=>editText(false);
$('next').onclick=$('textTab').onclick=()=>editText(true);
function fields(){
  const panel=$('fields');panel.replaceChildren();
  template[index][1].forEach((name,i)=>{
    const multi=!index&&!i;
    const label=document.createElement('label'),input=document.createElement(multi?'textarea':'input');
    label.textContent=name;
    if(multi)input.rows=2;else input.type='text';
    input.value=template[index][2][i];
    input.oninput=()=>{
      template[index][2][i]=input.value;
      $('notice').textContent=input.value.length>(multi?80:48)?'С длинной надписью буквы станут мельче.':'';
      draw();
    };
    label.append(input);panel.append(label);
  });
}
function select(n){
  index=n;
  $('sliders').hidden=true;$('adjust').setAttribute('aria-expanded','false');
  $('notice').textContent='';
  document.querySelectorAll('nav button').forEach((el,i)=>pressed(el,i===index));
  fields();sync();editText(false);
}
$('clear').onclick=()=>{undo[index]=template[index][2].slice();template[index][2].fill('');fields();draw()};
$('undo').onclick=()=>{template[index][2]=(undo[index]||defaults[index]).slice();undo[index]=null;fields();draw()};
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
function cancel(){
  task++;worker?.terminate();worker=null;busy=false;
}
function center(){
  Object.assign(photo,{zoom:100,top:50,left:50});
}
$('reset').onclick=()=>{
  cancel();if(index){theme='spring';custom=settings(null)}
  else{photo=example();plain=false;setIcon(original)}
  updatePreviews();
};
function setIcon(im){
  if(im===original){buttons[0].firstChild.style.backgroundImage='url(../img/g01.jpg)';return}
  const icon=layer(90,72);
  icon.getContext('2d').drawImage(im,0,0,90,72);
  buttons[0].firstChild.style.backgroundImage='url('+icon.toDataURL()+')';
}
async function setBackground(name){
  if(name==='custom'&&!custom.image)return;
  $('notice').textContent='';
  cancel();
  if(index){theme=name;updatePreviews();return}
  if(name==='original'){plain=true;center();updatePreviews();return}
  if(!photo.cut){
    const id=task;
    busy=true;sync();
    let timer;
    try{
      const bitmap=await createImageBitmap(photo.image);
      if(id!==task){bitmap.close();return}
      worker=new Worker('worker.js?v=2');
      const result=new Promise((ok,fail)=>{
        worker.onmessage=e=>e.data.error?fail():ok(e.data);
        worker.onerror=fail;
        timer=setTimeout(fail,90000);
      });
      worker.postMessage(bitmap,[bitmap]);
      const cut=await result;
      if(id!==task)return;
      photo.cut=cut;
    }catch{
      if(id!==task)return;
      plain=true;
      $('notice').textContent='Не удалось отделить торт. Оставил исходник. Проверьте соединение и попробуйте снова в Chrome или Safari.';
      return;
    }finally{
      clearTimeout(timer);
      if(id===task){cancel();sync()}
    }
  }
  if(plain)center();
  theme=name;plain=false;updatePreviews();
}
buttons.forEach(el=>el.onclick=()=>{
  if(el.dataset.bg==='custom')$('own').click();
  else setBackground(el.dataset.bg);
});
async function pick(input,background){
  const file=input.files[0];if(!file)return;
  input.value='';cancel();
  const id=task,url=URL.createObjectURL(file),im=load(url);
  $('notice').textContent='Открываю фото…';$('save').disabled=true;
  try{
    await im.decode();if(id!==task)return;
    $('notice').textContent='';
    if(background){custom=settings(im);await setBackground('custom')}
    else{
      photo=settings(im);photo.top=34;plain=true;setIcon(im);
      updatePreviews();
    }
  }catch{
    if(id===task)$('notice').textContent='Не удалось прочитать файл. Выберите JPG, PNG или WebP.';
  }finally{URL.revokeObjectURL(url);sync()}
}
$('file').onchange=e=>pick(e.target,!!index);
$('own').onchange=e=>pick(e.target,true);
let drag;
card.onpointerdown=e=>{
  const p=current();if(!p.image||(index&&theme!=='custom'))return;
  card.setPointerCapture(e.pointerId);
  const k=card.clientWidth,scale=k*p.zoom/100/Math.min(p.image.width,p.image.height);
  drag={x:e.clientX,y:e.clientY,left:p.left,top:p.top,w:p.image.width*scale-k,h:p.image.height*scale-k};
};
card.onpointermove=e=>{
  if(!drag)return;
  const p=current(),clamp=v=>Math.min(100,Math.max(0,v));
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!index&&isolated()){
    p.left=clamp(drag.left+dx*1200/11/card.clientWidth);
    p.top=clamp(drag.top+dy*1200/11/card.clientWidth);
  }else{
    if(drag.w>1)p.left=clamp(drag.left-100*dx/drag.w);
    if(drag.h>1)p.top=clamp(drag.top-100*dy/drag.h);
  }
  ranges.forEach(key=>$(key).value=p[key]);draw();
};
card.onlostpointercapture=()=>drag=null;
const mask=$('mask'),g=mask.getContext('2d');
let erasing=false,painting=false;
function tool(on){erasing=on;pressed($('erase'),on);pressed($('restore'),!on)}
$('restore').onclick=()=>tool(false);$('erase').onclick=()=>tool(true);
function resetBrush(){
  const originalView=layer(450,Math.round(450*photo.image.height/photo.image.width));
  originalView.getContext('2d').drawImage(photo.image,0,0,originalView.width,originalView.height);
  $('work').style.setProperty('--source','url('+originalView.toDataURL('image/jpeg')+')');
  const source=photo.cut.image;
  mask.width=source.width;mask.height=source.height;
  g.drawImage(source,0,0);
}
$('retouch').onclick=()=>{resetBrush();tool(false);$('brush').showModal()};
$('again').onclick=resetBrush;
$('cancel').onclick=()=>$('brush').close();
$('apply').onclick=()=>{
  const canvas=layer(mask.width,mask.height);
  canvas.getContext('2d').drawImage(mask,0,0);
  const preview=layer(300,300),px=preview.getContext('2d');
  px.drawImage(canvas,0,0,300,300);
  const rgba=px.getImageData(0,0,300,300).data;
  let l=300,t=300,r=0,b=0;
  for(let i=0;i<90000;i++)if(rgba[4*i+3]>100){
    const x=i%300,y=Math.floor(i/300);
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
  }
  if(r>l&&b>t){
    const k=canvas.width/300,j=canvas.height/300;
    photo.cut={image:canvas,x:l*k,y:t*j,w:(r-l+1)*k,h:(b-t+1)*j};
  }
  $('brush').close();sync();
};
function strokeMask(e){
  const r=mask.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*mask.width,y=(e.clientY-r.top)/r.height*mask.height;
  const radius=Math.min(mask.width,mask.height)*$('size').value/200;
  const from=painting===true?{x,y}:painting;
  const steps=Math.max(1,Math.ceil(Math.hypot(x-from.x,y-from.y)/(radius*.4)));
  g.save();g.beginPath();
  for(let i=1;i<=steps;i++){
    const u=from.x+(x-from.x)*i/steps,v=from.y+(y-from.y)*i/steps;
    g.moveTo(u+radius,v);g.arc(u,v,radius,0,2*pi);
  }
  g.clip();
  if(erasing)g.clearRect(0,0,mask.width,mask.height);
  else g.drawImage(photo.image,0,0,mask.width,mask.height);
  g.restore();painting={x,y};
}
mask.onpointerdown=e=>{mask.setPointerCapture(e.pointerId);painting=true;strokeMask(e)};
mask.onpointermove=e=>{if(painting)strokeMask(e)};
mask.onlostpointercapture=()=>painting=false;
$('watch').onclick=()=>{$('movie').showModal();$('video').play().catch(()=>{})};
$('movie').onclose=()=>$('video').pause();
$('finish').onpointerdown=e=>{e.preventDefault();document.activeElement?.blur()};
$('finish').onclick=()=>document.activeElement?.blur();
function viewport(){
  const v=window.visualViewport;
  document.documentElement.style.setProperty('--vh',(v?.height||innerHeight)+'px');
  document.documentElement.style.setProperty('--dy',(v?.offsetTop||0)+'px');
  if(document.body.classList.contains('typing'))document.activeElement?.scrollIntoView?.({block:'nearest'});
}
window.visualViewport?.addEventListener('resize',viewport);
window.visualViewport?.addEventListener('scroll',viewport);
window.addEventListener('resize',viewport);
$('fields').onfocusin=()=>{document.body.classList.add('typing');requestAnimationFrame(viewport)};
$('fields').onfocusout=()=>setTimeout(()=>{
  if(!$('fields').contains(document.activeElement)){document.body.classList.remove('typing');viewport()}
},140);
viewport();
$('save').onclick=()=>{
  draw();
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
Promise.all([original.decode(),berry.decode(),flowers.decode(),...['G','C','B'].map(f=>document.fonts.load('60px '+f,'Торт ABC 8'))])
.then(()=>{loaded=true;setIcon(original);updatePreviews()})
.catch(()=>{$('notice').textContent='Пример или шрифты не загрузились. Проверьте соединение и обновите страницу.'});
