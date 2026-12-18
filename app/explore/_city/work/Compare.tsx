import {useEffect,useRef,useState} from "react";
export default function Compare({image}:{image:HTMLCanvasElement}){
  const proof=useRef<HTMLCanvasElement>(null);
  const [open,expand]=useState(false),[cut,set]=useState(50);
  useEffect(()=>{
    const c=proof.current;if(!open||!c)return;
    const copy=document.createElement("canvas");
    copy.width=112;copy.height=Math.round(112*image.height/image.width);
    copy.getContext("2d")!.drawImage(image,0,0,copy.width,copy.height);
    c.width=image.width;c.height=image.height;
    const ctx=c.getContext("2d")!;
    const x=cut*c.width/100;
    ctx.drawImage(image,0,0);
    ctx.save();ctx.beginPath();ctx.rect(x,0,c.width-x,c.height);ctx.clip();
    ctx.imageSmoothingEnabled=false;ctx.drawImage(copy,0,0,c.width,c.height);ctx.restore();
    ctx.fillStyle="#ffce47";ctx.fillRect(x-2,0,4,c.height);
  },[cut,open,image]);
  return <details onToggle={e=>expand(e.currentTarget.open)}>
    <summary>Compare image quality</summary>
    <canvas role="img" aria-label="Original picture on the left, reduced sample on the right" ref={proof} style={{width:"100%",borderRadius:12}}/>
    <label>Original<input type="range" value={cut} onChange={e=>set(+e.target.value)} aria-label="Compare full size and reduced photo"/>Reduced</label>
    <p>Delivered at {image.width} × {image.height}. The comparison on the right is downsampled to 112 pixels wide here on this device.</p>
  </details>;
}
