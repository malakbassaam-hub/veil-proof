// Minimal decoder for Chrome's non-interlaced 8-bit RGB/RGBA screenshots.
import assert from'node:assert/strict';import{inflateSync}from'node:zlib';
export function decodePNG(buffer){
 assert.equal(buffer.subarray(0,8).toString('hex'),'89504e470d0a1a0a');let width,height,channels;const blocks=[];
 for(let p=8;p<buffer.length;){const size=buffer.readUInt32BE(p),type=buffer.toString('ascii',p+4,p+8),data=buffer.subarray(p+8,p+8+size);if(type==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);assert.equal(data[8],8);assert.ok([2,6].includes(data[9]));assert.equal(data[12],0);channels=data[9]===6?4:3}else if(type==='IDAT')blocks.push(data);p+=size+12}
 const raw=inflateSync(Buffer.concat(blocks)),stride=width*channels,pixels=Buffer.alloc(height*stride)
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c}
 for(let y=0;y<height;y++){const filter=raw[y*(stride+1)];for(let x=0;x<stride;x++){const a=x>=channels?pixels[y*stride+x-channels]:0,b=y?pixels[(y-1)*stride+x]:0,c=y&&x>=channels?pixels[(y-1)*stride+x-channels]:0;const prediction=filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c);pixels[y*stride+x]=(raw[y*(stride+1)+1+x]+prediction)&255}}
 return{width,height,channels,pixels}
}
export function comparePNG(actual,expected){const a=decodePNG(actual),e=decodePNG(expected);assert.equal(a.width,e.width);assert.equal(a.height,e.height);assert.equal(a.channels,e.channels);let changed=0,total=0;for(let i=0;i<a.pixels.length;i+=a.channels){let max=0;for(let c=0;c<3;c++){const d=Math.abs(a.pixels[i+c]-e.pixels[i+c]);total+=d;max=Math.max(max,d)}if(max>20)changed++}return{changedPixelFraction:changed/(a.width*a.height),meanChannelDifference:total/(a.width*a.height*3),width:a.width,height:a.height}}
