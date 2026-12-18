import { glow, grad, layer, line, oval, path, rect, seed, shape, type Brush, type View } from "./paint";

// The window and workbench return at daybreak in the last chapter.
export function studio({w,h,pixel}:View,morning=false) {
  return layer(w,h,pixel,c=>{
    const stacked=!morning && w/h<.86;
    const random=seed(433), desk=h*(stacked?.519:.689), size=Math.min(w/1200,h/740);
    const edge = morning ? "#ffdb94" : "#ff9f72";
    const shade = morning ? "#242641" : "#181330";
    rect(c,grad(c,0,desk,...(morning?["#265d91","#72c6ce","#ffe394","#f78d55"]:["#161546","#3a3583","#a35293","#fe9a76"])),0,0,w,h);
    if (morning) {
      glow(c,w*.823,h*.32,h*.34,"#ffe18ada");
      oval(c,"#fff7ce",w*.823,h*.32,64*size);
    }
    for (let i=0;i<135;i++) oval(c,"#ffeecb95",random()*w,random()*desk,random()*2);
    for(let depth=0;depth<2;depth++) {
      let x = 0;
      while (x<w) {
        const tw=(30+random()*104)*size, top=desk*(.47+random()*.39+.09*depth);
        const tint=depth?"#1f2246":"#514279ad";
        rect(c,tint,x,top,tw,desk-top);
        rect(c,tint,x+tw*.22,top-10,tw*.48,10);
        rect(c,"#f3b19040",x+tw*.78,top,tw*.22,desk-top);
        for (let y=top+12;y<desk;y+=14*size) for(let j=0;j<5;j++) {
          const dx=x+(j+.4)*tw/6;
          if (random()<.48) continue;
          const lit=random()>.41;
          rect(c,lit?"#ffc679c4":"#92cdff8f",dx,y,tw*.117,6*size);
          if (!morning && random()<.22) glow(c,dx+3,y+3,16,lit?"#ffcc6ebd":"#89deffb0");
        }
        x+=tw+3;
      }
    }
    rect(c,grad(c,0,desk,"#1b133e55","#22154400","#1d184985"),0,0,w,desk);
    for (const x of [w*.12,w*.45,w*.88]) {
      rect(c,shade,x,0,16,desk);
      rect(c,"#ffa6736e",x+16,0,2,desk);
      shape(c,"#ffffff0a",[x+19,0,x+117,0,x+48,desk,x+19,desk]);
    }
    rect(c,shade,0,desk-34,w,36);
    rect(c,edge,0,desk-34,w,2);
    rect(c,grad(c,desk,h,"#864659","#462949","#1a1833"),0,desk,w,h-desk);
    for(let i=0;i<86;i++) rect(c,i%3?"#fba06d24":"#2d133b54",random()*w,desk+random()*(h-desk),random()*w*.26,1.5);
    glow(c,w*.86,desk,w*.32,"#ff935b8c",.29);
    c.save();
    c.translate(w*.035,desk+6); c.scale(size,size);
    for(let i=0;i<13;i++) {
      c.save(); c.translate(random()*42-18,-70); c.rotate(random()*2.2-1.1);
      c.scale(.65+random(),.65+random()*.67);
      path(c,i%2?"#154759":"#266070","M0 0 Q-48 -83 1 -184 Q45 -49 0 0");
      path(c,"#70c9a850","M0 0 Q32 -62 1 -184 Q-2 -106 0 0");
      path(c,"#7fc1ae6b","M0 0 Q-8 -91 1 -184",2);
      c.restore();
    }
    shape(c,"#131932",[-62,-97,64,-97,46,5,-44,5]);
    rect(c,"#5b4460",-68,-100,136,18,6); rect(c,"#fc957f",-62,-100,124,3);
    c.restore();

    c.save(); c.translate(w*.945,desk+23); c.scale(size,size);
    line(c,shade,15,[0,0,56,-165,-55,-340,-87,-303]);
    oval(c,shade,0,2,69,10);
    oval(c,"#ac725a",56,-165,15);
    shape(c,grad(c,-339,-240,"#713652","#ee7954"),[-103,-329,-63,-314,-49,-226,-175,-269]);
    line(c,"#ffdc80",5,[-175,-269,-49,-226]);
    glow(c,-119,-242,123,"#ffb33c87");
    oval(c,"#fff7ba",-116,-242,16,9);
    shape(c,grad(c,-260,0,"#ffd97f56","#ff914607"),[-174,-267,-48,-226,9,10,-380,10]);
    c.restore();

    c.save(); c.translate(w*(stacked?.82:.91),h*(stacked?.756:.815)); c.scale(size,size);
    oval(c,"#0e123366",0,8,95,14);
    rect(c,"#262344",-97,-19,193,24,6);
    rect(c,"#d09079",-87,-16,171,13,3);
    path(c,"#c16c6c","M28 -96 C93 -109 71 -33 24 -49",13);
    rect(c,grad(c,-110,-20,"#ffb479","#aa3e50"),-43,-107,84,86,17);
    oval(c,"#ffcc8a",0,-103,42,12);
    oval(c,"#552133",0,-102,37,8);
    c.restore();
  });
}

export function frame(c:Brush,x:number,y:number,w:number,h:number,r:number) {
  rect(c,grad(c,y,y+h,"#d4bfc5","#655b89","#312748","#f0aa93"),x-3,y-3,w+6,h+6,r+3);
  rect(c,"#0f1326",x,y,w,h,r);
  oval(c,"#485978",x+w/2,y+8,3);
}
