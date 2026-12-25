'use strict';
// The user's pixels stay in this tab. The network supplies only static model files.
importScripts('mask.js?v=6');
const Cutout=(()=>{
  let session;
  const size=320,count=size*size;
  const canvas=(w,h)=>new OffscreenCanvas(w,h);
  async function load(){
    importScripts('assets/ort.wasm.min.js');
    ort.env.wasm.numThreads=1;
    ort.env.wasm.wasmPaths=new URL('assets/',location.href).href;
    return ort.InferenceSession.create('assets/u2netp.onnx',{executionProviders:['wasm']});
  }
  async function look(net,photo,x,y,w,h){
    const ctx=canvas(size,size).getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='white';ctx.fillRect(0,0,size,size);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(photo,x,y,w,h,0,0,size,size);
    const {data}=ctx.getImageData(0,0,size,size);
    const input=new Float32Array(count*3);
    const mean=[.485,.456,.406],dev=[.229,.224,.225];
    for(let c=0;c<3;c++)for(let i=0;i<count;i++){
      input[c*count+i]=(data[4*i+c]/255-mean[c])/dev[c];
    }
    const key=net.outputNames[0];
    const output=await net.run({[net.inputNames[0]]:new ort.Tensor('float32',input,[1,3,size,size])},[key]);
    const map=output[key].data;
    let min=1,max=0;
    for(const n of map){min=Math.min(n,min);max=Math.max(n,max)}
    if(max-min<.08)throw Error('empty');
    return Float32Array.from(map,v=>(v-min)/(max-min));
  }
  // Bilinear sample of a 320x320 map stretched over the box.
  function sample(map,box,x,y){
    const u=Math.min(size-1,Math.max(0,(x-box.x)/box.w*size-.5)),v=Math.min(size-1,Math.max(0,(y-box.y)/box.h*size-.5));
    const a=Math.min(size-2,Math.floor(u)),b=Math.min(size-2,Math.floor(v)),p=u-a,q=v-b,i=b*size+a;
    return (map[i]*(1-p)+map[i+1]*p)*(1-q)+(map[i+size]*(1-p)+map[i+size+1]*p)*q;
  }
  async function extract(photo){
    const net=await (session??=load().catch(e=>{session=null;throw e}));
    const W=photo.width,H=photo.height;
    // First look finds the cake, two closer looks draw its edge in detail.
    const first=await look(net,photo,0,0,W,H);
    const rough=Mask.bounds(Mask.solid(first,size,size,5),size,size);
    if(rough.b-rough.t<20||rough.r-rough.l<20)throw Error('empty');
    const l=rough.l/size*W,t=rough.t/size*H,r=(rough.r+1)/size*W,b=(rough.b+1)/size*H;
    const looks=[];
    for(const pad of [.28,.1]){
      const side=Math.max(r-l,b-t)*(1+2*pad);
      const x=Math.max(0,(l+r-side)/2),y=Math.max(0,(t+b-side)/2);
      const box={x,y,w:Math.min(W,(l+r+side)/2)-x,h:Math.min(H,(t+b+side)/2)-y};
      looks.push({...box,map:await look(net,photo,box.x,box.y,box.w,box.h)});
    }
    const area=looks[0],k=Math.min(1,900/Math.max(area.w,area.h));
    const w=Math.round(area.w*k),h=Math.round(area.h*k);
    const near=canvas(w,h).getContext('2d',{willReadFrequently:true});
    near.imageSmoothingQuality='high';
    near.drawImage(photo,area.x,area.y,area.w,area.h,0,0,w,h);
    const pixels=near.getImageData(0,0,w,h),m=new Float32Array(w*h);
    for(let i=0;i<m.length;i++){
      const x=area.x+(i%w+.5)/w*area.w,y=area.y+(Math.floor(i/w)+.5)/h*area.h;
      let sum=0,n=0;
      for(const s of looks)if(x>=s.x&&x<=s.x+s.w&&y>=s.y&&y<=s.y+s.h){sum+=sample(s.map,s,x,y);n++}
      m[i]=sum/n;
    }
    const alpha=Mask.refine(m,pixels.data,w,h);
    const box=Mask.bounds(Uint8Array.from(alpha,v=>v>.45?1:0),w,h);
    if(box.b-box.t<20||box.r-box.l<20)throw Error('empty');
    for(let i=0;i<alpha.length;i++)pixels.data[4*i+3]=255*alpha[i];
    near.putImageData(pixels,0,0);
    const scale=Math.min(1,1800/Math.max(W,H));
    const result=canvas(Math.round(W*scale),Math.round(H*scale)),g=result.getContext('2d');
    g.imageSmoothingQuality='high';
    g.drawImage(near.canvas,area.x*scale,area.y*scale,area.w*scale,area.h*scale);
    g.globalCompositeOperation='source-in';
    g.drawImage(photo,0,0,result.width,result.height);
    const f=scale*area.w/w,e=scale*area.h/h;
    return {image:result,x:area.x*scale+box.l*f,y:area.y*scale+box.t*e,w:(box.r-box.l+1)*f,h:(box.b-box.t+1)*e};
  }
  return extract;
})();
onmessage=async({data})=>{
  try{
    const {image,...box}=await Cutout(data);
    const pixels=image.getContext('2d').getImageData(0,0,image.width,image.height);
    postMessage({pixels,...box},[pixels.data.buffer]);
  }catch{postMessage({error:true})}
  finally{data.close()}
};
