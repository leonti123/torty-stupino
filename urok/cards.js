'use strict';
const $ = id => document.getElementById(id);
const card = $('card'), ctx = card.getContext('2d',{willReadFrequently:true});
const template = [
  ['Торт', ['Заголовок','Подпись'], ['Торт на юбилей','Со свежей клубникой']],
  ['Праздник',['Заголовок','Праздник','Подпись'],['Торты','на 8 Марта','Подарите любимым сладкое настроение!']],
  ['Детали',['Первая строка','Вторая строка','Третья строка','Четвёртая строка'],['Нежный крем','Любимая начинка','Цветочный декор','Подарок к 8 Марта']],
  ['Заказы',['Заголовок','Дата или повод','Уточнение','Как заказать','Контакт'],['Принимаю заказы','к 8 Марта','Количество мест ограничено','Напишите мне в сообщения группы или звоните\n8985-816-35-53','tortystupino.ru']]
];
// The call to action and the site stay on the order card. Edits are kept on the device.
const contacts=3,pinned=i=>index===contacts&&i>2;
const keep={
  read(){try{return JSON.parse(localStorage.getItem('urok-contacts'))||[]}catch{return []}},
  write(lines){try{lines?localStorage.setItem('urok-contacts',JSON.stringify(lines)):localStorage.removeItem('urok-contacts')}catch{}}
};
const defaults=template.map(t=>t[2].slice()),undo=[];
keep.read().slice(0,2).forEach((s,i)=>{if(typeof s==='string'&&s.trim())template[contacts][2][3+i]=s});
let editPinned=false;
const load=src=>Object.assign(new Image(),{src});
const original=load('../img/g01.jpg'), berry=load('assets/berry.png'), flowers=load('assets/flowers.jpg');
const settings=image=>({image,zoom:100,top:50,left:50,light:85,glow:85});
// The untouched photo may be smaller than the card. A tall one starts whole,
// below the title, instead of being cropped to a square.
const whole=image=>100*Math.min(image.width,image.height)/Math.max(image.width,image.height);
const least=image=>Math.floor(whole(image)*.6);
const rawSettings=image=>({...settings(image),...(image.height>image.width*1.15?{zoom:Math.round(whole(image)*.8),top:100}:{top:34})});
const example=()=>({...settings(original),cut:{image:berry,x:108,y:255,w:517.5,h:705}});
let photo=example(),custom=settings(null),theme='spring',plain=false;
let index=0,loaded=false,busy=false,worker,task=0;
const isolated=()=>!plain&&photo.cut;
const current=()=>index?custom:plain?(photo.raw??=rawSettings(photo.image)):photo;
const fixed=()=>!index&&isolated()&&photo.locked;
const ranges=['zoom','top','left','light'];
// The cake card has its own light strip, so other cards never change it.
const strip=()=>!index&&!plain&&theme==='custom'&&!!custom.image;
const getRange=key=>key==='light'&&strip()?custom.glow:current()[key];
function setRange(key,value){
  if(key==='light'&&strip())custom.glow=value;
  else current()[key]=value;
}
const showRanges=()=>ranges.forEach(key=>$(key).value=getRange(key));
// Keep independent, bounded pixel buffers when Android suspends the tab
// for a file picker. Neither layer depends on a revoked blob URL or a GPU bitmap.
function copyImage(source){
  const k=Math.min(1,2048/Math.max(source.width,source.height));
  const result=layer(Math.max(1,Math.round(source.width*k)),Math.max(1,Math.round(source.height*k)));
  const c=result.getContext('2d',{willReadFrequently:true});
  c.imageSmoothingQuality='high';
  c.drawImage(source,0,0,result.width,result.height);
  return result;
}
const pi=Math.PI,gold='#ac7133';
let ink,lightText,boost;
const inks=template.map(()=>'');
const layer=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
const samples=layer(12,12).getContext('2d',{willReadFrequently:true});
function darkPhoto(cake){
  // Sample just the part of the unshaded background behind the lettering.
  samples.drawImage(card,200,30,800,cake?310:1120,0,0,12,12);
  const px=samples.getImageData(0,0,12,12).data;
  let sum=0;
  for(let i=0;i<px.length;i+=4)sum+=px[i]*.299+px[i+1]*.587+px[i+2]*.114;
  return sum<135*144;
}
function chooseInk(n,dark){
  boost=!!inks[n]||theme==='custom'||(!n&&plain);
  ink=inks[n]||(dark?'#fff5dc':'#560a22');
  const rgb=parseInt(ink.slice(1),16);
  lightText=(rgb>>16)*.299+((rgb>>8)&255)*.587+(rgb&255)*.114>=145;
}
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
// Small lines use the bold cut (T), the script face has none and is outlined.
const type=(size,face)=>face==='G'?`700 ${size}px T, G, sans-serif`:`${size}px ${face}, G, sans-serif`;
// Wrap each paragraph independently. Keep the type size until all the
// available vertical space, including the gaps between blocks, is used.
function paragraph(text,size,face,width){
  ctx.font=type(size,face);
  const fits=s=>ctx.measureText(s).width<=width;
  const rows=[];
  for(const part of text.split('\n')){
    const start=rows.length;
    let row='';
    for(const word of part.trim().split(/\s+/)){
      if(row&&fits(row+' '+word)){row+=' '+word;continue}
      if(row)rows.push(row);
      row=word;
      if(!fits(word)){
        row='';
        for(const letter of word){
          if(row&&!fits(row+letter)){rows.push(row);row=''}
          row+=letter;
        }
      }
    }
    rows.push(row);
    for(let i=rows.length-1;i>start;i--){
      const words=rows[i-1].split(' '),last=words.at(-1);
      if(words.length>1&&last.length<=2&&fits(last+' '+rows[i])){
        rows[i-1]=words.slice(0,-1).join(' ');
        rows[i]=last+' '+rows[i];
      }
    }
  }
  const step=size*(face==='B'?1.48:face==='C'?1.06:1.19);
  return {rows,size,face,step,height:step*rows.length};
}
function write(block,x,y,color=ink,align='center'){
  const {size,face,step,rows}=block;
  ctx.font=type(size,face);
  ctx.fillStyle=ctx.strokeStyle=color;
  ctx.lineWidth=size*(face==='B'?.034:.012);ctx.lineJoin='round';
  ctx.textAlign=align;ctx.textBaseline='alphabetic';
  const m=ctx.measureText('Торт Радость 8');
  const first=y-(rows.length-1)*step/2+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
  // Keep the lettering visible across high-contrast photo details.
  if(color===ink&&boost&&(lightText||face!=='C'||theme==='berry')){
    ctx.save();
    if(lightText){
      ctx.strokeStyle='#29061788';ctx.lineWidth=size*.065;
      rows.forEach((s,i)=>ctx.strokeText(s,x,first+i*step));
    }
    ctx.shadowColor=lightText?'#290617':'#fff6ec';ctx.shadowBlur=size*.26;
    for(let k=0;k<2;k++)rows.forEach((s,i)=>ctx.fillText(s,x,first+i*step));
    ctx.restore();
  }
  rows.forEach((s,i)=>{
    if(face!=='G')ctx.strokeText(s,x,first+i*step);
    ctx.fillText(s,x,first+i*step);
  });
}
function layout(parts,room,gap){
  let scale=1,blocks,total;
  do{
    blocks=parts.flatMap(([text,size,face,width,min=0,pad=0],i)=>{
      if(!text)return [];
      if(text===true)return [{i,heart:true,height:size}];
      const b=paragraph(text,size*scale,face,width);
      return [{...b,i,height:Math.max(min,b.height+pad)}];
    });
    total=blocks.reduce((h,b)=>h+b.height,0)+gap*Math.max(0,blocks.length-1);
    if(total<=room)break;
    scale*=Math.min(.96,Math.sqrt(room/total));
  }while(scale>1e-6);
  return {blocks,total,gap,scale};
}
function stack(plan,center,extra,render){
  const {blocks,total,gap}=plan;
  let y=center-(total+extra*Math.max(0,blocks.length-1))/2;
  blocks.forEach(b=>{
    render(b,y+b.height/2);
    y+=b.height+gap+extra;
  });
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
  const x=(1200-w)*left/100,y=(1200-h)*top/100;
  ctx.fillStyle='#ffede5';ctx.fillRect(0,0,1200,1200);
  if(w>1199&&h>1199){ctx.drawImage(image,x,y,w,h);return}
  // Free margins continue the photo softly, its border melts into them.
  const soft=haze(image),n=soft.height;
  ctx.drawImage(soft,0,y,1200,h);
  if(y>0)ctx.drawImage(soft,0,0,n,1,0,0,1200,y+1);
  if(y+h<1200)ctx.drawImage(soft,0,n-1,n,1,0,y+h-1,1200,1201-y-h);
  const sheet=layer(1200,1200),g=sheet.getContext('2d');
  g.imageSmoothingQuality='high';g.drawImage(image,x,y,w,h);
  g.globalCompositeOperation='destination-in';
  const melt=(x1,y1,x2,y2,size)=>{
    const fade=g.createLinearGradient(x1,y1,x2,y2),edge=Math.min(.3,70/size);
    fade.addColorStop(0,'transparent');fade.addColorStop(edge,'black');
    fade.addColorStop(1-edge,'black');fade.addColorStop(1,'transparent');
    g.fillStyle=fade;g.fillRect(0,0,1200,1200);
  };
  if(w<1199)melt(x,0,x+w,0,w);
  if(h<1199){
    // A side lying on the card border stays sharp.
    melt(0,y-(y<1?70:0),0,y+h+(y+h>1199?70:0),h);
  }
  ctx.drawImage(sheet,0,0);
}
const hazes=new WeakMap();
function haze(image){
  let soft=hazes.get(image);
  if(soft)return soft;
  // Stretch the outer strips of the photo, so the cake is not repeated.
  const small=layer(48,48),s=small.getContext('2d'),W=image.width,H=image.height,e=Math.max(1,W*.05);
  s.imageSmoothingQuality='high';
  s.drawImage(image,0,0,e,H,0,0,24,48);s.drawImage(image,W-e,0,e,H,24,0,24,48);
  soft=small;
  for(const size of [24,10,20,40,100,400]){
    const next=layer(size,size),n=next.getContext('2d');
    n.imageSmoothingQuality='high';n.drawImage(soft,0,0,size,size);soft=next;
  }
  hazes.set(image,soft);
  return soft;
}
function backdrop(n,offset=0){
  const raw=!n&&plain;
  if(raw||theme==='custom'){
    const source=raw?(photo.raw??=rawSettings(photo.image)):custom;
    cover(source);
    chooseInk(n,!inks[n]&&darkPhoto(!n));
    ctx.save();ctx.globalAlpha=(n||raw?source.light:source.glow)/100;
    const fade=540+offset;
    const shade=lightText?'#260513':'#fff3eb';
    if(n&&lightText){
      // Keep the frame of the uploaded image bright, shade the lettering area.
      const veil=ctx.createRadialGradient(600,600,300,600,600,690);
      veil.addColorStop(0,'#26051370');veil.addColorStop(.42,'#26051362');veil.addColorStop(1,'#26051300');
      ctx.fillStyle=veil;
    }else if(n)ctx.fillStyle='#fff4e8bf';
    else ctx.fillStyle=gradient(0,0,0,fade,[shade,shade+'fa',shade+'d9',shade+'00']);
    ctx.fillRect(0,0,1200,n?1200:fade);ctx.restore();
  }else{
    chooseInk(n,theme==='berry');
    background(theme,!n);
  }
  if(n||raw||!photo.cut)return;
  const box=photo.cut;
  const scale=Math.min(1030/box.w,(754-offset)/box.h)*photo.zoom/100;
  const w=box.w*scale,h=box.h*scale;
  const cx=600+(photo.left-50)*11,cy=763+offset/2+(photo.top-50)*11;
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
function paint(n=index){
  const [a,b,c,d,e]=template[n][2].map(s=>s.trim());
  let plan;
  if(n===0){
    plan=layout([[a,108,'C',955],[b,74,'B',980]],photo.locked?310+photo.offset:530,10);
    if(!photo.locked)photo.offset=Math.max(0,plan.total-310);
    backdrop(n,photo.offset);
    stack(plan,Math.max(169,plan.total/2+21),0,(block,y)=>write(block,600,y));
    if(plan.total&&plan.total<250)heart(600,331);
    return plan.scale;
  }
  backdrop(n);
  ctx.save();
  if(theme!=='spring')ctx.translate(-98,0);
  if(n===1){
    plan=layout([[a,166,'C',822],[b,108,'B',838],[true,54],[c,54,'G',771]],1040,24);
    stack(plan,593,Math.min(49,(1040-plan.total)/3),(block,y)=>{
      if(block.heart)heart(704,y);
      else write(block,704,y);
    });
  }else if(n===2){
    const paths=['M0 26C-82 -30 -13 -50 0 -15C16 -50 80 -30 0 26Z','M-30 22H30V-9L-30 5ZM-30 5L8 -26L30 -9M-30 14L30 5','M0 29V-4M0 17Q-30 18 -29 -5Q-4 -3 0 17M0 8Q27 8 28 -17Q1 -10 0 8M0 -3Q-19 -18 0 -33Q19 -18 0 -3','M-26 -1V28H26V-1M-31 -14H31V-1H-31ZM0 -14V28M0 -14C-41 -13 -17 -51 0 -14C39 -13 18 -51 0 -14'];
    plan=layout([a,b,c,d].map(s=>[s,55,'G',608,152]),908,20);
    heart(690,135);
    stack(plan,647,Math.min(46,(908-plan.total)/3),(block,y)=>{
      ctx.save();ctx.translate(413,y);
      ctx.beginPath();ctx.arc(0,0,72,0,2*pi);ctx.fillStyle='#97183b';ctx.fill();
      stroke(paths[block.i],'#fff3e6',4);ctx.restore();
      write(block,525,y,ink,'left');
    });
  }else{
    plan=layout([[a,94,'C',831],[b,108,'B',812],[c,49,'G',683,145,48],
      [d,45,'G',730],[e,61,'G',735]],924,22);
    heart(698,124);
    stack(plan,648,Math.min(44,(924-plan.total)/4),(block,y)=>{
      if(block.i===2){
        ctx.beginPath();ctx.roundRect(304,y-block.height/2,798,block.height,75);
        ctx.fillStyle=inks[n]?(lightText?'#560a22':'#fff4e8'):'#97183b';ctx.fill();
      }
      write(block,703,y,block.i===2&&!inks[n]?'#fff7ef':ink);
    });
  }
  ctx.restore();
  return plan.scale;
}
function draw(){
  if(!loaded)return;
  const scale=paint();
  $('shadeTitle').textContent=lightText?'Тёмный фон под текстом':'Светлый фон под текстом';
  inkButtons.forEach(b=>pressed(b,b.dataset.ink===inks[index]));
  $('ownInk').closest('label').classList.toggle('chosen',!inkButtons.some(b=>b.dataset.ink===inks[index]));
  $('ownInk').value=ink;
  $('fit').hidden=scale>=1;
  const thumb=document.querySelectorAll('nav canvas')[index];
  thumb.getContext('2d').drawImage(card,0,0,thumb.width,thumb.height);
  card.setAttribute('aria-label',template[index][2].join(' · '));
}
const inkButtons=[...document.querySelectorAll('[data-ink]')];
function setInk(color){
  inks[index]=color;$('notice').textContent='';draw();
}
inkButtons.forEach(b=>b.onclick=()=>setInk(b.dataset.ink));
$('ownInk').oninput=e=>setInk(e.target.value);
$('allInk').onclick=()=>{
  inks.fill(inks[index]);updatePreviews();
  $('notice').textContent=inks[index]?'Цвет применён ко всей серии.':'Автоподбор включён для всей серии.';
};
const buttons=[...document.querySelectorAll('[data-bg]')];
const pressed=(button,active)=>button.setAttribute('aria-pressed',String(active));
function sync(){
  const p=current(),canMove=!busy&&!fixed()&&(!index||theme==='custom');
  $('choose').textContent=index?'Выбрать свой фон':'Выбрать фото торта';
  $('options').hidden=!!index&&theme!=='custom';
  const canTune=canMove||(!busy&&strip());
  $('adjust').hidden=!canTune;
  $('sliders').hidden=!canTune||$('adjust').getAttribute('aria-expanded')!=='true';
  $('reset').hidden=!index&&photo.image===original&&plain===false&&photo.zoom===100&&photo.cut?.image===berry;
  $('cutTools').hidden=!!index||busy;
  $('reuse').hidden=!custom.image||((index||!plain)&&theme==='custom');
  $('lockLabel').hidden=!isolated()&&!photo.locked;
  $('lock').checked=!!photo.locked;
  $('retouch').disabled=!!photo.locked;
  $('lightLabel').hidden=!index&&!plain&&!strip();
  for(const key of ['zoom','top','left'])$(key).parentElement.hidden=!canMove;
  $('zoom').min=index?100:isolated()?45:least(p.image);
  card.classList.toggle('drag',canMove);
  buttons[0].hidden=!!index;
  const bg=!index&&plain?'original':theme;
  buttons.forEach(el=>pressed(el,el.dataset.bg===bg));
  $('backTitle').textContent=index?'Фон для серии':'Выберите фон';
  $('info').textContent=busy?'Отделяю торт от фона, это займёт до минуты. При первом запуске нужно загрузить около 15 МБ.':
    index?'Фон общий для серии. Текст у каждой открытки свой.':
    plain?'Размер фото меняется в «Настроить фото». Чтобы вырезать торт, выберите фон или обведите его вручную.':
    fixed()?'Торт закреплён. Меняйте фон кнопкой «Свой». Снимите отметку для правки контура.':
    'Двигайте торт пальцем. Для замены фона нажмите «Свой».';
  $('save').disabled=!loaded||busy;
  showRanges();
  draw();
}
function editText(on){
  pressed($('textTab'),on);pressed($('photoTab'),!on);
  $('textPanel').hidden=!on;$('photoPanel').hidden=on;
  if(on)document.querySelector('.inks').after($('lightLabel'));
  else $('sliders').append($('lightLabel'));
  document.querySelector('.scroll').scrollTop=0;
}
$('photoTab').onclick=()=>editText(false);
$('next').onclick=$('textTab').onclick=()=>editText(true);
function fields(){
  const panel=$('fields');panel.replaceChildren();
  const lines=template[index][2];
  template[index][1].forEach((name,i)=>{
    if(pinned(i)&&!editPinned)return;
    const label=document.createElement('label'),input=document.createElement('textarea');
    label.textContent=name;
    input.rows=2;
    input.value=template[index][2][i];
    input.oninput=()=>{
      template[index][2][i]=input.value;
      if(pinned(i))keep.write(lines.slice(3));
      $('notice').textContent='';
      draw();requestAnimationFrame(revealField);
    };
    label.append(input);panel.append(label);
  });
  const box=$('pinned');box.replaceChildren();box.hidden=index!==contacts;
  if(box.hidden)return;
  const note=document.createElement('p'),row=document.createElement('div');
  const action=(text,run)=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=text;button.onclick=()=>{run();fields();draw()};row.append(button);
  };
  row.className='inline';
  if(editPinned){
    note.textContent='Новый текст сохранится на этом устройстве.';
    action('Закончить',()=>editPinned=false);
    action('Вернуть прежние строки',()=>{lines.splice(3,2,...defaults[contacts].slice(3));keep.write()});
  }else{
    const text=document.createElement('div');
    note.textContent='Всегда на открытке';
    text.className='lines';text.textContent=lines.slice(3).filter(s=>s.trim()).join('\n');
    box.append(note,text);
    action('Изменить',()=>editPinned=true);
  }
  if(editPinned)box.append(note);
  box.append(row);
}
// Leaving a field changes the layout on phones. Hold the focus until the click,
// otherwise the button moves away from under the finger.
for(const id of ['pinned','clear','undo']){
  $(id).addEventListener('mousedown',e=>e.preventDefault());
  $(id).addEventListener('click',()=>document.activeElement?.blur(),true);
}
function select(n){
  index=n;editPinned=false;
  $('sliders').hidden=true;$('adjust').setAttribute('aria-expanded','false');
  $('notice').textContent='';
  document.querySelectorAll('nav button').forEach((el,i)=>pressed(el,i===index));
  fields();sync();editText(false);
}
$('clear').onclick=()=>{undo[index]=template[index][2].slice();template[index][2]=template[index][2].map((s,i)=>pinned(i)?s:'');fields();draw()};
$('undo').onclick=()=>{template[index][2]=(undo[index]||defaults[index]).map((s,i)=>pinned(i)?template[index][2][i]:s);undo[index]=null;fields();draw()};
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
ranges.forEach(key=>$(key).oninput=()=>{setRange(key,+$(key).value);draw()});
function cancel(){
  task++;worker?.terminate();worker=null;busy=false;
}
$('lock').onchange=()=>{
  photo.locked=$('lock').checked;
  drag=null;sync();
};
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
  if(name==='original'){plain=true;updatePreviews();return}
  if(!photo.cut){
    const id=task;
    busy=true;sync();
    let timer;
    try{
      const bitmap=await createImageBitmap(photo.image);
      if(id!==task){bitmap.close();return}
      worker=new Worker('worker.js?v=6');
      const result=new Promise((ok,fail)=>{
        worker.onmessage=e=>e.data.error?fail():ok(e.data);
        worker.onerror=fail;
        timer=setTimeout(fail,150000);
      });
      worker.postMessage(bitmap,[bitmap]);
      const cut=await result;
      if(id!==task)return;
      const {pixels,...box}=cut;
      const image=layer(pixels.width,pixels.height);
      image.getContext('2d',{willReadFrequently:true}).putImageData(pixels,0,0);
      photo.cut={...box,image};
    }catch{
      if(id!==task)return;
      theme=name;plain=true;
      $('notice').textContent='Не удалось отделить торт автоматически. Нажмите «Контур и кисть» и отметьте края вручную.';
      return;
    }finally{
      clearTimeout(timer);
      if(id===task){cancel();sync()}
    }
  }
  theme=name;plain=false;updatePreviews();
}
$('reuse').onclick=()=>setBackground('custom');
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
    if(background){
      custom=settings(copyImage(im));
      await setBackground('custom');
    }
    else{
      const keepBackground=!plain&&theme==='custom';
      photo=settings(copyImage(im));photo.raw=rawSettings(photo.image);
      plain=true;setIcon(photo.image);
      if(keepBackground)await setBackground('custom');
      else updatePreviews();
    }
  }catch{
    if(id===task)$('notice').textContent='Не удалось прочитать файл. Выберите JPG, PNG или WebP.';
  }finally{URL.revokeObjectURL(url);sync()}
}
$('file').onchange=e=>pick(e.target,!!index);
$('own').onchange=e=>pick(e.target,true);
let drag;
card.onpointerdown=e=>{
  const p=current();if(fixed()||busy||!p.image||(index&&theme!=='custom'))return;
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
    if(Math.abs(drag.w)>1)p.left=clamp(drag.left-100*dx/drag.w);
    if(Math.abs(drag.h)>1)p.top=clamp(drag.top-100*dy/drag.h);
  }
  showRanges();draw();
};
card.onlostpointercapture=()=>drag=null;
const mask=$('mask'),g=mask.getContext('2d',{willReadFrequently:true});
let mode,painting=false,points=[],strokes=[];
function trace(){
  const path=$('path');
  path.setAttribute('viewBox','0 0 '+mask.width+' '+mask.height);
  const k=mask.width/350;
  const line=points.length>2?Mask.curve(points,3*k):points;
  const shape=line.map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ');
  path.innerHTML='<polygon points="'+shape+'" stroke="#fff" stroke-width="'+4*k+'" fill="none"/>'+
    '<polygon points="'+shape+'" stroke="#9c1641" stroke-width="'+2*k+'" fill="none"/>'+
    points.filter(p=>p.dot).map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+4*k+'" fill="#9c1641" stroke="white" stroke-width="'+k+'"/>').join('');
  $('backPoint').disabled=!points.length;
  $('crop').disabled=points.length<3;
  $('apply').disabled=(mode==='outline'&&!photo.cut&&!points.length)||(points.length>0&&points.length<3);
  $('erase').disabled=$('restore').disabled=!!points.length;
}
function tool(name){
  mode=name;points=[];strokes=[];trace();
  for(const id of ['outline','erase','restore'])pressed($(id),name===id);
  $('guide').textContent=name==='outline'?
    'Обведите торт пальцем или мышкой, можно ставить точки. Ведите примерно по краю, линия сама прижмётся к торту.':
    name==='erase'?'Проведите по лишним участкам. Бледный фон на открытку не попадёт.':
    'Проведите по бледным участкам, чтобы вернуть пропущенные детали.';
  $('outlineTools').hidden=name!=='outline';
  $('brushSize').hidden=name==='outline';
  $('work').classList.toggle('tracing',name==='outline');
}
for(const id of ['erase','restore','outline'])$(id).onclick=()=>tool(id);
$('backPoint').onclick=()=>{points.length=strokes.pop()||0;trace()};
// The rough line becomes smooth and moves to the nearest photo edge.
function outline(){
  if(!$('snap').checked)return Mask.curve(points,mask.width/500);
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys),1);
  const k=Math.min(1,640/span),w=Math.round(mask.width*k),h=Math.round(mask.height*k);
  const view=layer(w,h).getContext('2d',{willReadFrequently:true});
  view.imageSmoothingQuality='high';view.drawImage(photo.image,0,0,w,h);
  let line=Mask.curve(points.map(p=>({x:p.x*k,y:p.y*k})),2);
  if(points.some(p=>!p.dot))line=Mask.smooth(line,9);
  return Mask.snap(line,view.getImageData(0,0,w,h).data,w,h,36).map(p=>({x:p.x/k,y:p.y/k}));
}
function crop(){
  if(points.length<3)return;
  g.clearRect(0,0,mask.width,mask.height);
  g.save();g.beginPath();
  outline().forEach(({x,y})=>g.lineTo(x,y));
  g.closePath();g.clip();g.drawImage(photo.image,0,0,mask.width,mask.height);
  g.restore();tool('restore');
}
$('crop').onclick=crop;
function resetBrush(){
  const wide=Math.min(1100,photo.image.width),originalView=layer(wide,Math.round(wide*photo.image.height/photo.image.width));
  originalView.getContext('2d').drawImage(photo.image,0,0,originalView.width,originalView.height);
  $('work').style.setProperty('--source','url('+originalView.toDataURL('image/jpeg')+')');
  const source=photo.cut?.image||photo.image;
  mask.width=source.width;mask.height=source.height;
  g.drawImage(source,0,0);
  tool(photo.cut?'restore':'outline');
}
$('retouch').onclick=()=>{resetBrush();$('brush').showModal()};
$('again').onclick=resetBrush;
$('cancel').onclick=()=>$('brush').close();
$('apply').onclick=()=>{
  crop();
  const preview=layer(300,300),px=preview.getContext('2d');
  px.drawImage(mask,0,0,300,300);
  const rgba=px.getImageData(0,0,300,300).data;
  let l=300,t=300,r=0,b=0;
  for(let i=0;i<90000;i++)if(rgba[4*i+3]>100){
    const x=i%300,y=Math.floor(i/300);
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
  }
  if(r<=l||b<=t){
    $('guide').textContent='Выделите торт заново или верните часть фото кистью.';
    return;
  }
  const k=mask.width/300,j=mask.height/300;
  photo.cut={image:copyImage(mask),x:l*k,y:t*j,w:(r-l+1)*k,h:(b-t+1)*j};
  $('brush').close();$('notice').textContent='';
  setBackground(theme);
};
function strokeMask(e){
  const r=mask.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*mask.width,y=(e.clientY-r.top)/r.height*mask.height;
  if(mode==='outline'){
    const last=points.at(-1),first=painting===true;
    if(!first&&last&&Math.hypot(x-last.x,y-last.y)<mask.width*.03)return;
    if(first){if(last&&Math.hypot(x-last.x,y-last.y)<mask.width*.01)return;strokes.push(points.length)}
    points.push({x,y,dot:first});painting={x,y};trace();return;
  }
  const radius=Math.min(mask.width,mask.height)*$('size').value/200;
  const from=painting===true?{x,y}:painting;
  const steps=Math.max(1,Math.ceil(Math.hypot(x-from.x,y-from.y)/(radius*.4)));
  g.save();g.beginPath();
  for(let i=1;i<=steps;i++){
    const u=from.x+(x-from.x)*i/steps,v=from.y+(y-from.y)*i/steps;
    g.moveTo(u+radius,v);g.arc(u,v,radius,0,2*pi);
  }
  g.clip();
  if(mode==='erase')g.clearRect(0,0,mask.width,mask.height);
  else g.drawImage(photo.image,0,0,mask.width,mask.height);
  g.restore();painting={x,y};
}
mask.onpointerdown=e=>{
  if(!e.isPrimary)return;
  mask.setPointerCapture(e.pointerId);painting=true;strokeMask(e);
};
mask.onpointermove=e=>{if(painting)strokeMask(e)};
mask.onlostpointercapture=()=>painting=false;
$('watch').onclick=()=>{$('movie').showModal();$('video').play().catch(()=>{})};
$('movie').onclose=()=>$('video').pause();
$('finish').onpointerdown=e=>{e.preventDefault();document.activeElement?.blur()};
$('finish').onclick=()=>document.activeElement?.blur();
function revealField(){
  const field=document.activeElement;
  if(!$('fields').contains(field)||innerWidth>850)return;
  const container=document.querySelector('.scroll');
  const box=field.getBoundingClientRect(),view=container.getBoundingClientRect();
  if(box.bottom>view.bottom-10)container.scrollTop+=box.bottom-view.bottom+10;
  else if(box.top<view.top+8)container.scrollTop+=box.top-view.top-8;
}
function viewport(){
  const v=window.visualViewport;
  document.documentElement.style.setProperty('--vh',(v?.height||innerHeight)+'px');
  document.documentElement.style.setProperty('--dy',(v?.offsetTop||0)+'px');
  if(document.body.classList.contains('typing'))requestAnimationFrame(revealField);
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
card.addEventListener('contextrestored',draw);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestAnimationFrame(draw)});
select(0);
Promise.all([original.decode(),berry.decode(),flowers.decode(),...['60px G','60px C','60px B','700 60px T'].map(f=>document.fonts.load(f,'Торт ABC 8'))])
.then(()=>{loaded=true;setIcon(original);updatePreviews()})
.catch(()=>{$('notice').textContent='Пример или шрифты не загрузились. Проверьте соединение и обновите страницу.'});
