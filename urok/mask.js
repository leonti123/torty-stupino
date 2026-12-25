'use strict';
// Pixel helpers shared by the page and the worker. No canvas and no DOM here.
const Mask=(()=>{
  // Squared distance from every pixel to the nearest pixel where test(i) is true.
  function distance(test,w,h){
    const far=1e9,d=new Float32Array(w*h),n=Math.max(w,h);
    const f=new Float32Array(n),v=new Int32Array(n),z=new Float32Array(n+1);
    for(let i=0;i<d.length;i++)d[i]=test(i)?0:far;
    const pass=(start,step,size)=>{
      let k=0;v[0]=0;z[0]=-far;z[1]=far;
      for(let q=0;q<size;q++)f[q]=d[start+q*step];
      for(let q=1;q<size;q++){
        let s;
        do{const p=v[k];s=((f[q]+q*q)-(f[p]+p*p))/(2*q-2*p)}while(s<=z[k]&&--k>=0);
        k++;v[k]=q;z[k]=s;z[k+1]=far;
      }
      k=0;
      for(let q=0;q<size;q++){while(z[k+1]<q)k++;d[start+q*step]=(q-v[k])**2+f[v[k]]}
    };
    for(let x=0;x<w;x++)pass(x,w,h);
    for(let y=0;y<h;y++)pass(y*w,1,w);
    return d;
  }
  // Keep the biggest connected piece of a binary mask.
  function largest(b,w,h){
    const mark=new Int32Array(b.length),stack=new Int32Array(b.length);
    let id=0,best=0,most=0;
    for(let s=0;s<b.length;s++)if(b[s]&&!mark[s]){
      let top=0,count=0;id++;stack[top++]=s;mark[s]=id;
      while(top){
        const i=stack[--top],x=i%w;count++;
        const go=j=>{if(b[j]&&!mark[j]){mark[j]=id;stack[top++]=j}};
        if(x)go(i-1);if(x<w-1)go(i+1);if(i>=w)go(i-w);if(i<b.length-w)go(i+w);
      }
      if(count>most){most=count;best=id}
    }
    return b.map((v,i)=>v&&mark[i]===best?1:0);
  }
  function holes(b,w,h){
    // Background reachable from the frame stays background, the rest is cake.
    const seen=new Uint8Array(b.length),stack=[];
    const go=i=>{if(!b[i]&&!seen[i]){seen[i]=1;stack.push(i)}};
    for(let x=0;x<w;x++){go(x);go(b.length-1-x)}
    for(let y=0;y<h;y++){go(y*w);go(y*w+w-1)}
    while(stack.length){
      const i=stack.pop(),x=i%w;
      if(x)go(i-1);if(x<w-1)go(i+1);if(i>=w)go(i-w);if(i<b.length-w)go(i+w);
    }
    return b.map((v,i)=>v||!seen[i]?1:0);
  }
  // Bridge gaps narrower than 2r and fill what they enclose.
  function closed(b,w,h,r){
    const near=distance(i=>b[i],w,h),wide=holes(Uint8Array.from(near,v=>v<=r*r?1:0),w,h);
    const back=distance(i=>!wide[i],w,h);
    return b.map((v,i)=>v||back[i]>r*r?1:0);
  }
  // The solid part of the cake: rack wires, table edges and loose strips are
  // thinner than 2r and disappear, thin toppers above the cake come back.
  function solid(m,w,h,r,toppers,all=m,tone=null){
    const raw=Uint8Array.from(m,v=>v>.5?1:0);
    const inner=distance(i=>!raw[i],w,h);
    let b=Uint8Array.from(inner,v=>v>r*r?1:0);
    b=largest(b,w,h);
    const near=distance(i=>b[i],w,h);
    b=Uint8Array.from(raw,(v,i)=>v&&near[i]<=(r+1)**2?1:0);
    if(!b.some(Boolean))return raw;
    if(!toppers)return b;
    const box=bounds(b,w,h),inset=(box.r-box.l)*.06,top=new Int32Array(w).fill(-1);
    for(let x=0;x<w;x++)for(let y=0;y<h;y++)if(b[y*w+x]){top[x]=y;break}
    // Faint toppers count when their colour clearly leaves the wall colour.
    const side=body(b,w,h),wide=side.r-side.l;
    const edge=k=>top[Math.round(side.l+wide*k)];
    const rim=Math.max(edge(.05),edge(.95))+(box.b-box.t)*.02;
    let faint=null;
    if(tone){
      const seen=closed(Uint8Array.from(tone,(v,i)=>v>42&&all[i]>.08?1:0),w,h,r*1.3).map((v,i)=>v&&tone[i]>42?1:0);
      // Rack wires are thin, so only parts with some body are taken.
      const depth=distance(i=>!seen[i],w,h),thick=distance(i=>depth[i]>(r*.6)**2,w,h);
      faint=seen.map((v,i)=>v&&thick[i]<=(r*.6+2)**2?1:0);
    }
    const mix=b.map((v,i)=>{
      const x=i%w,y=(i-x)/w;
      if(v||(all[i]>.5&&top[x]>=0&&y<=top[x]&&x>box.l+inset&&x<box.r-inset))return 1;
      return faint&&y<rim&&x>side.l-.18*wide&&x<side.r+.18*wide&&faint[i]?1:0;
    });
    const one=largest(mix,w,h);
    // Wall seen between toppers stays open, small gaps are a part of the decor.
    const full=holes(one,w,h),gap=full.map((v,i)=>v&&!one[i]&&tone&&(i-i%w)/w<rim&&tone[i]<45&&all[i]<.5?1:0);
    const thick=distance(i=>!gap[i],w,h),core=distance(i=>thick[i]>r*r,w,h);
    return full.map((v,i)=>gap[i]&&core[i]<=r*r?0:v);
  }
  // How far each pixel is from the colour of the background around it.
  function contrast(m,rgba,w,h,r){
    let wall=Float32Array.from(m,v=>v<.04?1:0),far;
    // Second pass drops cake parts that the model took for background.
    for(const radius of [2.2*r,1.6*r]){
      const reach=Math.round(radius),part=blur(blur(wall,w,h,reach),w,h,reach);
      far=new Float32Array(w*h);
      for(let c=0;c<3;c++){
        const mean=blur(blur(wall.map((v,i)=>v*rgba[4*i+c]),w,h,reach),w,h,reach);
        for(let i=0;i<far.length;i++)far[i]+=part[i]>.01?(rgba[4*i+c]-mean[i]/part[i])**2:0;
      }
      far=far.map(Math.sqrt);
      wall=wall.map((v,i)=>far[i]<38?v:0);
    }
    return far;
  }
  // Sides of the cake itself, without the board and the decor around it.
  function body(b,w,h){
    const box=bounds(b,w,h),lefts=[],rights=[];
    for(let y=Math.round(box.t+(box.b-box.t)*.5);y<box.t+(box.b-box.t)*.75;y++){
      let l=-1,r=-1;
      for(let x=0;x<w;x++)if(b[y*w+x]){if(l<0)l=x;r=x}
      if(l>=0){lefts.push(l);rights.push(r)}
    }
    const mid=a=>a.sort((x,y)=>x-y)[a.length>>1];
    return {l:mid(lefts),r:mid(rights)};
  }
  function bounds(b,w,h){
    let l=w,t=h,r=-1,d=-1;
    for(let i=0;i<b.length;i++)if(b[i]){
      const x=i%w,y=(i-x)/w;
      if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>d)d=y;
    }
    return {l,t,r,b:d};
  }
  function blur(a,w,h,r){
    const t=new Float32Array(a.length),o=new Float32Array(a.length);
    const line=(src,dst,start,step,size)=>{
      let s=0,n=0;
      for(let q=0;q<Math.min(r,size);q++){s+=src[start+q*step];n++}
      for(let q=0;q<size;q++){
        if(q+r<size){s+=src[start+(q+r)*step];n++}
        if(q-r-1>=0){s-=src[start+(q-r-1)*step];n--}
        dst[start+q*step]=s/n;
      }
    };
    for(let y=0;y<h;y++)line(a,t,y*w,1,w);
    for(let x=0;x<w;x++)line(t,o,x,w,h);
    return o;
  }
  // Colour guided filter: moves the soft model edge onto the real photo edge.
  function guided(rgba,p,w,h,r,eps){
    const n=w*h,I=[0,1,2].map(c=>Float32Array.from({length:n},(_,i)=>rgba[4*i+c]/255));
    const mul=(a,b)=>a.map((v,i)=>v*b[i]),avg=a=>blur(a,w,h,r);
    const mI=I.map(avg),mp=avg(p),ip=I.map(a=>avg(mul(a,p)));
    const S=[[0,0],[0,1],[0,2],[1,1],[1,2],[2,2]].map(([i,j])=>avg(mul(I[i],I[j])));
    const A=[0,1,2].map(()=>new Float32Array(n)),B=new Float32Array(n);
    for(let i=0;i<n;i++){
      const x=mI[0][i],y=mI[1][i],z=mI[2][i];
      const a=S[0][i]-x*x+eps,b=S[1][i]-x*y,c=S[2][i]-x*z,d=S[3][i]-y*y+eps,e=S[4][i]-y*z,f=S[5][i]-z*z+eps;
      const u=ip[0][i]-x*mp[i],v=ip[1][i]-y*mp[i],q=ip[2][i]-z*mp[i];
      const aa=d*f-e*e,bb=c*e-b*f,cc=b*e-c*d,det=a*aa+b*bb+c*cc||1e-12;
      A[0][i]=(aa*u+bb*v+cc*q)/det;
      A[1][i]=(bb*u+(a*f-c*c)*v+(b*c-a*e)*q)/det;
      A[2][i]=(cc*u+(b*c-a*e)*v+(a*d-b*b)*q)/det;
      B[i]=mp[i]-A[0][i]*x-A[1][i]*y-A[2][i]*z;
    }
    const a=A.map(avg),b=avg(B);
    return b.map((v,i)=>v+a[0][i]*I[0][i]+a[1][i]*I[1][i]+a[2][i]*I[2][i]);
  }
  const ramp=(v,a,b)=>Math.min(1,Math.max(0,(v-a)/(b-a)));
  // Black rack wires at the cake rim: long thin dark lines that go on into
  // the background. Berries and lettering end with the cake, so they stay.
  function wires(m,rgba,w,h,unit){
    const inside=distance(i=>m[i]<=.5,w,h),depth=(24*unit)**2;
    const outside=distance(i=>m[i]>.5,w,h),reach=(20*unit)**2;
    const dark=i=>Math.max(rgba[4*i],rgba[4*i+1],rgba[4*i+2])<85;
    const width=distance(i=>!dark(i),w,h);
    const todo=Uint8Array.from(m,(v,i)=>inside[i]<depth&&outside[i]<reach&&dark(i)?1:0);
    const wire=new Uint8Array(m.length);
    for(let s=0;s<todo.length;s++)if(todo[s]){
      const part=[s];let beyond=0,wide=0,l=w,r=0,t=h,b=0;todo[s]=0;
      for(let n=0;n<part.length;n++){
        const i=part[n],x=i%w,y=(i-x)/w;
        wide=Math.max(wide,width[i]);
        if(m[i]<=.5)beyond++;
        else{l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const u=x+dx,v=y+dy,j=v*w+u;
          if(u>=0&&v>=0&&u<w&&v<h&&todo[j]){todo[j]=0;part.push(j)}
        }
      }
      const long=Math.hypot(r-l,b-t);
      if(beyond>150*unit*unit&&long>50*unit&&wide<(5*unit)**2&&(part.length-beyond)/long<9*unit)for(const i of part)wire[i]=1;
    }
    const near=distance(i=>wire[i],w,h),halo=(2*unit)**2;
    return m.map((v,i)=>near[i]<=halo?0:v);
  }
  // White cake board: the model often takes it for background. It is a flat
  // ellipse around the cake base, so look for the ellipse whose rim is lighter
  // inside than outside. Flowers and cake may hide a part of the rim.
  function plate(b,rgba,w,h,unit){
    const box=bounds(b,w,h),tall=box.b-box.t;
    const lefts=[],rights=[];
    for(let y=Math.round(box.b-tall*.4);y<box.b-tall*.12;y++){
      let l=-1,r=-1;
      for(let x=0;x<w;x++)if(b[y*w+x]){if(l<0)l=x;r=x}
      if(l>=0){lefts.push(l);rights.push(r)}
    }
    if(lefts.length<8)return null;
    const mid=a=>a.sort((x,y)=>x-y)[a.length>>1];
    const left=mid(lefts),right=mid(rights),cw=right-left,c0=(left+right)/2;
    if(cw<60*unit)return null;
    let white=new Float32Array(w*h);
    for(let i=0;i<white.length;i++)white[i]=Math.min(rgba[4*i],rgba[4*i+1],rgba[4*i+2]);
    white=blur(white,w,h,Math.max(1,Math.round(1.5*unit)));
    const deep=distance(i=>!b[i],w,h),clear=(6*unit)**2;
    // The lower outline of the cake has to stand on the board.
    const feet=[];
    for(let k=0;k<24;k++){
      const x=Math.round(left+(right-left)*(k+.5)/24);
      for(let y=h-1;y>=0;y--)if(b[y*w+x]){feet.push([x,y]);break}
    }
    const inside=(x,y)=>x>=0&&y>=0&&x<w&&y<h;
    function rate(p,count,step){
      const cs=Math.cos(p.tilt),sn=Math.sin(p.tilt);
      let seen=0,sum=0,low=0,flat=0,all=0,off=0;
      for(const [x,y] of feet){
        const u=(x-p.x)*cs+(y-p.y)*sn,v=(y-p.y)*cs-(x-p.x)*sn;
        const e=Math.hypot(u/p.a,v/p.b);
        if(e>1.03)off+=Math.min(1,(e-1)*6);
      }
      off/=feet.length||1;
      for(let k=0;k<count;k++){
        const t=2*Math.PI*(k+.5)/count,ex=p.a*Math.cos(t),ey=p.b*Math.sin(t);
        let nx=ex/(p.a*p.a),ny=ey/(p.b*p.b);const l=Math.hypot(nx,ny);nx/=l;ny/=l;
        const at=d=>{
          const u=ex+nx*d,v=ey+ny*d,x=Math.round(p.x+u*cs-v*sn),y=Math.round(p.y+u*sn+v*cs);
          return inside(x,y)?y*w+x:-1;
        };
        const i=at(-step),o=at(step),far=at(2.2*step),z=at(0);
        if(i<0||o<0||z<0||deep[z]>clear)continue;
        const weight=Math.hypot(p.a*Math.sin(t),p.b*Math.cos(t))/p.a;
        const d=Math.min(white[i]-white[o],far<0?1e3:white[i]-white[far]+8);
        const v=white[i]>105?Math.max(-.4,Math.min(1,(d-8)/20)):-.4;
        seen+=weight;sum+=weight*v;
        for(const f of [.94,.87,.8]){
          const x=Math.round(p.x+(ex*cs-ey*sn)*f),y=Math.round(p.y+(ex*sn+ey*cs)*f);
          if(!inside(x,y)||b[y*w+x])continue;
          all+=weight;if(Math.abs(white[y*w+x]-white[i])<38&&white[y*w+x]>105)flat+=weight;
        }
        if(ey>0)low+=weight;
      }
      return {off,flat:all?flat/all:1,all:all/count/3,seen:seen/count,score:seen?sum/seen:0,low:low/count};
    }
    // Prefer a rim that is both clear and long.
    const value=(r,p)=>r.seen<.1||p.b<.17*p.a?-1:.25*(p.a/cw-.5)-.25*Math.abs(p.x-c0)/cw+r.score*Math.min(1,.45+r.seen)-r.off*1.2-(1-r.flat)*Math.min(.8,r.all*4);
    const at=(dx,a,k,bottom)=>({x:c0+dx*cw,y:bottom-a*cw*k,a:a*cw,b:a*cw*k,tilt:0});
    // Rough search first, then polish several different candidates.
    const rough=[];
    for(let dx=-.16;dx<=.161;dx+=.04)for(let a=.5;a<.92;a+=.04)for(let k=.16;k<1.02;k+=.07)for(let d=-.04;d<.4;d+=.03){
      const p=at(dx,a,k,box.b+d*cw),v=value(rate(p,32,8*unit),p);
      if(v>.2)rough.push({...p,v});
    }
    rough.sort((p,q)=>q.v-p.v);
    const starts=[];
    for(const p of rough){
      if(starts.every(q=>Math.max(Math.abs(p.x-q.x),Math.abs(p.y-q.y),Math.abs(p.a-q.a),Math.abs(p.b-q.b))>.07*cw))starts.push(p);
      if(starts.length>9)break;
    }
    let best=null;
    for(let c of starts){
      for(const [s,step] of [[.02,7],[.012,5],[.006,4],[.003,3.5]]){
        c.v=value(rate(c,90,step*unit),c);
        for(let turn=0;turn<4;turn++){
          const o=c;
          for(const [i,j] of [[0,2],[1,3],[2,3],[1,4],[0,4]])for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
            const g=[0,0,0,0,0];g[i]+=u;g[j]+=v;
            const p={x:o.x+g[0]*s*cw,y:o.y+g[1]*s*cw,a:o.a+g[2]*s*cw,b:o.b+g[3]*s*cw,tilt:o.tilt+g[4]*s*1.5};
            if(Math.abs(p.tilt)>.09)continue;
            p.v=value(rate(p,90,step*unit),p);
            if(p.v>c.v+1e-4)c=p;
          }
          if(c===o)break;
        }
      }
      if(!best||c.v>best.v)best=c;
    }
    if(!best)return null;
    // Not sure enough: leave the cut as it is. A board that leaves the
    // picture shows little of its front rim and has to be clearer.
    const {low}=rate(best,120,3.5*unit);
    return best.v>=(low<.1?.7:.45)?best:null;
  }
  // White cream on one side may be lost in a light wall. The cake stands in
  // the middle of its board, so the other side shows where it has to end.
  function flank(a,board,rgba,w,h,unit){
    const b=Uint8Array.from(a,v=>v>.5?1:0),box=bounds(b,w,h),side=body(b,w,h);
    const l=Math.min(side.l,2*board.x-side.r),r=Math.max(side.r,2*board.x-side.l);
    if(r-l-(side.r-side.l)<.04*(r-l))return a;
    // Only a coloured wall can be told from white cream.
    const chroma=i=>Math.max(rgba[4*i],rgba[4*i+1],rgba[4*i+2])-Math.min(rgba[4*i],rgba[4*i+1],rgba[4*i+2]);
    const wall=[];
    for(let i=0;i<box.t*w;i+=7)if(a[i]<.05)wall.push(chroma(i));
    const tint=wall.sort((x,y)=>x-y)[wall.length>>1];
    if(!(tint>32))return a;
    const add=new Float32Array(a.length);
    for(let y=Math.round(box.t+(box.b-box.t)*.25);y<board.y;y++)for(let x=Math.max(0,Math.round(l));x<=Math.min(w-1,r);x++){
      const i=y*w+x;
      if((x<side.l||x>side.r)&&chroma(i)<.72*tint&&Math.min(rgba[4*i],rgba[4*i+1],rgba[4*i+2])>125)add[i]=1;
    }
    const k=Math.max(1,Math.round(2.5*unit)),soft=blur(blur(add,w,h,k),w,h,k);
    const all=a.map((v,i)=>Math.max(v,ramp(soft[i],.4,.75)));
    const keep=holes(largest(Uint8Array.from(all,v=>v>.3?1:0),w,h),w,h),near=distance(i=>keep[i],w,h);
    return all.map((v,i)=>keep[i]&&!b[i]&&(i%w<side.l||i%w>side.r)?Math.max(v,.98):near[i]<=4?v:0);
  }
  // m: model confidence, rgba: the same region of the photo. Returns alpha 0..1.
  function refine(m,rgba,w,h){
    const unit=Math.max(w,h)/700;
    const clean=wires(m,rgba,w,h,unit);
    const tone=contrast(m,rgba,w,h,70*unit);
    const b=solid(clean,w,h,Math.round(9*unit),true,m,tone);
    const out=distance(i=>b[i],w,h),inside=distance(i=>!b[i],w,h);
    const reach=(5*unit)**2,core=(8*unit)**2;
    const p=Float32Array.from(clean,(v,i)=>out[i]>reach?0:Math.max(b[i],ramp(v,.25,.75)));
    const q=guided(rgba,p,w,h,Math.round(6*unit),1e-4);
    let a=q.map((v,i)=>inside[i]>core?1:out[i]>reach?0:ramp(v,.3,.75));
    // Even out small teeth, keep the result a touch inside the cake edge.
    const s=Math.max(1,Math.round(1.6*unit));
    a=blur(blur(a,w,h,s),w,h,s).map(v=>ramp(v,.42,.8));
    const keep=largest(Uint8Array.from(a,v=>v>.2?1:0),w,h),rim=distance(i=>keep[i],w,h);
    a=a.map((v,i)=>rim[i]<=4?v:0);
    const board=plate(Uint8Array.from(a,v=>v>.5?1:0),rgba,w,h,unit);
    if(!board)return a;
    a=flank(a,board,rgba,w,h,unit);
    const cs=Math.cos(board.tilt),sn=Math.sin(board.tilt),size=Math.min(board.a,board.b);
    return a.map((v,i)=>{
      const x=i%w-board.x,y=(i-i%w)/w-board.y;
      const e=Math.hypot((x*cs+y*sn)/board.a,(y*cs-x*sn)/board.b);
      return Math.max(v,ramp((1-e)*size,.5*unit,2.5*unit));
    });
  }
  // Closed smooth line through hand-placed points, as evenly spaced samples.
  function curve(points,gap){
    const n=points.length,dense=[];
    for(let i=0;i<n;i++){
      const [a,b,c,d]=[-1,0,1,2].map(k=>points[(i+k+n)%n]);
      const len=Math.hypot(c.x-b.x,c.y-b.y),steps=Math.max(1,Math.ceil(len/2));
      // Limit tangents: long neighbours must not bend a short segment.
      const tan=(p,q)=>{const t=Math.hypot(q.x-p.x,q.y-p.y)||1,k=len/t;return {x:(q.x-p.x)*k,y:(q.y-p.y)*k}};
      const m=tan(a,c),o=tan(b,d);
      for(let s=0;s<steps;s++){
        const t=s/steps,t2=t*t,t3=t2*t,h1=2*t3-3*t2+1,h2=t3-2*t2+t,h3=3*t2-2*t3,h4=t3-t2;
        dense.push({x:h1*b.x+h2*m.x+h3*c.x+h4*o.x,y:h1*b.y+h2*m.y+h3*c.y+h4*o.y});
      }
    }
    const even=[];let left=0;
    dense.forEach((p,i)=>{
      const q=dense[(i+1)%dense.length],l=Math.hypot(q.x-p.x,q.y-p.y);
      while(left<l){even.push({x:p.x+(q.x-p.x)*left/l,y:p.y+(q.y-p.y)*left/l});left+=gap}
      left-=l;
    });
    return even;
  }
  // Pull a rough closed line onto the strongest photo edge within `reach`.
  // Dynamic programming keeps the offset smooth, so the line cannot jump.
  function snap(line,rgba,w,h,reach){
    const n=line.length,K=2*reach+1;
    if(n<12)return line;
    const at=(x,y,c)=>rgba[4*(Math.min(h-1,Math.max(0,Math.round(y)))*w+Math.min(w-1,Math.max(0,Math.round(x))))+c];
    const normal=line.map((_,i)=>{
      const a=line[(i-3+n)%n],b=line[(i+3)%n],l=Math.hypot(b.x-a.x,b.y-a.y)||1;
      return {x:(b.y-a.y)/l,y:(a.x-b.x)/l};
    });
    const raw=new Float32Array(n*K);
    for(let i=0;i<n;i++)for(let k=0;k<K;k++){
      const o=k-reach,p=line[i],v=normal[i];let g=0;
      for(let c=0;c<3;c++){
        let s=0;
        for(const e of [1.5,3])s+=at(p.x+v.x*(o+e),p.y+v.y*(o+e),c)-at(p.x+v.x*(o-e),p.y+v.y*(o-e),c);
        g+=Math.abs(s)/2;
      }
      raw[i*K+k]=Math.min(1,g/150);
    }
    // Average along the line: the cake rim is long, wires only cross it.
    const cost=new Float32Array(n*K);
    for(let i=0;i<n;i++)for(let k=0;k<K;k++){
      let s=0;for(let j=-4;j<=4;j++)s+=raw[((i+j+n)%n)*K+k];
      cost[i*K+k]=-s/9+.35*((k-reach)/reach)**2;
    }
    const total=n+Math.min(n,60),back=new Int8Array(total*K);
    let prev=cost.slice(0,K),next=new Float32Array(K);
    for(let i=1;i<total;i++){
      for(let k=0;k<K;k++){
        let best=1e9,from=0;
        for(let d=-1;d<=1;d++){
          const j=k+d;if(j<0||j>=K)continue;
          const v=prev[j]+Math.abs(d)*.12;
          if(v<best){best=v;from=d}
        }
        next[k]=best+cost[(i%n)*K+k];back[i*K+k]=from;
      }
      [prev,next]=[next,prev];
    }
    let k=prev.indexOf(Math.min(...prev));
    const offset=new Float32Array(n);
    for(let i=total-1;i>=0;i--){
      if(i>=total-n)offset[i%n]=k-reach;
      k+=back[i*K+k];
    }
    // Stay slightly inside, so no rim of the old background is left.
    let area=0;
    line.forEach((p,i)=>{const q=line[(i+1)%n];area+=p.x*q.y-q.x*p.y});
    const inset=area>0?-1.5:1.5;
    return line.map((p,i)=>{
      let s=0;for(let j=-3;j<=3;j++)s+=offset[(i+j+n)%n];
      s=s/7+inset;
      return {x:p.x+normal[i].x*s,y:p.y+normal[i].y*s};
    });
  }
  // Calm a trembling hand.
  function smooth(line,r){
    const n=line.length;
    if(n<4*r)return line;
    return line.map((_,i)=>{
      let x=0,y=0;
      for(let j=-r;j<=r;j++){const p=line[(i+j+n)%n];x+=p.x;y+=p.y}
      return {x:x/(2*r+1),y:y/(2*r+1)};
    });
  }
  return {solid,bounds,refine,curve,smooth,snap};
})();
