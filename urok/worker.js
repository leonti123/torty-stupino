'use strict';
// The user's pixels stay in this tab. The network supplies only static model files.
const Cutout=(()=>{
  let session;
  const canvas=(w,h)=>new OffscreenCanvas(w,h);
  async function load(){
    importScripts('assets/ort.wasm.min.js');
    ort.env.wasm.numThreads=1;
    ort.env.wasm.wasmPaths=new URL('assets/',location.href).href;
    return ort.InferenceSession.create('assets/u2netp.onnx',{executionProviders:['wasm']});
  }
  async function extract(photo){
    const net=await (session??=load().catch(e=>{session=null;throw e}));
    const size=320,count=size*size;
    const tmp=canvas(size,size);
    const ctx=tmp.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,size,size);
    ctx.drawImage(photo,0,0,size,size);
    const rgba=ctx.getImageData(0,0,size,size);
    const input=new Float32Array(count*3);
    const mean=[.485,.456,.406],dev=[.229,.224,.225];
    for(let c=0;c<3;c++)for(let i=0;i<count;i++){
      input[c*count+i]=(rgba.data[4*i+c]/255-mean[c])/dev[c];
    }
    const key=net.outputNames[0];
    const output=await net.run({[net.inputNames[0]]:new ort.Tensor('float32',input,[1,3,size,size])},[key]);
    const data=output[key].data;
    let min=1,max=0;
    for(const n of data){min=Math.min(n,min);max=Math.max(n,max)}
    if(max-min<.08)throw Error('empty');
    let t=size,b=0,l=size,r=0;
    for(let i=0;i<count;i++){
      const a=((data[i]-min)/(max-min)-.22)/.52;
      rgba.data[4*i+3]=255*a;
      if(a>.45){
        const x=i%size,y=Math.floor(i/size);
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
      }
    }
    if(b-t<20||r-l<20)throw Error('empty');
    ctx.putImageData(rgba,0,0);
    const scale=Math.min(1,1800/Math.max(photo.width,photo.height));
    const w=photo.width*scale,h=photo.height*scale;
    const result=canvas(w,h),g=result.getContext('2d');
    g.drawImage(photo,0,0,w,h);
    g.globalCompositeOperation='destination-in';
    g.imageSmoothingQuality='high';
    g.drawImage(tmp,0,0,w,h);
    return {image:result,x:l*w/size,y:t*h/size,w:(r-l+1)*w/size,h:(b-t+1)*h/size};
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
