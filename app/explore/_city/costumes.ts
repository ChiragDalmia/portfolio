import { rgb,type Paint,type RGB,type XYZ } from "../../../city/mesh";
import { clamp,mix,smooth } from "../../../city/spatial";
import { arm,blend,body,bristle,chrome,cloth,enamel,fin,flesh,gloss,hair,hand,head,hump,leg,lock,mane,metal,neck,pelvis,rubber,shoe,sides,start,tone,type Parts,type Skin,type Made,wood,worn,yoke } from "./figures";

const {sin,cos,PI,abs,max,min}=Math;
const each=(f:(s:number)=>void)=>sides.forEach(f);
type Trunk=ReturnType<typeof body>;
// A jacket is one sheet that stops short of itself at the front. `x` says how far open it hangs at each height, and below nothing how far one side is buttoned over the other.
type Coat={c:RGB;d?:number;grow?:number;hem:number;x:(y:number)=>number;top?:number;fold?:number;flare?:(y:number)=>number;rows?:number;cols?:number;j?:(a:number,y:number)=>number;m?:number;paint?:(a:number,y:number,x:number,z:number)=>RGB|undefined};
export function coat(p:Parts,B:Trunk,o:Coat){
  const g=o.grow??.016;p.c.pen(p.chest,o.m??cloth,o.c,o.d??0);
  B.wrap({grow:g,from:o.hem,to:o.top??.488,rows:o.rows??20,cols:o.cols??44,fold:o.fold??.004,flare:o.flare,j:o.j,paint:o.paint,hem:1,gap:y=>{const x=o.x(y);return x<=0?x*8:Math.asin(clamp(x/B.at(PI/2,y,g)[0],.004,.95)**1.25)}});
}
// Two lapels and a collar that rolls over behind the neck.
export function lapels(p:Parts,B:Trunk,o:{c:RGB;d?:number;x:(y:number)=>number;low:number;g:number;wide:number;notch?:number;up?:number;m?:number}){
  p.c.pen(p.chest,o.m??cloth,o.c,o.d??0);const {low,g,wide,notch=.4,up=1}=o,peak=low+(.44-low)*(.62+.0*notch);
  each(s=>B.sew(5,9,g,(u,v)=>{const y=mix(low,.456,v),w=wide*(y<peak?smooth((y-low)/(peak-low))**.7:mix(1,.74,(y-peak)/(.45-peak))-(notch*.45*hump(y-peak-.018,.012))),x=max(.002,o.x(y)-.004)+w*u;return [s*x,y+u*(y<peak?.012:-.006)*wide*10*.8,.007+.006*sin(u*PI),tone(o.c,.93+.12*u)]}));
  // It stands on the cloth behind the neck, folds over, and runs down into the lapels.
  p.c.sheet(25,7,(u,_v,_i,k)=>{const e=u*2-1,a=PI+e*2.2,end=smooth((abs(e)-.55)/.45),back=max(0,-cos(a)),[x,y,z]=B.at(a,mix(.474,.45,end),g-.006),q=[-.012,-.009,-.001,.007,.014,.017,.01][k]+.004*end,h=[-.3,.45,.9,1,.6,-.1,-.25][k]*(.026+.01*back)*mix(up,.35,end);return [x+Math.sin(a)*q,y+h+(k>3?-.006*back:0),z+cos(a)*q,tone(o.c,.88+.16*clamp(h*24))]});
}
export const button=(p:Parts,B:Trunk,x:number,y:number,g:number,c:Paint,r=.009,m=enamel)=>{p.c.pen(p.chest,m,c);p.c.brick(...B.face(x,y,g),r*2,r*2,.008,.7)};
export const ring=(p:Parts,j:number,m:number,c:Paint,at:XYZ,r:number,w:number,flat=1,n=16)=>{p.c.pen(j,m,c);p.c.tube(Array.from({length:n+1},(_,i)=>{const a=i/n*PI*2;return [at[0]+sin(a)*r,at[1]+cos(a)*r*flat,at[2],w] as [number,number,number,number]}),6,[0,0,1],false)};

// Where a close beard grows: under the cheekbone, round the mouth, thinning out into the cheek.
export const grows=(x:number,y:number,soft:number)=>{const cheek=.088+.052*smooth((x-.03)/.05),low=smooth((cheek-y)/soft),tash=y>.0725&&x<.04?smooth((.0935-y)/.01)*smooth((.04-x)/.008):0;return (1-hump(y-.0675,.006)*(x<.025?1:0))*max(low*(y>.0725?smooth((x-.024)/.012):1),tash)};
// Every figure is made a few strokes at a time, so nobody ever drops a frame for a new coat.
export type Sculpting=Generator<void,Made>;
function* vale(guise=false):Sculpting{
  const p=start(.98,.86,0,.93,.93,1.06,.98),B=body(p),{c}=p,skin="#d2b09b",suit=rgb("#b4b8bc"),polo=rgb("#20242e"),L=1.0,k=yield* head(p,{skin,jaw:.9,wide:.96,long:L,chin:1.15,brow:.7,cheek:1.35,blush:.5,age:.35,nose:[1,.82,1.25],eye:[.98,.74,.5,.45],iris:"#6d8795",brows:[.72,-.25,.7,"#8a7454"],lips:[.62,.95,.22]});
  yield;neck(p,skin,.94);
  yield;const fair=rgb("#a08660"),tint=(a:number,t:number)=>blend(fair,rgb("#cbb58d"),.35+.3*sin(a*17+t*2));
  yield;yield* hair(p,k,{line:a=>.8+.08*smooth((a+.2)*3)+.55*smooth((abs(a)-.7)/.6)+.42*smooth((abs(a)-1.75)/.6),lift:(a,t)=>.008+.012*hump(t-.45,.4)*(a>-.5?1:.5),paint:tint,comb:(a,t)=>a*16+Math.sin(a)*t*7},L);
  yield;for(let i=0;i<13;i++){const e=i/12,z=sin(i*5.3)*.5;lock(p,k,[[-.62+e*.12,.9-e*.55,.002],[-.2+e*.3,.72-e*.4,.019-.004*e],[.55+e*.4,.68-e*.18,.021],[1.15+e*.55,.98,.014],[1.5+e*.8,1.34+z*.04,.006]],.0145,.006,tint(z,.6),L)}
  // Round glasses. He looks over them when he is pleased, which is never.
  yield;for(const s of sides){const [x,y,z]=k.front(s*.034,.15,.0235);c.on(p.head,p.b.big);ring(p,p.head,chrome,"#c8a96a",[x,y,z],.0245,.0016,1,22);c.pen(p.head,chrome,"#c8a96a").tube([[s*.058,y+.006,z-.001,.0014],[s*.088,y+.008,z-.03,.0014],[s*.093,y+.006,-.002,.0014],[s*.092,y,-.016,.0014]],5)}
  yield;c.tube([[-.0105,.152,k.front(0,.152,.017)[2],.0014],[0,.156,k.front(0,.156,.017)[2],.0014],[.0105,.152,k.front(0,.152,.017)[2],.0014]],5);
  yield;c.o=[0,0,0];c.k=1;c.pen(p.chest,cloth,polo).sheet(24,8,(u,v,_i,n)=>{const a=u*PI*2;if(n<2)return [...B.at(a,[.462,.483][n],.0075),tone(polo,.95)];const r=[0,0,.0665,.0625,.0635,.0655,.063,.052][n],y=[0,0,.494,.503,.512,.523,.531,.525][n];return [sin(a)*r,p.H+y+.004*-cos(a),cos(a)*r-.012,tone(polo,.9+.14*(n%2))]},true);
  yield;B.wrap({grow:.006,from:.06,to:.486,rows:13,cols:26,fold:.002});
  yield;const gap=(y:number)=>y>.095?-.012+.093*smooth((y-.095)/.31):-.012+.075*smooth((-.01-y)/.15);coat(p,B,{c:suit,grow:.0175,hem:-.15,x:gap,rows:26,cols:48,fold:.0022,flare:y=>.012*smooth((.04-y)/.18)});
  yield;lapels(p,B,{c:tone(suit,1.05),x:gap,low:.1,g:.0225,wide:.05,notch:.7});for(const y of [.095,.02])button(p,B,.012+(y<.05?.008:0),y,.026,"#5d6166",.0075);
  yield;c.pen(p.chest,cloth,"#e9e6df");B.sew(6,4,.024,(u,v)=>[.088+u*.04,.318+v*(.01+.01*abs(sin(u*5))),.003]);each(s=>{c.pen(p.hips,cloth,tone(suit,.93));B.sew(5,3,.028,(u,v)=>[s*(.085+u*.055),-.035+v*.02,.0035],1,p.hips)});
  for(const s of sides){yield;arm(p,s,{c:suit,loose:1.12,to:.212,fold:.002,cuff:[1.0,polo,0,.01]});hand(p,s,{skin,ring:s<0?"#c8a96a":undefined});yield;leg(p,s,{c:suit,top:.086,knee:.062,hem:.06,to:p.shin+.018,fold:.0016});shoe(p,s,{kind:"dress",c:"#33211a",sole:"#1b1310"})}
  if(guise){const loud=rgb("#d9502f"),open=(y:number)=>.012+.085*smooth((y-.06)/.36);yield;coat(p,B,{c:loud,grow:.031,hem:-.075,x:open,rows:20,cols:48,fold:.004,flare:y=>.016*smooth((.05-y)/.15)});lapels(p,B,{c:tone(loud,1.12),x:open,low:.13,g:.036,wide:.06,notch:.5,up:.8});
    // Hibiscus. He asked for the quiet one.
    yield;for(let i=0;i<44;i++){const e=i%2?1:-1,x=((i*.618)%1*2-1)*.17,y=-.05+((i*.382+.1)%1)*.44,r=.021+.014*((i*.77)%1);if(e>0&&abs(x)<open(y)+.024)continue;c.o=[0,0,0];c.pen(p.chest,cloth,["#f3e2bd","#f0b03c","#2f8f86"][i%3]).sheet(11,2,(u,v)=>{const a=u*PI*2+i,q=v*r*(.62+.38*abs(cos(a*2.5)));return [...B.face(x+sin(a)*q,y+cos(a)*q,.047+(y<.04?.016*smooth((.05-y)/.15):0)+(v?0:.001),e),undefined,y>.065?p.chest:p.hips]})}
    yield;each(s=>arm(p,s,{c:loud,loose:1.5,to:.15,fold:.004}))}
  yield;pelvis(p,suit);return yield* fin(p,"vale");
}
export const suits:Record<string,()=>Sculpting>={
  *zip(){
    const p=start(1,.98,0,1,1,1,1.04),B=body(p),{c}=p,skin="#b88b6c",pants=rgb("#33363c"),k=yield* head(p,{skin,jaw:1.05,wide:1.03,long:.935,brow:.8,iris:"#7a4f2b",eye:[1.2,1.12,.3,.5],brows:[1.05,.35,1.1,"#2b1f1a"],nose:[.88,1,.75],lips:[1,1,.15],beard:["#3a2a22",(x,y,a)=>a<-.1?0:.2*smooth((.095-y)/.03)*smooth((a+.1)*4)*(1-hump(y-.068,.007)*(x<.024?1:0))]});
    yield;neck(p,skin);
    // Hair that was cut a while ago and slept on since.
    yield;const dark:RGB=[43,31,27],top=(a:number,t:number)=>blend(dark,[86,60,44],.35*hump(t-.5,.35)+.2*sin(a*5+t*3));
    yield;yield* hair(p,k,{line:a=>1.0+.42*smooth((abs(a)-.7)/.6)+.42*smooth((abs(a)-1.75)/.7)-.12*hump(abs(a)-1.2,.2),lift:(a,t)=>.016*(1-smooth((t-.5)/1.1))+.009+.004*sin(a*7+t*9),paint:top,comb:(a,t)=>a*22+t*8},.935);
    yield;const q=(i:number,s=1)=>sin(i*12.9898*s)*.5;
    yield;for(let i=0;i<22;i++){const a=-1.2+i*.114,z=q(i),y=q(i,5),sweep=.34+z*.5;lock(p,k,[[a*.5+.3,.2,.022],[a*.75+.16,.45+y*.1,.038+y*.018],[a+sweep*.3,.76+y*.08,.041+z*.02],[a+sweep*.75,.97+y*.14,.03+z*.012],[a+sweep*1.15,1.06+y*.26,.024+abs(z)*.034]],.0135+abs(y)*.008,.0075,blend(dark,[104,74,54],.25+z*.5),.935)}
    yield;for(let i=0;i<20;i++){const a=1.3+i*.197,z=q(i,3),y=q(i,7);lock(p,k,[[a,.3+z*.2,.022],[a+z*.15,.75,.03+y*.012],[a+z*.35,1.14,.021],[a+z*.5,1.4+y*.2,.012+abs(z)*.02]],.0155,.0085,blend(dark,[88,62,46],.2+z*.4),.935)}
    // The hoodie: big, soft and washed too often. Dye 1.
    yield;const soft:RGB=[255,255,255],shade=(a:number,y:number):RGB=>tone(soft,.93+.07*smooth((y+.02)*8)-.12*hump(y-.028,.012));
    yield;c.pen(p.chest,cloth,soft,1);B.wrap({grow:.026,from:.0,to:.478,rows:24,cols:44,fold:.0062,flare:y=>.012*hump(y-.05,.045)-.004*smooth((.012-y)/.02),paint:shade});
    yield;c.pen(p.hips,cloth,tone(soft,.84),1);B.wrap({grow:.0195,from:-.05,to:.004,rows:5,cols:72,fold:.001,j:()=>p.hips,hem:1,paint:a=>tone(soft,.78+.14*(sin(a*36)>0?1:0))});
    yield;c.pen(p.chest,cloth,tone(soft,.96),1);B.sew(13,7,.03,(u,v)=>{const y=mix(.02,.155,v),w=mix(.118,.074,smooth((v-.25)*1.5));return [(u*2-1)*w,y,.009+.008*sin(u*PI)*(1-v),tone(soft,.95-.22*smooth((abs(u*2-1)-.9)*10))]});
    yield;hood(p,soft,1);c.pen(p.chest,cloth,tone(soft,.8),1);B.wrap({grow:.004,from:.4,to:.476,rows:5,cols:28,fold:0});
    yield;each(s=>{const q=B.face(s*.035,.425,.047),e=B.face(s*.043,.285,.036);c.pen(p.chest,cloth,"#d9d4c8").tube([[...q,.0036],[q[0]+s*.004,(q[1]+e[1])/2,(q[2]+e[2])/2+.006,.0036],[...e,.0036],[e[0],e[1]-.012,e[2],.0046]],6)});
    for(const s of sides){yield;arm(p,s,{c:soft,d:1,loose:1.13,to:.205,fold:.005,cuff:[1.0,tone(soft,.8),1,.036]});hand(p,s,{skin});yield;
      leg(p,s,{c:pants,top:.093,knee:.071,hem:.05,fold:.005,stack:1.6,stripe:["#8d8f90",.2,0],to:p.shin-.03});shoe(p,s,{c:"#c9c5ba",sole:"#ded8ca",lace:"#efeade",toe:"#b9b4a8"})}
    yield;pelvis(p,pants,{grow:.01});return yield* fin(p,"zip");
  },
  *khan(){
    const p=start(1.2,1.0,.1,1,1.07,1.08,1.05),B=body(p),{c}=p,skin="#9b7259",wool=rgb("#2f333e"),silk=rgb("#e9dcc2"),night=rgb("#26221f");
    yield;const k=yield* head(p,{skin,jaw:1.08,long:.965,chin:1.35,brow:1.75,cheek:1.25,age:1,nose:[1.12,1.12,1.5,1],eye:[.96,.86,-.15,1],iris:"#4a2e18",brows:[1.75,.45,1.2,"#2a221e",.5],lips:[.85,1.02,-.05],
      beard:["#6d6661",(x,y,a)=>a<-.3?0:grows(x,y,.024)*.8],more:[[.0028,.026,.012,.2,.008]]});
    yield;neck(p,skin,1.08,.2);yield* bristle(p,k,620,(x,y)=>grows(x,y,.034),(x,y,r)=>blend(rgb("#5b5450"),rgb("#d8d3cb"),clamp(.25+r*.75+.35*hump(x,.018)*(y<.06?1:0)-.3*smooth((x-.05)/.03))));
    // Swept back from the forehead, silver at the temples and in one broad streak.
    yield;const silver=rgb("#c4beb5"),mid=rgb("#6e6863"),tint=(a:number,t:number)=>blend(blend(night,mid,.75*smooth((abs(a)-.6)/.6)),silver,clamp(.75*smooth((abs(a)-.95)/.4)*smooth((t-.6)/.5)+.55*hump(a-.34,.2)));
    yield;yield* hair(p,k,{line:a=>.66+.05*cos(a*3)+.6*smooth((abs(a)-.62)/.55)+.55*smooth((abs(a)-1.7)/.7),lift:(a,t)=>.009+.02*hump(t-.35,.42)+.016*hump(t-1.3,.5)*max(0,-cos(a)),paint:tint,comb:(a,t)=>a*22-t*2},.965);
    yield;const back=(a:number,z:number,w:number,th:number,c:RGB,up=0)=>{const e=a>.06?1:-1,o=abs(a-.06);lock(p,k,[[a,.72+.16*abs(a)+z*.05,-.004],[a+.02*e,.6,.013+up],[a+.1*e,.44,.029+z*.005+up],[a+(.5+o*.2)*e,.36,.036+z*.004+up],[e*(1.9+o*.45),.62,.029+up],[e*(2.3+o*.3),1.02,.024+up],[e*(2.5+o*.3)+z*.1,1.42+z*.08,.014+up]],w,th,c,.965)};
    yield;for(let i=0;i<14;i++){const a=-1.08+i*.166,z=sin(i*7.7)*.5;back(a,z,.022,.0055,tint(a,.75))}
    // One hair at a time on top: some dark, some gone silver, none of them in a stripe.
    yield;for(let i=0;i<46;i++){if(i===23)yield;const r=sin(i*78.2)*.5+.5,a=-1.1+i*.0478,g=smooth((abs(a)-.5)/.6)*.6+hump(a-.34,.3)*.5;back(a,sin(i*3.3),.0032,.0024,blend(r<.35+g*.65?silver:night,mid,r*.4),.0035+r*.003)}
    yield;each(s=>{for(let i=0;i<13;i++){const a=s*(1.02+i*.085),r=sin(i*5.7)*.5+.5;lock(p,k,[[a,1.02+i*.016,.003],[a+s*.28,1.0,.017],[a+s*.6,1.12,.019],[a+s*.85,1.4,.011+r*.004]],i%2?.0062:.0125,i%2?.004:.007,blend(silver,mid,.15+.55*r),.965)}});
    // Open collar, open coat. Nobody has ever told him to button up.
    yield;const vee=(y:number)=>-.01+.0665*smooth((y-.255)/.21)**1.1;coat(p,B,{c:silk,grow:.008,hem:.055,x:vee,top:.47,fold:.004,cols:40});
    yield;each(s=>B.sew(5,6,.014,(u,v)=>{const y=mix(.462-.0*u,.365+u*.02,v),x=vee(y)+(.052*u)*(1-v*.55)+.004;return [s*x,y+u*.018*(1-v),.007+.012*(1-v),tone(silk,1.03-.1*u)]}));for(const y of [.235,.17,.1])button(p,B,.004,y,.014,"#b9a888",.0055);
    yield;const rear=c.bone("CoatB",p.hips,[0,p.H+.02,-.05]),J=[0,1].map(i=>[c.bone("CoatF"+"LR"[i],p.hips,[(i?1:-1)*.085,p.H+.02,.05]),rear]),gap=(y:number)=>y>.06?.052+.042*smooth((y-.06)/.4):.052+.02*smooth((.06-y)/.4);
    yield;coat(p,B,{c:wool,grow:.027,hem:-.47,x:gap,rows:34,cols:56,fold:.0055,flare:y=>.085*smooth((.05-y)/.55),j:(a,y)=>y>.065?p.chest:y>-.03?p.hips:J[sin(a)<0?0:1][cos(a)>-.12?0:1],paint:(a,y)=>{const e=abs(a>PI?a-PI*2:a);return tone(wool,1-.18*hump(e-PI,.03)*(y<-.05?1:0))}});
    yield;lapels(p,B,{c:tone(wool,1.18),x:gap,low:.055,g:.033,wide:.082,notch:.5,up:2.1});each(s=>{c.pen(p.hips,cloth,tone(wool,1.12));B.sew(6,4,.031,(u,v)=>[s*(.118+u*.05),-.02-v*.028-u*.012,.007],1,p.hips)});
    for(const s of sides){yield;arm(p,s,{c:wool,loose:1.13,to:.208,fold:.0045,cuff:[1.04,silk,0,.016]});hand(p,s,{skin,ring:s>0?"#d9b25a":undefined});yield;leg(p,s,{c:rgb("#17191f"),top:.09,knee:.066,hem:.064,to:p.shin+.014,fold:.003});shoe(p,s,{kind:"dress",c:"#2a1a14",sole:"#17120f"})}
    yield;pelvis(p,rgb("#17191f"),{belt:["#1c1512","#c9a24e"]});return yield* fin(p,"khan");
  },
  *invoice(){
    const p=start(1.06,.94,0,1,1.05,1.05,1.02),B=body(p),{c}=p,black=rgb("#1a1b20"),hard="#c9c3b4",pad=rgb("#8a4a2c"),strap="#23252b",k=yield* head(p,{plain:true,skin:"#17181c",ears:false});
    yield;neck(p,"#17181c",1.05);
    // The mask: one smooth lacquered shell. You see the street in it, never him.
    yield;c.on(p.head,p.b.big).pen(p.head,gloss,"#571318");c.sheet(33,19,(u,v,i,n)=>{const w=u*2-1,y=mix(.004,.262,v),lim=1.42-.25*smooth((y-.2)/.06)-.3*smooth((.05-y)/.05),a=w*lim,yy=clamp(y,.03,.262),[W,f,b]=k.part(yy),q=(f+b)/2+.004,out=.0125+.012*hump(a,.5)*hump(y-.12,.07)+.004*hump(a,.12)-(i===0||i===32||n===0||n===18?.012:0),low=smooth((.03-y)/.026);return [Math.sign(a)*abs(sin(a))**.87*(W+out)*(1-low*.28),y,q+cos(a)**.87*(f-q+out)-low*.012]});
    yield;each(s=>c.pen(p.head,rubber,strap).tube(Array.from({length:9},(_,i)=>{const a=1.15+i/8*2,[w,f,b]=k.part(.18);return [s*sin(a)*(w+.007),.17+.014*max(0,-cos(a)),(cos(a)>0?cos(a)*f:-cos(a)*b)+cos(a)*.007,.003,.0095] as [number,number,number,number,number]}),6,[0,1,0]));
    yield;c.o=[0,0,0];c.k=1;
    // A race driver's neck roll, with the bow tie on top of it.
    yield;c.pen(p.chest,cloth,pad).tube(Array.from({length:23},(_,i)=>{const a=PI+(i/22*2-1)*3.0;return [sin(a)*.088,p.H+.494+.012*max(0,-cos(a)),cos(a)*.08-.012,.026,.028,tone(pad,i%3?1:.72)] as [number,number,number,number,number,RGB]}),10,[0,1,0]);
    yield;const vest=rgb("#8b8f94");c.pen(p.chest,cloth,vest);B.wrap({grow:.012,from:.04,to:.465,rows:22,cols:30,fold:.001,paint:(a,y)=>tone(vest,(y*22%1)<.22?.55:1)});each(s=>c.pen(p.chest,rubber,strap)&&B.sew(4,9,.018,(u,v)=>[s*(.036+.02*u),mix(.05,.45,v),.006]));
    yield;const gap=(y:number)=>y>.05?-.012+.116*smooth((y-.05)/.3):-.012+.07*smooth((-.02-y)/.12);coat(p,B,{c:black,grow:.027,hem:-.13,x:gap,rows:24,flare:y=>.014*smooth((.03-y)/.14)});
    yield;lapels(p,B,{c:rgb("#2b2c33"),x:gap,low:.055,g:.032,wide:.058,notch:.0,up:.55,m:gloss});button(p,B,.012,.05,.036,"#0d0d10",.009,gloss);
    yield;each(s=>{c.pen(p.chest,cloth,"#0f1013");c.ball(s*.027,p.H+.462,.107,.024,.017,.011,.8,10,6,(x,y,z)=>[x,y*(.55+.45*x*s),z])});c.brick(0,p.H+.462,.111,.016,.02,.018);
    for(const s of sides){yield;const i=s<0?0:1;arm(p,s,{c:black,loose:1.14,to:.2,cuff:[1.05,rgb("#eee8da"),0,.02]});hand(p,s,{glove:"#1f2024",m:rubber});yield;
      leg(p,s,{c:black,top:.088,knee:.066,hem:.062,to:p.shin-.02,stripe:["#34353d",.13,0]});shoe(p,s,{kind:"boot",c:"#1b1a1c",sole:"#0f0f11",shaft:.13,m:rubber});
      // Hard guards on the good trousers.
      // Each is a shell bent round the limb, a finger clear of the cloth and turned in at its edge.
      const guard=(J:number,f:number,r:number,h:number,y=0)=>{c.on(J).pen(J,gloss,hard).sheet(15,11,(u,v,n,k)=>{const rim=n===0||n===14||k===0||k===10,w=u*2-1,e=v*2-1,a=w*1.25*(1-.26*e*e),q=r+(rim?-.012:.006+.012*(1-w*w)*(1-e*e));return [f*sin(a)*q,y-e*h,f*cos(a)*q,tone(rgb(hard),!rim&&abs(e)>.5&&abs(e)<.7?.7:1)]})};
      guard(p.l.Knee[i],1,.076,.084,-.012);guard(p.l.Elbow[i],-1,.073,.062,-.012);
      c.on(p.l.Hand[i]).pen(p.l.Hand[i],gloss,hard).brick(s*.022,-.05,0,.012,.05,.07,.4)}
    yield;pelvis(p,black,{belt:[strap,"#9a9da2"]});return yield* fin(p,"invoice");
  },
  vale:()=>vale(),
  // The same man, with a holiday shirt buttoned over the suit.
  guise:()=>vale(true),
  *gupta(){
    const p=start(.93,1.02,.3,1.1,.94,.92,1.06,.7),B=body(p),{c}=p,skin="#906a54",teal=rgb("#15595c"),deep=rgb("#0e3c42"),gold=rgb("#d3a03f"),L=.93,k=yield* head(p,{skin,jaw:1.02,wide:1.02,long:L,brow:.7,cheek:1.3,age:.9,nose:[.94,1.05,.8,.6],eye:[1.02,.92,.2,.9],iris:"#3d2515",brows:[.85,.25,1.15,"#6d655e"],lips:[1.02,.98,.12,"#8a4038"]});
    yield;neck(p,skin,.95);
    yield;const silver=rgb("#bcb8b2"),tint=(a:number,t:number)=>blend(silver,rgb("#6e6a68"),.45*hump(a,.12)*0+.3*sin(a*21+t)**2);
    yield;yield* hair(p,k,{line:a=>.86+.55*smooth((abs(a)-.6)/.6)+.4*smooth((abs(a)-1.75)/.6),lift:(a,t)=>.01+.006*hump(t-.8,.4)+.003*(1-hump(a,.05)),paint:tint,comb:(a,t)=>a*26+Math.sign(a)*t*8},L);
    yield;each(s=>{for(let i=0;i<7;i++){const e=i/6;lock(p,k,[[s*.04,.84-e*.5,.0],[s*(.55+e*.2),.8-e*.3,.014],[s*(1.35+e*.3),1.12-e*.25,.017],[s*(2.3+e*.2),1.15-e*.1,.016],[s*3.0,.98,.022]],.0145,.006,tint(i,1),L)}});
    yield;c.on(p.head,p.b.big).pen(p.head,mane,silver);c.ball(0,.222*L,-.142,.052,.05,.045,1,18,12,(x,y,z)=>{const r=1+.07*sin(Math.atan2(y,x)*5+z*7);return [x*r,y*r,z,tone(silver,.8+.25*(r-.93)/.14)]});
    yield;ring(p,p.head,cloth,teal,[0,.21*L,-.116],.036,.006,1,16);
    yield;each(s=>{c.pen(p.head,chrome,gold).ball(s*.0975,.108*L,-.004,.0065,.0085,.0065);ring(p,p.head,chrome,gold,[s*.099,.094*L,-.004],.0085,.0018,1,14)});const stud=k.front(.0165,.0985);c.pen(p.head,chrome,gold).ball(stud[0],stud[1],stud[2]+.001,.0022,.0022,.0022,1,6,4);const dot=k.front(0,.196);c.pen(p.head,rubber,"#7a1d22").ball(dot[0],dot[1],dot[2],.0042,.0042,.0018,1,10,5);
    // The blouse, then five metres of silk that have never once got in her way.
    yield;c.pen(p.chest,cloth,deep);B.wrap({grow:.008,from:.12,to:.452,rows:14,cols:32,fold:.0018,paint:(_a,y)=>y>.438?gold:deep,hem:1});c.pen(p.chest,flesh,skin);B.wrap({grow:0,from:.05,to:.14,rows:5,cols:28,fold:0});
    yield;const {H,thigh}=p,fall=(a:number,y:number)=>{const front=hump(sin(a)/(cos(a)>0?1:9),.33)*(cos(a)>0?1:0);return .0085*sin(a*(front>.3?64:18)+y*2)*(front>.3?.8:.55)*smooth((.06-y)/.25)};
    yield;c.o=[0,0,0];c.k=1;c.pen(p.hips,cloth,teal).sheet(96,24,(u,v,_i,n)=>{const a=u*PI*2,y=n===23?-H+.052:mix(.105,-H+.045,v),t=smooth((.1-y)/.35),w=mix(.158,.2+.02*v,t)*p.b.hi,d=mix(.118+p.b.belly*.06,.165+.02*v,t),f=fall(a,y)-(n===23?.012:0),edge=y<-H+.12,s=sin(a);return [Math.sign(s)*abs(s)**.85*(w+f),H+y,cos(a)*(d+f)+.002,edge?tone(gold,y<-H+.105&&y>-H+.095?.7:.96+f*16):tone(teal,.94+f*26),y>-.05||abs(s)<.22&&cos(a)<0&&y>-thigh?p.hips:y>-thigh-.02?p.l.Thigh[s<0?0:1]:p.l.Knee[s<0?0:1]]},true);
    yield;const silk=(u:number,v:number):RGB=>{const e=min(u,1-u);return e<.1?tone(gold,e>.06&&e<.075?.7:1):tone(teal,.97+.13*sin(u*44+v*3))};
    yield;c.pen(p.chest,cloth,teal);const band=(s:number,x0:number,x1:number,w0:number,w1:number,y0:number,lift:number)=>B.sew(26,17,.013,(u,v)=>{const y=mix(y0,.462,v),x=mix(x0,x1,smooth(v*1.05)),w=mix(w0,w1,v**.8);return [clamp(x+(u*2-1)*w,-.182,.182),y+.02*(u-.5)*(1-v),lift+.0045*sin(u*44+v*3)+.012*(1-v)*smooth(v*3),silk(u,v)]},s);
    yield;band(1,-.045,.074,.135,.036,.03,.008);band(-1,.105,.074,.075,.036,-.1,.02);c.sheet(17,11,(u,v)=>{const e=v*2-1,y=mix(mix(.49,.47,u),.452,abs(e)**1.6),q=[1,-1].map(s=>B.face(mix(.038,.11,u),y,.026,s));return [q[0][0],q[0][1]+.004*sin(u*44)+.006*(1-e*e),mix(q[0][2],q[1][2],smooth(v*1.0)),silk(u,v)]});
    // Its loose end hangs from the shoulder behind her.
    yield;c.o=[0,0,0];c.sheet(17,12,(u,v)=>{const x=.115+(u*2-1)*mix(.075,.085,v),y=mix(-.02,-.42,v);return [x,H+y,-.155-.03*v+.008*sin(u*22+v*4),v>.86?tone(gold,v>.92?1:.75):silk(u,v),p.hips]});
    yield;c.pen(p.chest,chrome,gold);B.sew(4,4,.026,(u,v)=>[.096+u*.02,.405+v*.02,.006]);
    for(const s of sides){yield;const i=s<0?0:1;arm(p,s,{bare:[skin],c:deep,to:.13,loose:1.16,fold:.0015});hand(p,s,{skin,wrap:"#d9d0bd",half:skin});yield;leg(p,s,{c:deep,top:.08,knee:.056,hem:.05});shoe(p,s,{kind:"dress",c:"#8a5a2f",sole:"#3a261a"});
      // Boxing wraps, wound the way she was taught in 1974.
      c.on(p.l.Elbow[i]).pen(p.l.Elbow[i],cloth,"#d9d0bd").sheet(16,18,(u,v)=>{const a=u*PI*2,y=mix(-.115,-.246,v),r=mix(.039,.0285,v)+.0028*(((y*62+u)%1+1)%1);return [sin(a)*r,y,cos(a)*r*1.04,tone(rgb("#d9d0bd"),.82+.22*(((y*62+u)%1+1)%1))]},true);
      ring(p,p.l.Elbow[i],chrome,gold,[0,0,0],.001,.0005,1,3)}
    yield;return yield* fin(p,"gupta");
  },
  *duke(){
    const p=start(1.2,1.62,1.15,1.2,1.2,.8,1.12),B=body(p),{c}=p,skin="#d3a68a",white=rgb("#ebe4d3"),gold="#d9a63a",k=yield* head(p,{skin,jaw:1.32,wide:1.08,chin:1.1,cheek:1.7,brow:.8,age:.5,nose:[.92,1.25,.9],lips:[.95,1.2,.75],brows:[1.1,.3,1.6,"#a37a35"],iris:"#4d6a7a",eye:[.95,.86,0,.8]});
    yield;neck(p,skin,1.42);
    yield;const blond=rgb("#d3a24a"),tint=(a:number)=>blend(blond,rgb("#f0d18a"),.4+.4*sin(a*15));
    yield;yield* hair(p,k,{line:a=>.86+.55*smooth((abs(a)-.7)/.6)+.42*smooth((abs(a)-1.75)/.6),lift:(a,t)=>.014+.05*hump(t-.55,.45)*max(0,cos(a)),paint:tint,comb:a=>a*24});
    yield;for(let i=0;i<13;i++){const e=i/12*2-1;lock(p,k,[[e*.72,.98,-.006],[e*.8,.9,.026],[e*.88,.74,.064],[e*.98,.5,.082],[e*1.4,.28,.062],[e*2.1,.55,.034],[e*2.5,.85,.008]],.019,.013,tint(i))}
    yield;shades(p,k,gold,"#1a1512");
    yield;c.pen(p.chest,cloth,"#f5f0e4");B.wrap({grow:.004,from:.05,to:.486,rows:12,cols:30,fold:.001});
    yield;const gap=(y:number)=>y>.1?-.012+.106*smooth((y-.1)/.3):-.012+.08*smooth((-.01-y)/.14);coat(p,B,{c:white,grow:.017,hem:-.14,x:gap,rows:24,cols:48,fold:.003,flare:y=>.012*smooth((.04-y)/.18)});
    yield;lapels(p,B,{c:tone(white,.97),x:gap,low:.105,g:.022,wide:.075,notch:.6});for(const y of [.1,.02])button(p,B,.014,y,.026,gold,.011,chrome);
    yield;c.pen(p.chest,cloth,"#c98f2e");B.sew(5,12,.008,(u,v)=>{const y=mix(.09,.44,v),w=mix(.043,.016,v);return [(u*2-1)*w,y,.002+(.005+.008*sin(u*PI))*smooth((v-.22)*5)]});c.pen(p.chest,cloth,"#b87f24").ball(...B.face(0,.442,.017),.0215,.018,.0085,1,12,8);each(s=>c.pen(p.chest,cloth,"#f5f0e4")&&B.sew(4,4,.008,(u,v)=>[s*(.004+u*.06),.478-u*.012-v*(.034-u*.012),.012]));
    yield;each(s=>{c.pen(p.chest,chrome,gold).tube(Array.from({length:7},(_,i)=>{const t=i/6;return [...B.face(s*mix(.1,0,t),mix(.4,.245,t),.027+.004*sin(t*PI)),.0045] as [number,number,number,number]}),6)});c.pen(p.chest,chrome,gold).ball(...B.face(0,.235,.036),.02,.02,.006,1,14,6);
    yield;for(let i=0;i<9;i++){const a=i*2.4,r=.006+i*.0022,q=B.face(-.135+sin(a)*r,.315+cos(a)*r,.034-i*.0012);c.pen(p.chest,cloth,i<3?"#7c1420":"#a81e2c").ball(...q,.011,.011,.006,1,8,5)}
    for(const s of sides){yield;arm(p,s,{c:white,loose:1.08,to:.21,fold:.003,cuff:[1.0,rgb("#f5f0e4"),0,.016]});hand(p,s,{skin,ring:gold});yield;leg(p,s,{c:white,top:.1,knee:.078,hem:.076,to:p.shin+.016,fold:.003});shoe(p,s,{kind:"dress",c:"#a5762f",sole:"#2a1d12"})}
    yield;pelvis(p,white);return yield* fin(p,"duke");
  },
  *nana(){
    const p=start(.96,1.2,.5,1.16,1.02,.82,1.1,.6),B=body(p),{c}=p,skin="#966c52",denim=rgb("#3a617f"),rose=rgb("#c9728a"),L=.92,k=yield* head(p,{skin,jaw:1.14,wide:1.05,long:L,cheek:1.7,brow:.7,age:1,nose:[.95,1.25,.6],eye:[1.05,.95,.1,.9],iris:"#3f2a1a",brows:[.95,.35,1.3,"#d8d2c8"],lips:[.8,1.1,.7]});
    yield;neck(p,skin,1.05);const white=rgb("#e2ddd4"),tint=(a:number,t:number)=>blend(white,rgb("#a9a39c"),.35*sin(a*13+t*3)**2);
    yield;yield* hair(p,k,{line:a=>.86+.6*smooth((abs(a)-.6)/.6)+.42*smooth((abs(a)-1.75)/.6),lift:(a,t)=>.017+.004*sin(a*11)+.008*hump(t-.6,.4),paint:tint,comb:(a,t)=>a*22+t*3},L);
    yield;c.on(p.head,p.b.big).pen(p.head,mane,white).ball(0,.305*L,-.055,.058,.05,.055,1,18,12,(x,y,z)=>{const r=1+.08*sin(Math.atan2(z,x)*5+y*6);return [x*r,y*r,z*r,tone(white,.78+.3*(r-.92)/.16)]});for(let i=0;i<7;i++)lock(p,k,[[-.7+i*.23,.84,.004],[-.8+i*.26,.72,.03],[-.95+i*.3,.55,.03],[-1+i*.33,.4,.022]],.014,.009,tint(i,2),L);
    // Goggles pushed up, headset on. Somebody has to talk to the driver.
    yield;each(s=>{const [x,y,z]=k.front(s*.042,.228,.026);ring(p,p.head,metal,"#a5702c",[x,y,z],.031,.0065,.92,18);c.pen(p.head,gloss,"#5a8794").ball(x,y,z-.003,.028,.026,.008,1,16,6)});c.pen(p.head,rubber,"#4a3324").tube(Array.from({length:25},(_,i)=>{const a=mix(.66,PI*2-.66,i/24),q=k.part(.215);return [sin(a)*(q[0]+.033),.222*L+.004,cos(a)*(cos(a)>0?q[1]:-q[2])+cos(a)*mix(.036,.024,max(0,cos(a))),.0035,.012] as [number,number,number,number,number]}),6,[0,1,0]);{const z=k.front(0,.226,.028)[2];c.tube([[-.013,.226*L,z-.002,.004,.006],[0,.228*L,z,.004,.006],[.013,.226*L,z-.002,.004,.006]],6,[0,1,0])}
    yield;headset(p,k,"#23262d","#c9728a",L,true,.178);
    yield;c.o=[0,0,0];c.k=1;c.pen(p.chest,cloth,rose);B.wrap({grow:.012,from:-.02,to:.478,rows:18,cols:34,fold:.0035,hem:1});ringed(p,rose);
    yield;c.pen(p.chest,cloth,denim);B.sew(9,9,.018,(u,v)=>{const y=mix(.03,.335,v);return [(u*2-1)*mix(.15,.098,v),y,.004,tone(denim,min(u,1-u,1-v)<.07?.8:1)]});B.sew(6,5,.028,(u,v)=>[(u*2-1)*.055,mix(.19,.285,v),.004,tone(denim,v>.86||min(u,1-u)<.08?1.25:1.08)]);
    yield;B.wrap({grow:.021,from:-.02,to:.095,rows:7,cols:34,fold:.002});B.sew(8,7,.017,(u,v)=>[(u*2-1)*mix(.12,.075,v),mix(.03,.25,v),.004],-1);
    yield;each(s=>{B.strap(s*.088,.0165,.021,.3,.2,-s*.012);c.pen(p.chest,metal,"#c99a3e").brick(...B.face(s*.09,.315,.03),.03,.026,.008);c.pen(p.chest,cloth,denim)});c.pen(p.chest,metal,"#b9c0c7").brick(...B.face(.03,.27,.034),.01,.075,.007);c.pen(p.chest,rubber,"#c2452f").brick(...B.face(-.02,.27,.034),.01,.06,.007);
    for(const s of sides){yield;const i=s<0?0:1;arm(p,s,{bare:[skin],c:rose,to:.14,loose:1.3,fold:.004});hand(p,s,{glove:"#8a5d33",m:cloth});yield;leg(p,s,{c:denim,top:.1,knee:.078,hem:.074,fold:.005,to:p.shin-.05});shoe(p,s,{kind:"boot",c:"#5e3b26",sole:"#241a14",shaft:.12,m:rubber});c.on(p.l.Elbow[i]).pen(p.l.Elbow[i],cloth,"#a5743f").tube([[0,-.165,0,.043],[0,-.235,0,.034]],14,[0,0,1],false)}
    yield;pelvis(p,denim,{grow:.013,to:.05});return yield* fin(p,"nana");
  },
  *ferro(){
    const p=start(1.18,1.14,.75,1.04,1.1,1.0,1.06),B=body(p),{c}=p,skin="#ad7f66",navy=rgb("#1b2942"),gold="#d3a13c",cream=rgb("#e6dfcf"),L=.97,k=yield* head(p,{skin,jaw:1.12,long:L,brow:1.5,cheek:1.4,age:1,nose:[1.05,1.4,1],eye:[.92,.84,-.2,1],iris:"#4b7389",brows:[1.9,-.1,1,"#d9d3c7"],lips:[.8,.9,.2],beard:["#d9d3c7",(x,y,a)=>a<0?0:smooth((.1+.06*smooth((x-.05)/.03)-y)/.012)*(1-hump(y-.0675,.006)*(x<.02?1:0))*(y>.09&&x<.03?0:1)]});
    yield;neck(p,skin,1.2);const white=rgb("#ddd7cb"),shade=(i:number)=>blend(white,rgb("#a49e94"),.5*sin(i*2.7)**2);
    yield;yield* hair(p,k,{line:a=>1.05+.45*smooth((abs(a)-.7)/.6)+.35*smooth((abs(a)-1.75)/.6),lift:()=>.009,paint:(a)=>shade(a*3),comb:a=>a*26},L);
    // Forty years of beard, and a moustache that arrives first.
    yield;for(let r=0;r<3;r++)for(let i=0;i<11;i++){const e=i/10*2-1,a=e*(1.32-r*.25);lock(p,k,[[a,1.72+r*.22+.25*(1-abs(e))*(r?1:1.5),.0],[a*.98,2.0+r*.16,.02+.006*r],[a*.9,2.28+r*.1,.036+.012*r],[a*.72,2.5+r*.05,.05+.02*r*(1-abs(e)*.5)]],.021,.014,shade(i+r*3),L)}
    yield;each(s=>{for(let i=0;i<4;i++){const z=k.front(s*.006,.0835,.004),e=k.front(s*(.045+i*.006),.07-i*.005,.012);c.on(p.head,p.b.big).pen(p.head,mane,shade(i)).tube([[z[0],z[1]-i*.0025,z[2],.005],[s*.022,.0845*L-i*.004,k.front(s*.022,.08)[2]+.011,.0085],[e[0],e[1]+.002,e[2]+.003,.0065],[e[0]+s*.012,e[1]+.007,e[2]-.004,.002]],7,[0,1,0])}});
    // The cap has sunk twice too.
    yield;c.on(p.head,p.b.big).pen(p.head,cloth,navy);const band=(y:number,g:number)=>(u:number):[number,number,number]=>{const a=u*PI*2,q=k.part(.225);return [sin(a)*(q[0]+g),y,(cos(a)>0?cos(a)*q[1]:-cos(a)*q[2])+cos(a)*g]};const lo=band(.205,.0175),hi=band(.25,.0185),wide=band(.292,.05),lid=band(.302,.03),mid=(u:number):[number,number,number]=>{const q=lid(u);return [q[0]*.55,.307,q[2]*.55-.006]};
    yield;c.sheet(36,9,(u,_v,_i,n)=>{const q=[lo,lo,hi,hi,wide,wide,lid,mid,()=>[0,.309,-.012] as [number,number,number]][n](u),a=u*PI*2,up=n>3?.016*max(0,cos(a))*[1,1,1,.5,0][n-4]:0;return [q[0]*(n===0?.97:1),q[1]+up+(n===5?.006:0),q[2],n<3?navy:tone(cream,n===4?.86:1)]},true);
    yield;c.pen(p.head,cloth,gold).tube(Array.from({length:37},(_,i)=>{const q=hi(i/36);return [q[0]*1.01,q[1]-.004,q[2]*1.01,.003,.0045] as [number,number,number,number,number]}),6,[0,1,0],false);
    yield;c.pen(p.head,gloss,"#14171d").sheet(21,6,(u,v)=>{const a=(u*2-1)*1.05,q=k.part(.225),r=mix(.004,.07*max(0,cos(a*1.44))**.55,v),z=cos(a)*q[1];return [sin(a)*(q[0]+r*.8),.216-.026*v*v-.004*v,z+r]});c.pen(p.head,chrome,gold);const badge=hi(0);c.ball(0,badge[1]+.018,badge[2]+.012,.017,.02,.006,1,12,6);ring(p,p.head,chrome,gold,[0,badge[1]+.018,badge[2]+.012],.021,.0025,1.1,16);
    yield;c.pen(p.chest,cloth,cream);B.wrap({grow:.006,from:.2,to:.49,rows:9,cols:26,fold:.002});
    yield;const gap=(y:number)=>y>.24?-.012+.086*smooth((y-.24)/.2):-.012+.05*smooth((-.04-y)/.16);coat(p,B,{c:navy,grow:.02,hem:-.2,x:gap,rows:28,cols:50,fold:.003,flare:y=>.036*smooth((.06-y)/.2)});
    yield;lapels(p,B,{c:tone(navy,1.12),x:gap,low:.245,g:.025,wide:.085,notch:.5,up:1.35});for(const s of sides){yield;c.o=[0,0,0];c.k=1;for(const y of [.225,.145,.065])button(p,B,s*(.06+.02*(y-.06)),y,.031,gold,.012,chrome);
      const i=s<0?0:1;c.o=[0,0,0];c.k=1;c.pen(p.chest,cloth,gold).sheet(7,9,(u,v)=>{const e=mix(.15,.82,u),[x,y]=yoke(p,s,e,.012),z=v*2-1,w=.03+.014*smooth(u*1.4);return [x,y-.012*z*z-(abs(z)>.99?.01:0),z*w,tone(rgb(gold),abs(z)>.7?1.12:.95),worn(p,i,e)]});
      c.pen(worn(p,i,.8),cloth,tone(rgb(gold),1.05));for(let n=0;n<11;n++){const a=(n/10-.5)*2.7,[x,y]=yoke(p,s,.8,.01),q=.02*cos(a),z=.046*sin(a);c.tube([[x+s*(q-.012),y-.01*sin(a)**2,z,.0062],[x+s*(q+.002),y-.02-.01*sin(a)**2,z*1.06,.0055],[x+s*(q+.007),y-.044-.008*sin(a)**2,z*1.1,.004]],6)}
      arm(p,s,{c:navy,loose:1.16,to:.21,cuff:[1.02,cream,0,.014]});c.on(p.l.Elbow[i]).pen(p.l.Elbow[i],cloth,gold);for(const y of [-.15,-.172])c.tube([[0,y+.004,0,.0655*(.45+.55*p.b.li)],[0,y-.004,0,.0655*(.45+.55*p.b.li)]],16,[0,0,1],false);
      hand(p,s,{skin});yield;leg(p,s,{c:cream,top:.095,knee:.07,hem:.066,fold:.003,to:p.shin-.08});shoe(p,s,{kind:"boot",c:"#17181c",sole:"#0e0f12",shaft:.17,m:rubber})}
    yield;pelvis(p,cream);return yield* fin(p,"ferro");
  },
  *moxie(){
    const p=start(.9,.82,0,1.03,.92,1.07,1.02,.8),B=body(p),{c}=p,skin="#88614c",amber=rgb("#d0902f"),blue=rgb("#39608f"),pink=rgb("#d4688d"),L=.95,k=yield* head(p,{skin,jaw:.86,wide:.98,long:L,chin:.9,brow:.5,cheek:1.3,nose:[.84,.92,.6],eye:[1.2,1.12,.75,.2],iris:"#5c3a1e",brows:[.8,.1,1.5,"#5b2f3a"],lips:[1.35,.98,.45,"#9a4a4a"]});
    yield;neck(p,skin,.86,.27);const tint=(a:number,t:number)=>blend(pink,rgb("#f0a0b8"),.35+.35*sin(a*17+t*5));
    yield;yield* hair(p,k,{line:a=>.84+.55*smooth((abs(a)-.65)/.6)+.42*smooth((abs(a)-1.75)/.6),lift:(a,t)=>.012+.006*hump(t-.5,.4),paint:tint,comb:(a,t)=>a*24+Math.sign(a)*t*4},L);
    yield;each(s=>{for(let i=0;i<8;i++){const e=i/7;lock(p,k,[[s*(.05+e*.7),.84+e*.25,.001],[s*(.3+e*1.1),.8,.016],[s*(1.1+e*1.2),.78+e*.1,.02],[s*(2.4+e*.5),.92,.022]],.015,.007,tint(i,1),L)}lock(p,k,[[s*.62,.86,.004],[s*.95,1.1,.022],[s*1.12,1.45,.016],[s*1.08,1.72,.024]],.011,.006,tint(s,2),L)});
    yield;c.on(p.head,p.b.big).pen(p.head,cloth,"#b23a34").sheet(40,5,(u,v)=>{const a=u*PI*2,q=k.part(.212),g=mix(.031,.017,smooth(cos(a)*.8+.4))+(v===0||v===1?-.007:.002);return [sin(a)*(q[0]+g),(.2+v*.03+.012*max(0,-cos(a))*0)*L,(cos(a)>0?cos(a)*q[1]:-cos(a)*q[2])+cos(a)*g]},true);
    yield;each(s=>{const [x,y,z]=k.front(s*.04,.243,.024);c.pen(p.head,gloss,"#23242b").ball(x,y,z,.032,.0235,.009,.8,16,8);c.pen(p.head,gloss,"#d9793f").ball(x,y+.001,z+.0035,.027,.019,.0075,.8,16,8)});c.pen(p.head,gloss,"#23242b").tube([[-.012,.243*L,k.front(0,.243,.028)[2],.004],[.012,.243*L,k.front(0,.243,.028)[2],.004]],6,[0,1,0]);
    // The tail swings by itself.
    yield;const t=c.bone("Tail",p.head,[0,c.bones[p.head].at[1]+.225*L*p.b.big,-.125*p.b.big]);c.on(t,1).pen(t,mane,pink);for(let i=0;i<9;i++){const a=i*2.4,r=i?.022:0,x=sin(a)*r,z=cos(a)*r*.8-.02;c.tube([[x*.3,.01,z*.3,.014],[x*1.1,-.05,z-.028,.021],[x*1.35,-.15,z-.034,.022],[x*1.1,-.25,z-.02,.017],[x*.7,-.33-.03*sin(i*3),z*.7-.006,.004]].map((q,n)=>[...q,q[3],tint(i,n)] as [number,number,number,number,number,RGB]),7)}
    yield;c.pen(t,cloth,"#b23a34").tube([[0,.012,-.006,.02],[0,-.012,-.022,.02]],10);
    yield;c.pen(p.chest,cloth,amber);B.wrap({grow:.009,from:.03,to:.375,rows:15,cols:40,fold:.0025,hem:1,dip:a=>.075*smooth((abs(sin(a))-.62)/.36)});each(s=>B.strap(s*.086,.017,.0035,.352,.352,s*.012));
    yield;c.pen(p.chest,cloth,"#f0d9a4");B.sew(9,4,.011,(u,v)=>[(u*2-1)*.075,.25+v*.03+.012*sin(u*PI*3),.002]);
    for(const s of sides){yield;const i=s<0?0:1;arm(p,s,{bare:[skin]});hand(p,s,{skin,glove:"#2b2c33",half:skin,m:rubber});yield;leg(p,s,{c:blue,bare:[skin],short:.19,top:.09,fold:.003});shoe(p,s,{kind:"boot",c:"#2a2d36",sole:"#c9c0ac",shaft:.15,m:rubber});c.on(p.l.Elbow[i]).pen(p.l.Elbow[i],cloth,"#b23a34").tube([[0,-.17,0,.034],[0,-.205,0,.033]],14,[0,0,1],false)}
    yield;pelvis(p,blue,{grow:.016,to:.08,belt:["#5a3b28","#c9ccd1"]});c.pen(p.hips,rubber,"#5a3b28").brick(.165*p.b.hi,p.H+.01,.01,.05,.1,.11,.4);return yield* fin(p,"moxie");
  },
  *skeet(){
    const p=start(.94,.78,0,.88,.88,1.12,1.0),B=body(p),{c}=p,skin="#b58b73",plum=rgb("#3a2f49"),slime=rgb("#6f9a45"),ink=rgb("#1f2027"),L=1.02,k=yield* head(p,{skin,jaw:.84,wide:.94,long:L,cheek:1.6,brow:1.2,nose:[1.1,.86,1.1],eye:[1.06,1,-.5,1],iris:"#7d8a3a",brows:[1.1,-.9,.6,"#4b5a2c"],lips:[.7,1,-.4]});
    yield;neck(p,skin,.84);const tint=(a:number,t:number)=>blend(slime,rgb("#a9c65c"),.4+.4*sin(a*9+t*13));
    yield;yield* hair(p,k,{line:a=>.86+.55*smooth((abs(a)-.7)/.6)+.4*smooth((abs(a)-1.75)/.6),lift:()=>.0025,paint:()=>[52,56,42],comb:a=>a*30},L);
    yield;c.on(p.head,p.b.big);for(let i=0;i<13;i++){const t=-.8+i*.2,z=sin(i*5.1),q=(o:number,x=0,lean=0):[number,number,number]=>{const d:XYZ=[x,cos(t-lean),sin(-(t-lean))*-1*-1];const y=.165+d[1]*.12,zz=-.012-Math.sin(t)*.112;return [x,(y+cos(t)*o)*L,zz-Math.sin(t)*o-lean*o]};c.pen(p.head,mane,tint(i,1)).tube([[...q(-.01),.013,.021],[...q(.03,.002*z,.1),.0125,.02,tint(i,.4)],[...q(.07,.004*z,.25),.009,.015,tint(i,.8)],[...q(.105+.012*z,.006*z,.4),.002,.004,tint(i,.2)]],7,[1,0,0])}
    // A bandana that hides his mouth and not one of his opinions.
    yield;c.pen(p.head,cloth,slime).sheet(41,11,(u,v)=>{const a=(u*2-1)*PI*.97,y=mix(.112,.0,v)+.012*cos(a)*(1-v)-.01*(1-v)*max(0,-cos(a)),yy=clamp(y,.03,.2),[w,f,b]=k.part(yy),q=(f+b)/2+.004,g=.009+.008*hump(a,.35)*(1-v)+.0022*sin(a*13+v*9)-(v===0?.005:0)+.012*v;const x=Math.sign(a)*abs(sin(a))**.88*(w+g),z=cos(a)>0?q+cos(a)**.88*(f-q+g):q-abs(cos(a))**.88*(q-b+g);return [x,y*L,cos(a)>.3?max(z,k.front(x*.9,yy,.0105)[2]):z,tone(slime,.93+.1*sin(a*13+v*9)),y<.07&&cos(a)>.2?p.half:p.head]});
    yield;{const z=-k.part(.08)[2]-.016;c.ball(0,.076*L,z,.017,.014,.012,.8,10,6);each(s=>c.tube([[0,.076*L,z-.004,.006,.005],[s*.022,.062*L,z-.016,.013,.004],[s*.034,.02,z-.012,.017,.003]],8,[0,0,1]))}
    yield;const gap=(y:number)=>-.01+.097*smooth((y-.18)/.25);c.o=[0,0,0];c.k=1;c.pen(p.chest,cloth,ink);B.wrap({grow:.004,from:-.02,to:.47,rows:12,cols:26,fold:.002});coat(p,B,{c:plum,grow:.02,hem:-.04,x:gap,rows:20,fold:.005,m:rubber,flare:y=>.012*hump(y-.03,.05)});lapels(p,B,{c:tone(plum,1.2),x:gap,low:.2,g:.025,wide:.07,notch:.4,up:1.7,m:rubber});c.pen(p.chest,chrome,"#8f959d");B.sew(3,12,.024,(u,v)=>[(u-.5)*.008,mix(-.03,.185,v),.002]);
    for(const s of sides){yield;const i=s<0?0:1;for(let n=0;n<4;n++){c.o=[0,0,0];c.k=1;c.pen(worn(p,i,n*.24),chrome,"#b8bdc4");const [x,y]=yoke(p,s,n*.24,.012);c.sheet(7,3,(u,_v,_i,r)=>[x+sin(u*PI*2)*[.009,.007,0][r]+s*.012*(r/2),y+[-.006,.006,.034][r],cos(u*PI*2)*[.009,.007,0][r]-.004],true)}
      c.pen(p.chest,chrome,"#b8bdc4").tube(Array.from({length:8},(_,n)=>{const t=n/7;return [...B.face(s*mix(.075,0,t),mix(.4,.27,t**.8),.022),.0038] as [number,number,number,number]}),6);
      arm(p,s,{c:plum,loose:1.14,to:.215,fold:.005,m:rubber,cuff:[1.02,tone(plum,.7),0,.018]});hand(p,s,{glove:"#26272e",half:skin,m:rubber});yield;leg(p,s,{c:ink,top:.078,knee:.056,hem:.046,fold:.004,stack:1.2,to:p.shin-.1});shoe(p,s,{kind:"boot",c:"#1b1b20",sole:"#4b5a2c",shaft:.17,m:rubber})}
    yield;pelvis(p,ink,{belt:["#26201d","#b8bdc4"]});return yield* fin(p,"skeet");
  },
  // Vale's assistant. The shirt is borrowed, the badge is not optional, and the hair was dyed in a better month.
  *pip(){
    const p=start(.9,.84,.05,.94,.88,1.0,1.03,.15),B=body(p),{c}=p,skin="#c79a82",shirt=rgb("#d9d6c8"),vest=rgb("#66786f"),slacks=rgb("#4a4650"),pink=rgb("#c4708e"),root=rgb("#4a332d"),L=.96,k=yield* head(p,{skin,jaw:.86,wide:.98,long:L,chin:.86,brow:.55,cheek:.85,blush:1.35,nose:[.8,.92,.6,-.2],eye:[1.2,.93,-.55,1.5],iris:"#5f6f4c",brows:[.85,.9,1.3,"#5a3d36"],lips:[.95,.9,-.22]});
    yield;neck(p,skin,.84);
    // Dark at the roots, pink for the rest, and cut in a hurry with the office scissors.
    yield;const tint=(a:number,t:number)=>blend(blend(root,pink,smooth((t+.12)/.3)),rgb("#e2a3b8"),.28+.28*sin(a*15+t*6)-(t<.2?.2:0));
    yield;yield* hair(p,k,{line:a=>.9+.5*smooth((abs(a)-.68)/.6)+.42*smooth((abs(a)-1.75)/.6),lift:(a,t)=>.014+.006*sin(a*5+t*7)+.007*hump(t-1.2,.5),paint:tint,comb:(a,t)=>a*22+t*7},L);
    yield;for(let i=0;i<15;i++){const a=-1.05+i*.15,z=sin(i*7.9)*.5;lock(p,k,[[.32+a*.2,.05,.019],[a*.7+.15,.42,.03+z*.008],[a+.02,.72,.029],[a-.07+z*.1,.95,.019],[a-.14+z*.2,1.13+z*.14,.013]],.0175,.0065,tint(i,.95),L)}
    yield;for(let i=0;i<22;i++){const a=1.12+i*.193,z=sin(i*5.3)*.5;lock(p,k,[[a-.02,.06,.016],[a,.42,.022],[a+.04,.95,.026],[a+z*.12,1.45,.027],[a+z*.22,1.78+z*.1,.021],[a+z*.3+.1*(i%2?1:-1),1.98+z*.16,.03]],.0185,.0075,tint(i,1.2),L)}
    // A pencil behind the ear, and an earpiece that never stops.
    yield;{const [w]=k.part(.16);c.on(p.head,p.b.big);c.pen(p.head,wood,"#d3a13f").tube([[w+.012,.172,.062,.0036],[w+.02,.178,-.045,.0036]],6);c.pen(p.head,rubber,"#c98b86").tube([[w+.02,.178,-.045,.0039],[w+.021,.1787,-.056,.0039]],6);c.pen(p.head,rubber,"#26282e").ball(-w-.006,.142*L,-.006,.008,.014,.012,.8,10,6);c.tube([[-w-.012,.14*L,.002,.0028],[-w-.009,.108,.034,.0026],[-w+.004,.09,.052,.0036]],5)}
    // A shirt a size too big under a vest somebody's grandfather finished with.
    yield;c.o=[0,0,0];c.k=1;c.pen(p.chest,cloth,shirt);B.wrap({grow:.011,from:-.075,to:.478,rows:22,cols:38,fold:.0065,hem:1,dip:a=>cos(a)>0?.05*hump(sin(a),.42):0,flare:y=>.016*smooth((.03-y)/.08),paint:(_a,y)=>y<-.03?tone(shirt,.95):undefined});
    yield;const vee=(y:number)=>-.008+.09*smooth((y-.27)/.17);c.pen(p.chest,cloth,vest);coat(p,B,{c:vest,grow:.0215,hem:-.02,x:vee,top:.452,rows:26,cols:46,fold:.0035,j:(_a,y)=>y>.065?p.chest:p.hips,paint:(a,y)=>tone(vest,(sin(a*44)>0?1.03:.93)*(abs(sin(y*34+abs(sin(a*7))*.9))<.13?1.16:1)*(y<.012?.84:1))});
    each(s=>B.sew(3,12,.0235,(u,v)=>{const y=mix(.24,.448,v);return [s*(max(.002,vee(y)-.003)+u*.017),y,.003,tone(vest,.78)]}));for(const y of [.225,.165,.105,.045])button(p,B,0,y,.026,"#3a2d26",.0068);
    // One wing of the collar has given up.
    yield;const open=(y:number)=>.004+.07*smooth((y-.41)/.05);lapels(p,B,{c:tone(shirt,1.03),x:open,low:.4,g:.016,wide:.05,notch:0,up:1.15});
    // The badge: a face, a name, and the wrong year.
    yield;const cord=rgb("#9c3a34");each(s=>c.pen(p.chest,cloth,cord).tube([[...B.face(s*.066,.445,.028),.0065,.0022],[...B.face(s*.062,.37,.034),.0065,.0022],[...B.face(s*.04,.27,.033),.0065,.0022],[...B.face(s*.006,.182,.034),.0065,.0022]],6));{const [x,y,z]=B.face(.004,.125,.036);c.pen(p.chest,chrome,"#a9adb2").brick(x,y+.05,z,.016,.02,.006,.4);c.pen(p.chest,enamel,"#ece7da").brick(x,y,z,.062,.088,.004,.2);c.pen(p.chest,enamel,"#4b6072").brick(x,y+.031,z+.0022,.062,.018,.002,0);c.pen(p.chest,enamel,"#c79a82").ball(x,y+.004,z+.0025,.0105,.0125,.0015,1,12,4);c.pen(p.chest,enamel,"#c4708e").ball(x,y+.0125,z+.003,.0125,.0075,.0015,1,12,4);c.pen(p.chest,enamel,"#7d776c");for(const e of [0,1])c.brick(x,y-.021-e*.008,z+.0022,.04-e*.012,.0035,.001,0)}
    for(const s of sides){yield;const i=s<0?0:1;arm(p,s,{bare:[skin],c:shirt,loose:1.34,to:.25,fold:.0065,seam:tone(vest,.84)});c.on(p.l.Elbow[i]).pen(p.l.Elbow[i],cloth,tone(shirt,1.03)).tube([[0,.012,0,.061],[0,-.012,0,.0645],[0,-.036,0,.0635],[0,-.052,0,.0655],[0,-.066,0,.058]],16,[0,0,1]);hand(p,s,{skin});if(s<0)c.on(p.l.Elbow[i]).pen(p.l.Elbow[i],rubber,"#26282e").tube([[0,-.196,0,.031],[0,-.214,0,.0305]],14,[0,0,1],false);yield;
      leg(p,s,{c:slacks,top:.081,knee:.071,hem:.066,fold:.005,stack:1,to:p.shin+.006});shoe(p,s,{c:s<0?"#c9c2b2":"#c4bcaa",sole:"#e4ddcd",lace:s<0?"#efe9dc":"#c4708e",toe:"#ddd6c6"})}
    yield;pelvis(p,slacks,{to:.02});c.pen(p.hips,enamel,"#e8d26a").brick(...B.face(-.085,-.005,.03),.05,.05,.004,.1);return yield* fin(p,"pip");
  },
  // Two of the many who make films and get none of the credit. Skin, hair and jeans change from one to the next.
  *crew(){
    const p=start(1.03,1.02,.15,1.02,1.02,1,1.02),B=body(p),{c}=p,black=rgb("#24262b"),k=yield* head(p,{jaw:1.05,iris:"#4a3424",eye:[1.05,1,.1,.7],brows:[1.05,.2,1],long:.95});neck(p,undefined);
    yield;yield* hair(p,k,{line:a=>1+.42*smooth((abs(a)-.7)/.6)+.4*smooth((abs(a)-1.75)/.6),lift:()=>.007,paint:()=>[255,255,255],comb:a=>a*24,d:4},.95);cap(p,k,"#2b2f36",.95);headset(p,k,"#3a3e46","#c98f2e",.95);
    yield;c.o=[0,0,0];c.k=1;c.pen(p.chest,cloth,black);B.wrap({grow:.016,from:-.045,to:.478,rows:22,cols:36,fold:.0045,hem:1});ringed(p,black);
    yield;c.pen(p.chest,cloth,"#c98f2e");each(s=>B.sew(3,10,.0175,(u,v)=>[s*(mix(0,.078,v**1.1)+u*.011),mix(.17,.452,v),.002]));c.pen(p.chest,enamel,"#e5e0d4").brick(...B.face(.003,.125,.026),.062,.085,.004);c.pen(p.chest,enamel,"#a03a30").brick(...B.face(.003,.15,.029),.062,.02,.004);c.pen(p.chest,cloth,"#ddd6c4");B.sew(6,4,.017,(u,v)=>[(u*2-1)*.075,mix(.31,.345,v),.0015],-1);
    for(const s of sides){yield;arm(p,s,{bare:[undefined],c:black,to:.15,loose:1.32,fold:.004});hand(p,s,{});yield;leg(p,s,{c:[255,255,255],d:5,top:.092,knee:.07,hem:.066,fold:.0045});shoe(p,s,{c:"#4b4f57",sole:"#d6d0c2"})}
    yield;pelvis(p,[255,255,255],{d:5,belt:["#2b221c","#9a9da2"]});c.pen(p.hips,rubber,"#1b1c20").brick(.165,p.H+.03,-.02,.035,.09,.055,.4);c.tube([[.165,p.H+.075,-.03,.004],[.165,p.H+.13,-.032,.003]],6);return yield* fin(p,"crew");
  },
  *mechanic(){
    const p=start(1.08,1.1,.35,1.06,1.08,.98,1.02),B=body(p),{c}=p,suit:RGB=[255,255,255],k=yield* head(p,{jaw:1.12,brow:1.3,iris:"#4a3424",eye:[1,.9,-.1,.9],brows:[1.35,.1,1],nose:[1,1.2,1],age:.4,long:.96});neck(p,undefined,1.1);
    yield;yield* hair(p,k,{line:a=>1+.42*smooth((abs(a)-.7)/.6)+.4*smooth((abs(a)-1.75)/.6),lift:()=>.007,paint:()=>[255,255,255],comb:a=>a*24,d:4},.96);cap(p,k,"#6d5a3e",.96,-1);
    yield;c.o=[0,0,0];c.k=1;c.pen(p.chest,cloth,"#d8d2c4");B.wrap({grow:.004,from:.2,to:.47,rows:6,cols:24});const gap=(y:number)=>-.01+.068*smooth((y-.33)/.12);
    yield;coat(p,B,{c:suit,d:1,grow:.018,hem:-.1,x:gap,rows:26,cols:46,fold:.006,j:(_a,y)=>y>.065?p.chest:p.hips});lapels(p,B,{c:suit,d:1,x:gap,low:.34,g:.021,wide:.06,notch:0,up:.8});
    yield;c.pen(p.chest,metal,"#a9a08c");B.sew(3,12,.02,(u,v)=>[(u-.5)*.011,mix(0,.34,v),.003]);c.pen(p.chest,cloth,"#e4dccb");B.sew(6,4,.02,(u,v)=>[.095+(u-.5)*.075,mix(.285,.32,v),.003,min(u,1-u)<.12||v<.1||v>.9?rgb("#a03a30"):undefined]);c.pen(p.chest,cloth,suit,1);B.sew(6,5,.02,(u,v)=>[-.095+(u-.5)*.08,mix(.23,.32,v),.004,tone(suit,v>.8?.85:.97)]);
    yield;c.pen(p.hips,rubber,"#3a2a1f");B.wrap({grow:.026,from:.05,to:.085,rows:4,cols:36,fold:0,hem:1,j:()=>p.hips});c.pen(p.hips,metal,"#a9adb2").brick(...B.face(0,.067,.03),.045,.035,.01);
    // The loop on his belt, and the wrench that lives in it.
    yield;ring(p,p.hips,rubber,"#3a2a1f",[.182,p.H+.03,-.02],.028,.006,1,14);c.pen(p.hips,metal,"#b4bac1").brick(.19,p.H-.07,-.02,.012,.2,.022,.3);for(const e of [-1,1])c.brick(.19,p.H-.185,-.02+e*.015,.013,.045,.014,.4);
    yield;c.pen(p.hips,cloth,"#b8553a");c.sheet(7,8,(u,v)=>[-.165+.01*sin(v*5),p.H+.05-v*.17,-.05+u*.07*(1-v*.3)+.008*sin(v*6+u*5)]);
    for(const s of sides){yield;const i=s<0?0:1;arm(p,s,{bare:[undefined],c:suit,d:1,to:.2,loose:1.3,fold:.006});c.on(p.l.Elbow[i]).pen(p.l.Elbow[i],cloth,suit,1).tube([[0,.02,0,.063],[0,-.015,0,.066],[0,-.04,0,.066],[0,-.055,0,.058]],16,[0,0,1]);hand(p,s,{});yield;leg(p,s,{c:suit,d:1,top:.1,knee:.076,hem:.072,fold:.0065});shoe(p,s,{kind:"boot",c:"#4a3526",sole:"#1f1813",shaft:.06,m:rubber})}
    yield;pelvis(p,suit,{d:1,grow:.012});return yield* fin(p,"mechanic");
  },
};
// A hood lying on the shoulders, with its dark mouth open to the sky.
function hood(p:Parts,col:RGB,d:number){
  const {c,H}=p,{o}=c;void o;c.o=[0,0,0];c.k=1;c.pen(p.chest,cloth,col,d);
  c.sheet(33,14,(u,v)=>{const w=u*2-1,a=PI+w*2.95,back=max(0,-cos(a)),b=v*PI*1.75-.55,fat=.013+.034*back**1.3,tall=.017+.046*back**1.2,r=.078+fat*.55+.03*back,f=.004*sin(a*5+b*2)+.003*sin(a*9-b),cx=sin(b)*fat+f,cy=cos(b)*tall;return [sin(a)*(r+cx),H+.462+.024*back-.03*max(0,cos(a))**2+cy-.02*back*max(0,sin(b)),cos(a)*(r*.95+cx)-.012-.018*back,tone(col,.98-.34*smooth((v-.78)*6)-.05*sin(a*5+b*2)-.35*smooth((.06-v)*16))]});
}
export const ringed=(p:Parts,col:RGB,d=0)=>{const {c}=p,B=body(p);B.flat();c.pen(p.chest,cloth,tone(col,.8),d).tube(Array.from({length:33},(_,i)=>[...B.at(i/32*PI*2,.476,p.fit+.001),.0075] as [number,number,number,number]),7,[0,1,0],false)};
// A ball cap, bill to the front or to the back.
export function cap(p:Parts,k:Skin,paint:Paint,L:number,way=1,d=0){
  const {c}=p,col=rgb(paint);c.on(p.head,p.b.big).pen(p.head,cloth,col,d).sheet(p.b.lite?28:40,10,(u,v,_i,n)=>{const a=u*PI*2,y=mix(.198,.3,smooth(v)),[w,f,b]=k.part(.215),r=n===0?.94:sin(PI/2*(1-max(0,v-.1)/.9)**.62)*1;return [sin(a)*(w+.017)*r,y*L,((cos(a)>0?cos(a)*(f+.017):-cos(a)*(b-.017)))*r-.004,tone(col,(n===1?.85:1)*(abs(sin(a*3))<.09?.88:1))]},true);c.ball(0,.302*L,-.008,.007,.005,.007);bill(p,k,paint,L,way,d);
}
export function bill(p:Parts,k:Skin,paint:Paint,L:number,way=1,d=0){
  const {c}=p,col=rgb(paint);c.on(p.head,p.b.big).pen(p.head,cloth,col,d).sheet(p.b.lite?13:19,p.b.lite?5:7,(u,v)=>{const a=(u*2-1)*1.0,[w,f,b]=k.part(.215),r=mix(-.008,.088*max(0,cos(a*1.5))**.55,min(1,v*1.2))-(v>.99?.004:0);return [sin(a)*(w+.012+r*.25),(.204-.018*v*v+.012*abs(sin(a))*-1*v-(v>.99?.005:0))*L,way*cos(a)*(way>0?f+.01:-b+.01)+way*r,tone(col,v>.8?.8:.9)]});
}
export function headset(p:Parts,k:Skin,paint:Paint,pad:Paint,L:number,mic=true,high=.158){
  const {c}=p,[w]=k.part(.14);c.on(p.head,p.b.big).pen(p.head,rubber,paint);if(mic)c.tube(Array.from({length:19},(_,i)=>{const a=(i/18*2-1)*1.62;return [sin(a)*(w+.024),(.15+high*max(0,cos(a))+(cos(a)<0?cos(a)*.1:0))*L,-.02,.0095,.005] as [number,number,number,number,number]}),8,[0,0,1]);
  each(s=>{c.pen(p.head,rubber,paint).ball(s*(w+.024),.142*L,-.014,.013,.034,.03,.7,14,8);c.pen(p.head,cloth,pad).ball(s*(w+.011),.142*L,-.014,.01,.036,.032,.8,14,8)});
  if(!mic)return;const m=k.front(-.03,.068,.026);c.pen(p.head,rubber,paint).tube([[-(w+.03),.13*L,.0,.0032],[-(w+.026),.1*L,.045,.0028],[m[0]-.03,m[1]+.006,m[2]-.008,.0028],[...m,.0028]],6,[0,1,0]);c.pen(p.head,cloth,"#17181b").ball(m[0]+.004,m[1],m[2],.0105,.0085,.0085,1,10,6);
}
export function shades(p:Parts,k:Skin,rim:Paint,glass:Paint){
  const {c}=p,L=k.front(0,.15)[1]/.15;each(s=>{c.on(p.head,p.b.big).pen(p.head,gloss,glass).sheet(p.b.lite?13:17,p.b.lite?4:7,(u,v)=>{const a=u*PI*2,r=v,x=s*.037+sin(a)*.031*r,y=.151+cos(a)*(cos(a)>0?.018:.026)*r+(sin(a)*s<0&&cos(a)<0?.006*r:0),z=k.front(s*.037,.151,.022);return [x,y*L,z[2]-(x*s-.037)**2*4-(1-r)*-.003]});
    ring(p,p.head,chrome,rim,[s*.037,.149*L,k.front(s*.037,.15,.0215)[2]],.029,.0022,.78,20);c.pen(p.head,chrome,rim).tube([[s*.066,.158*L,k.front(s*.05,.155,.012)[2],.0025],[s*.1,.157*L,.02,.0025],[s*.097,.15*L,-.03,.0025]],6)});c.pen(p.head,chrome,rim).tube([[-.01,.158*L,k.front(0,.158,.014)[2],.0024],[.01,.158*L,k.front(0,.158,.014)[2],.0024]],6);
}

