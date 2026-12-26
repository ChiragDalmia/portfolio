import * as T from "three";
import type { Town } from "../../../city/town";
import { sheets } from "./acting";
import { stunt } from "./lesson";
import { sheet } from "./lettering";
import { autograph,billed,brush,envelope,khan,plainly,type,within,type Draw } from "./print";
import { wreck } from "./props";
import { total } from "./corners";
import { flat,type Quad,type Stage } from "./stage";

// What is printed on the things people hold. The thing itself is cut in acting.ts; its page goes on here, to the same numbers, and moves with it.
type G=CanvasRenderingContext2D;
type Page={px:[number,number];key?:(t:Town)=>string;draw:(g:G,w:number,h:number,t:Town)=>void;
  // A back of its own, beside the front on the same canvas. Without one, both sides are printed alike.
  back?:Draw;glow?:number;one?:boolean};
const ink="#17181c",red="#c8372d";
const say=(g:G,s:string,x:number,y:number,px:number,tint=ink,font=plainly,align:CanvasTextAlign="center",wide=9999)=>{g.font=font.replace("@",String(px));g.textAlign=align;g.textBaseline="middle";g.fillStyle=tint;g.fillText(s,x,y,wide)};
const fill=(g:G,w:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(0,0,w,h)},star=(t:Town)=>t.name;
const pages:Record<string,Page>={
  sleeve:{px:[640,640],draw:khan(true),back(g,w,h){
    const u=w/100,s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,"#5b2a86");s.addColorStop(1,"#3a1a5c");g.fillStyle=s;g.fillRect(0,0,w,h);say(g,"KHAN SINGS",w/2,10*u,11*u,"#ffe08a");
    [["SIDE A",0],["1  Hello, It Is Khan",1],["2  Wet Road, Dry Eyes",1],["3  The Long Pause",1],["SIDE B",0],["1  Sorry",1],["2  Sorry (again, louder)",1]].forEach(([t,k],i)=>say(g,String(t),(k?14:8)*u,(24+i*8.6)*u,(k?6:7)*u,k?"#f7f1e2":"#ff8fb0",k?type:plainly,"left",80*u));
    say(g,"Recorded in one take. It shows.",w/2,92*u,4.6*u,"#d9c6ee",type);
  }},
  // Anybody else's record. There was a dance that went with it.
  record:{px:[640,640],draw(g,w,h){
    const u=w/100;fill(g,w,h,"#1f8f8a");for(const [r,c] of [[44,"#ffd26f"],[35,"#f0713e"],[26,"#c8372d"],[17,"#1b2740"]] as const){g.fillStyle=c;g.beginPath();g.arc(50*u,64*u,r*u,Math.PI,0);g.fill()}
    g.fillStyle="#1b2740";g.fillRect(0,64*u,w,36*u);g.fillStyle="#ffffff30";for(let i=0;i<6;i++)g.fillRect((26+i*3)*u,(68+i*5)*u,(48-i*6)*u,1.4*u);
    say(g,"THE LATE TRAINS",w/2,10*u,11*u,"#fff7e8",plainly,"center",92*u);say(g,"Everybody Sit Down",w/2,93*u,7*u,"#ffd26f",type,"center",92*u);
  }},
  card:{px:[640,400],key:star,draw:(g,w,h)=>stunt(g,w,h,billed())},
  // Without her glasses he sees every line of it many times over, a little beside itself.
  statement:{px:[620,876],key:t=>String(t.story.n.blur??0),draw(g,w,h,t){
    const b=t.story.n.blur??0,n=b?26:1;fill(g,w,h,"#f1ead9");g.save();g.globalAlpha=b?.075:1;
    for(let i=0;i<n;i++){const r=b*w*.017*Math.sqrt(i/n),x=Math.sin(i*2.4)*r,y=Math.cos(i*2.4)*r;
      say(g,"STATEMENT",w/2+x,h*.1+y,w*.13);["I accept that all","seven cars were","destroyed.","It was all","a stunt."].forEach((s,k)=>say(g,s,w*.08+x,h*(.23+k*.085)+y,w*.082,ink,type,"left"));
      say(g,"SIGNED",w*.08+x,h*.78+y,w*.05,"#8b8474",plainly,"left");g.fillStyle=ink;g.fillRect(w*.08+x,h*.86+y,w*.84,3);say(g,"DO NOT READ BEFORE SIGNING",w/2+x,h*.94+y,w*.05,red)}g.restore()}},
  // Only held once, on the grid: the one for the gold car.
  form:{px:[620,876],draw:(g,w,h)=>wreck(g,w,h,"GOLD SPORTS CAR||SUNDAY")},
  can:{px:[560,560],key:star,draw(g,w,h){
    const u=w/100,s=g.createRadialGradient(w*.36,h*.3,0,w/2,h/2,w*.56);s.addColorStop(0,"#dfe4e8");s.addColorStop(1,"#8f979f");g.fillStyle=s;g.beginPath();g.arc(w/2,h/2,w*.5,0,7);g.fill();g.strokeStyle="#6d757e";g.lineWidth=1.4*u;for(const r of [47,40]){g.beginPath();g.arc(w/2,h/2,r*u,0,7);g.stroke()}
    // A strip of white tape across the lid, and the name on it.
    within(g,w/2,h/2,()=>{g.rotate(-.05);g.fillStyle="#fbf6e8";g.fillRect(-44*u,-19*u,88*u,40*u);g.strokeStyle=red;g.lineWidth=1.6*u;g.strokeRect(-42*u,-17*u,84*u,36*u);const n=billed(10);say(g,n,0,0,Math.min(27,118/n.length)*u,"#17306f",brush);say(g,"REEL 9 OF 9",-39*u,14*u,6.4*u,red,plainly,"left");say(g,"DO NOT LOSE",39*u,14*u,6.4*u,red,plainly,"right")});
  }},
  envelope:{px:[1000,650],key:t=>t.story.mission?.id==="sideb"?"mango":t.name,draw:(g,w,h,t)=>envelope(g,w,h,t.story.mission?.id==="sideb"),back:(g,w,h)=>{
    fill(g,w,h,"#e9dfc6");g.strokeStyle="#b3a684";g.lineWidth=h*.012;g.beginPath();g.moveTo(0,h*.06);g.lineTo(w/2,h*.62);g.lineTo(w,h*.06);g.stroke();g.globalAlpha=.5;for(const x of [0,w]){g.beginPath();g.moveTo(x,h);g.lineTo(w/2+(x-w/2)*.1,h*.55);g.stroke()}g.globalAlpha=1;
    g.fillStyle="#8a2222";g.beginPath();for(let i=0;i<=22;i++){const a=i/22*Math.PI*2,r=h*(.092+.012*Math.sin(i*2.7));g.lineTo(w/2+Math.sin(a)*r,h*.6+Math.cos(a)*r)}g.fill();g.fillStyle="#a83232";g.beginPath();g.arc(w/2,h*.6,h*.058,0,7);g.fill();
  }},
  // Mostly it is a bill. In scene 5 it is the letter every owner got, and then the page Pip should not have dropped.
  bill:{px:[250,940],key:t=>t.story.mission?.id==="sideb"?t.room?"list":"letter":"bill",draw(g,w,h,t){
    if(t.story.mission?.id==="sideb"){
      fill(g,w,h,"#f1ead9");say(g,"VALE PICTURES",w/2,h*.04,w*.11,"#8b2a22");g.fillStyle="#b7ad95";g.fillRect(w*.08,h*.062,w*.84,2);
      const lines=t.room?["TO COLLECT","","1 cream sedan","1 red pickup","1 pink convertible","1 teal camper","1 green van","1 blue hatch","","All six on the","FERRY","at six o'clock.","","And one record,","side B."]:["Dear neighbour,","","your car was","DESTROYED","IN FILMING.","","It was very brave.","Please enjoy this","photograph of it.","","With love and","real regret,"];
      lines.forEach((s,i)=>say(g,s,w*.09,h*(.11+i*.047),w*(s===s.toUpperCase()?.115:.082),s===s.toUpperCase()?red:ink,s===s.toUpperCase()?plainly:type,"left",w*.84));
      if(t.room)say(g,"TELL NOBODY",w/2,h*.92,w*.12,red);else{autograph(g,"Khan",w*.5,h*.78,w*.3,"#1f3f9a",-.06,2);say(g,"(printed)",w*.5,h*.9,w*.07,"#8b8474",type)}return;
    }
    fill(g,w,h,"#ece4d0");say(g,"INVOICE",w/2,h*.045,w*.21);say(g,"thank you in advance",w/2,h*.085,w*.07,"#6d6656",type);g.fillStyle="#b7ad95";g.fillRect(w*.08,h*.11,w*.84,2);
    [["Standing by","12"],["Standing back","12"],["A look, long","20"],["Advice, unused","35"],["Umbrella, open","8"],["Umbrella, shut","8"],["Applause","15"],["Pen","4"],["This bill","5"]].forEach(([a,b],i)=>{const y=h*(.15+i*.066);say(g,a,w*.08,y,w*.085,ink,type,"left");say(g,b,w*.92,y,w*.085,ink,type,"right")});
    g.fillStyle=ink;g.fillRect(w*.08,h*.76,w*.84,4);say(g,"TOTAL",w*.08,h*.81,w*.14,ink,plainly,"left");say(g,"119",w*.92,h*.81,w*.2,red,plainly,"right");say(g,"SIGN",w*.08,h*.92,w*.08,ink,type,"left");g.fillRect(w*.32,h*.93,w*.6,2);
  }},
  account:{px:[400,1290],draw:total},
  torch:{px:[64,64],glow:3.2,one:true,draw(g,w){const c=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);c.addColorStop(0,"#ffffff");c.addColorStop(.7,"#fff1cc");c.addColorStop(1,"#c9a86a");g.fillStyle=c;g.beginPath();g.arc(w/2,w/2,w/2,0,7);g.fill()}},
};
type Item={mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>[];g?:CanvasRenderingContext2D;map?:T.CanvasTexture;key?:string;used:number};
export class Pages {
  stage:Stage;group=new T.Group();made=new Map<string,Item>();
  constructor(stage:Stage){this.stage=stage;stage.scene.scene.add(this.group);for(const name of Object.keys(pages))stage.scene.jobs.push(()=>this.make(name))}
  make(name:string){
    let o=this.made.get(name);if(o)return o;const p=pages[name],s=sheets[name],k=this.stage.scene.small?.6:1,c=sheet(Math.round(p.px[0]*k*(p.back?2:1)),Math.round(p.px[1]*k));
    const quads:Quad[]=[],n=s.bend?8:1,z=(v:number)=>(s.bend??0)*Math.sin(v*3.2),half=p.back?.5:1;
    for(const e of p.one?[1]:[1,-1])for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n,at=(x:number,v:number)=>[s.x+e*x*s.w/2,s.y+(v-.5)*s.h,z(v)+e*s.d],left=e<0&&p.back?.5:0;
      quads.push([[at(-1,a),at(1,a),at(1,b),at(-1,b)],[left,a,left+half,b],p.glow??.06,1]);
    }
    const map=this.stage.picture(c);o={mesh:[new T.Mesh(flat(quads),this.stage.paper(map))],g:c.getContext("2d")!,map,used:0};this.made.set(name,o);return o;
  }
  // One page for everybody who holds one, printed again only when somebody else is playing.
  update(town:Town){
    const {players}=this.stage.scene;for(const o of this.made.values())o.used=0;
    for(let i=0;i<players.papers;i++){
      const {hold,at,lit}=players.pages[i],p=pages[hold],o=this.make(hold),key=p.key?.(town)??"";if(p.one&&!lit)continue;
      if(o.key!==key){o.key=key;const g=o.g!,{width:w,height:h}=g.canvas,k=p.back?w/2:w;g.clearRect(0,0,w,h);within(g,0,0,()=>p.draw(g,k,h,town));if(p.back)within(g,k,0,()=>{g.beginPath();g.rect(0,0,k,h);g.clip();p.back!(g,k,h)});o.map!.needsUpdate=true}
      let m=o.mesh[o.used];if(!m){m=new T.Mesh(o.mesh[0].geometry,o.mesh[0].material);o.mesh.push(m)}
      if(!m.parent){m.matrixAutoUpdate=false;m.renderOrder=2;this.group.add(m)}m.visible=true;m.matrix.copy(at);m.matrixWorldNeedsUpdate=true;o.used++;
    }
    for(const o of this.made.values())for(let i=o.used;i<o.mesh.length;i++)o.mesh[i].visible=false;
  }
  dispose(){for(const o of this.made.values()){o.mesh[0].geometry.dispose();o.mesh[0].material.dispose();o.map!.dispose()}this.group.removeFromParent()}
}
