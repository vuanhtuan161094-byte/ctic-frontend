type WorkRequest={id:number;file:File;profile:"photo"|"detail"|"text"};
const ctx=self as unknown as {onmessage:((e:MessageEvent<WorkRequest>)=>void)|null;postMessage:(message:unknown)=>void};
function dimensions(bytes:Uint8Array,mime:string):[number,number]{
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(mime==="image/png" && bytes.length>=24 && v.getUint32(0)===0x89504e47 && v.getUint32(4)===0x0d0a1a0a && v.getUint32(12)===0x49484452)return [v.getUint32(16),v.getUint32(20)];
  if(mime==="image/jpeg" && bytes[0]===255 && bytes[1]===216){
    let i=2;
    while(i+4<bytes.length){
      if(bytes[i++]!==255)break;
      while(bytes[i]===255)i++;
      const marker=bytes[i++]; if(marker===0xda||marker===0xd9)break;
      if(marker===1||(marker>=0xd0&&marker<=0xd7))continue;
      if(i+2>bytes.length)break;const length=v.getUint16(i);
      if(length<2||i+length>bytes.length)break;
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=8)return [v.getUint16(i+5),v.getUint16(i+3)];
      i+=length;
    }
  }
  throw new Error("Chỉ nhận JPG/PNG hợp lệ.");
}
ctx.onmessage=async ({data})=>{
  let bitmap:ImageBitmap|undefined;
  try{
    const {id,file,profile}=data;
    if(file.size<=0||file.size>20*1024*1024)throw new Error("Ảnh vượt giới hạn 20 MiB.");
    const buffer=await file.arrayBuffer();const bytes=new Uint8Array(buffer);
    const [width,height]=dimensions(bytes,file.type);
    if(!width||!height||width*height>40_000_000||Math.max(width,height)>12000)throw new Error("Ảnh vượt giới hạn 40 MP.");
    const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buffer)),x=>x.toString(16).padStart(2,"0")).join("");
    bitmap=await createImageBitmap(file,{imageOrientation:"from-image"});
    const max=profile==="photo"?2048:profile==="detail"?3200:Math.max(bitmap.width,bitmap.height);
    const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
    const w=Math.max(1,Math.round(bitmap.width*scale)),h=Math.max(1,Math.round(bitmap.height*scale));
    const canvas=new OffscreenCanvas(w,h);const c=canvas.getContext("2d");if(!c)throw new Error("Không có Canvas 2D");
    c.drawImage(bitmap,0,0,w,h);
    const mime=file.type==="image/png"||profile==="text"?"image/png":"image/jpeg";
    const encoded=await canvas.convertToBlob({type:mime,quality:profile==="photo"?0.82:0.92});
    // Larger derivative is not useful; retain original for report unless resized is smaller.
    const useOriginal=encoded.size>=file.size;
    const thumbScale=Math.min(1,360/Math.max(bitmap.width,bitmap.height));
    const tw=Math.max(1,Math.round(bitmap.width*thumbScale)),th=Math.max(1,Math.round(bitmap.height*thumbScale));
    const thumbCanvas=new OffscreenCanvas(tw,th);const tc=thumbCanvas.getContext("2d");if(!tc)throw new Error("Không có Canvas 2D");
    tc.drawImage(bitmap,0,0,tw,th);
    const thumb=await thumbCanvas.convertToBlob({type:"image/png"});
    ctx.postMessage({id,sha,blob:useOriginal?file:encoded,thumb,width:useOriginal?bitmap.width:w,height:useOriginal?bitmap.height:h,originalWidth:bitmap.width,originalHeight:bitmap.height,optimized:!useOriginal});
  }catch(error){ctx.postMessage({id:data.id,error:error instanceof Error?error.message:"Không xử lý được ảnh"});}
  finally{bitmap?.close();}
};
export {};
