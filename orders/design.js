export const styles=[
  ['Ягоды','g01 g02 g14','#fff5e1','#bb2043'],
  ['Цветы','g38 g02 g39','#fff9ed','#e9779a'],
  ['Корона','g39 g41 g37','#ffdde8','#d6a049'],
  ['Шоколад','g05 g15 g21','#794537','#321c24'],
  ['Детский','g33 g10 g04','#d6efff','#6484cf'],
  ['Минимализм','g16 g09 g19','#fff9f3','#b87262'],
  ['Свадебный','g39 g20 g40','#fffdf4','#d0b77e'],
  ['С надписью','g30 g32 g17','#ffe3e4','#bc2853']
]
let model
export async function predict(text){
  if(!model){
    model=await fetch('./style-model.json').then(r=>r.json())
    model.index=new Map(model.features.map((g,i)=>[g,i]))
  }
  const scores=styles.map(()=>0)
  for(const w of text.toLowerCase().replaceAll('ё','е').match(/[а-я0-9]+/g)||[]){
    if(['торт','для','на','лет','год','день','рождения','хочу','тортик','цвета','белый','белая','белом','розовом','голубой','розовый','розовая','лавандовый','двухъярусный','трехъярусный','яруса','ярус','три','два'].includes(w))continue
    const word='^'+w,ids=new Set()
    for(let i=0;i<word.length;i++)for(let n=2;n<=4&&i+n<=word.length;n++){
      const id=model.index.get(word.slice(i,i+n))
      if(id!==undefined)ids.add(id)
    }
    if(!ids.size)continue
    const h=model.B.map(()=>0)
    for(const id of ids)model.A[id].forEach((a,j)=>h[j]+=a)
    h.forEach((v,j)=>model.B[j].forEach((b,k)=>scores[k]+=b*Math.tanh(v/Math.sqrt(ids.size))))
  }
  return scores.indexOf(Math.max(...scores))
}
export const palettes={auto:'По стилю',pink:'Пудра',blue:'Голубой',mint:'Фисташка',cream:'Айвори',purple:'Сирень',dark:'Шоколад'}
const bases={pink:'#ffd2df',blue:'#cce9fc',mint:'#d2e7ca',cream:'#fff8e6',purple:'#e5d6ff',dark:'#754238'}
export function sketch(canvas,d,variant){
  const c=canvas.getContext('2d')
  canvas.width=900;canvas.height=960;c.scale(3,3)
  const style=d.style,count=Number(d.tiers),base=bases[d.color]||styles[style][2],accent=styles[style][3]
  function oval(x,y,rx,ry,col,angle=0){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fill()
  }
  function grad(x,w,colors){
    const g=c.createLinearGradient(x-w,0,x+w,0)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    return g
  }
  function bead(x,y,r,col){
    oval(x+1,y+2,r,r,'#50122122')
    oval(x,y,r,r,col)
    oval(x,y,r,r,grad(x,r,['#fff7','#fff0','#24002144']))
    oval(x-r*.32,y-r*.46,r*.25,r*.16,'#fffa',-.5)
  }
  function rose(x,y,r,col){
    for(let i=0;i<3;i++)oval(x+(i-1)*r,y+4,r*.95,r*.35,'#70846a',i===0?.45:-.7)
    for(let j=0;j<14;j++){
      const a=j*2.4,t=r*(1-j/16)
      oval(x+Math.cos(a)*t*.65,y+Math.sin(a)*t*.65,t*.74,t*.5,j%3===0?'#fff1e8':col,a+1.57)
    }
  }
  c.fillStyle=grad(150,150,['#eee4e1','#fff9f4','#f2e7e2']);c.fillRect(0,0,300,320)
  oval(151,267,134,25,'#4e19311c')
  oval(150,261,129,24,'#c7ab90');oval(150,258,129,24,'#fffdf9')
  const h=[0,125,85,62][count]
  for(let i=0;i<count;i++){
    const r=109-i*24,y=258-i*h,ry=r*.17,top=y-h
    const fill=variant===1&&i%2?'#fff6ed':base
    const coat=grad(150,r,['#42142722','#fff3','#fff0','#461d3040'])
    for(const color of [fill,coat]){
      c.fillStyle=color;c.fillRect(150-r,top,2*r,h);c.beginPath()
      c.ellipse(150,y,r,ry,0,0,Math.PI);c.fill()
    }
    oval(150,top,r,ry,fill);oval(150,top,r,ry,'#fff3')
    if(style===3){
      oval(150,top,r,ry,accent)
      for(let j=0;j<15;j++){
        const a=j*Math.PI/14
        oval(150+Math.cos(a)*(r-3),top+Math.sin(a)*ry,3,7+9*Math.sin(j*3.6)**2,accent)
      }
    }
    for(let j=0;j<=32;j++){
      const a=Math.PI*j/32
      bead(150+Math.cos(a)*(r-3),y+Math.sin(a)*ry-3,variant===2?3.7:2.6,style===3?accent:style===2||variant===1?'#d6b170':'#fff9ee')
    }
    if(i===count-1||variant===2){
      const x=150+[0,-.52,.55][variant]*r
      if(style===2&&i===count-1){
        c.fillStyle='#d5a246';c.beginPath();c.moveTo(x-31,top)
        for(let j=0;j<9;j++)c.lineTo(x-34+j*8.5,top-(j%2?17:37))
        c.lineTo(x+31,top);c.fill();oval(x,top,32,5,'#f8cb74')
        for(let j=-2;j<=2;j++)bead(x+17*j,top-37,4,'#fff9e6')
      }else if(style===1||style===6){
        rose(x-15,top-7,18,accent);rose(x+16,top-14,16,'#f2b1ad');rose(x+4,top,12,accent)
      }else if(style===4){
        for(let j=0;j<5;j++)bead(x-24+j*12,top-8-(j%2)*14,12,['#ffbd74','#f08687','#8dd3ad',accent,'#ffe97b'][j])
      }else if(style===0||style===3){
        for(let j=0;j<19;j++){
          const a=j*2.4
          oval(x+Math.cos(a)*29,top-6+Math.sin(a)*7,12,4,'#658446',a)
          bead(x+Math.cos(a)*25,top-8+Math.sin(a)*9,6+j%5,style===3?['#512d21','#ad7061'][j%2]:[accent,'#43466c','#ed413c'][j%3])
        }
      }else{
        for(let j=-2;j<=2;j++)bead(x+j*12,top-4,4+Math.abs(j),j%2?accent:'#fff9f4')
      }
    }
  }
  const label=d.caption?.trim()
  if(label){
    c.font='italic 21px Georgia';c.fillStyle=base==='#754238'||base==='#794537'?'white':'#5f2239'
    c.textAlign='center';c.fillText(label,150,258-h/2+21,177)
  }
}
