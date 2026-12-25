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
  // The solid part of the cake: rack wires, table edges and loose strips are
  // thinner than 2r and disappear, thin toppers above the cake come back.
  function solid(m,w,h,r,toppers,all=m){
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
    const mix=b.map((v,i)=>{
      const x=i%w,y=(i-x)/w;
      return v||(all[i]>.5&&top[x]>=0&&y<=top[x]&&x>box.l+inset&&x<box.r-inset)?1:0;
    });
    return holes(largest(mix,w,h),w,h);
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
  // m: model confidence, rgba: the same region of the photo. Returns alpha 0..1.
  function refine(m,rgba,w,h){
    const unit=Math.max(w,h)/700;
    const clean=wires(m,rgba,w,h,unit);
    const b=solid(clean,w,h,Math.round(9*unit),true,m);
    const out=distance(i=>b[i],w,h),inside=distance(i=>!b[i],w,h);
    const reach=(5*unit)**2,core=(8*unit)**2;
    const p=Float32Array.from(clean,(v,i)=>out[i]>reach?0:Math.max(b[i],ramp(v,.25,.75)));
    const q=guided(rgba,p,w,h,Math.round(6*unit),1e-4);
    let a=q.map((v,i)=>inside[i]>core?1:out[i]>reach?0:ramp(v,.3,.75));
    // Even out small teeth, keep the result a touch inside the cake edge.
    const s=Math.max(1,Math.round(1.6*unit));
    a=blur(blur(a,w,h,s),w,h,s).map(v=>ramp(v,.42,.8));
    const keep=largest(Uint8Array.from(a,v=>v>.2?1:0),w,h),rim=distance(i=>keep[i],w,h);
    return a.map((v,i)=>rim[i]<=4?v:0);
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
