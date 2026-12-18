export type Drawable=HTMLCanvasElement & {
  content:string;
  requestPaint:()=>void;
  getElementImageDefaultSize:(el:Element)=>{width:number;height:number};
  updateElementGeometry:(el:Element,opts:{canvasTransform:DOMMatrix})=>void;
  clearElementGeometry:(el:Element)=>void;
};
export type Drawable2D=CanvasRenderingContext2D & {
  drawElementImage:(el:Element,x:number,y:number,w:number,h:number)=>void;
};
export type DrawableGL=WebGL2RenderingContext & {
  texElementSubImage2D:(target:number,level:number,x:number,y:number,el:Element)=>void;
};
export function capable(canvas:HTMLCanvasElement,kind:"monitor"|"phone"):canvas is Drawable{
  const c=canvas as Drawable;
  return "content" in c && "onpaint" in c &&
    typeof c.getElementImageDefaultSize==="function"&&typeof c.requestPaint==="function"&&
    typeof c.updateElementGeometry==="function"&&typeof c.clearElementGeometry==="function"&&
    (kind==="phone"?typeof (canvas.getContext("2d") as Drawable2D|null)?.drawElementImage==="function":
      typeof (canvas.getContext("webgl2") as DrawableGL|null)?.texElementSubImage2D==="function");
}
export function scaleCanvas(canvas:HTMLCanvasElement,width:number,height:number,phone:boolean){
  const ratio=Math.min(devicePixelRatio||1,(phone?512:768)/width,(phone?896:432)/height);
  const w=Math.round(width*ratio),h=Math.round(height*ratio);
  if(w<1||h<1||width<165||height<34||ratio<.68)return false;
  if(w!==canvas.width)canvas.width=w;
  if(h!==canvas.height)canvas.height=h;
  return true;
}
