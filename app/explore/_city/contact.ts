// The signed clapperboard opens to this. Loaded only then, so it costs the first picture nothing.
import { check, clean, fields, problem, type Field } from "../../../lib/contact.ts";
import { toward, type Go } from "./hud";

// Typed words outlive closing the sheet. `id` stops one message arriving twice.
const blank=()=>({name:"",email:"",message:"",id:Math.random().toString(36).slice(2),take:1,since:Date.now()});
type Sheet={close:()=>void;turn:(way:Go)=>void};
let draft=blank(),open:Sheet|undefined;
// A send that lands after its sheet was closed: the sheet that is open by then shows it, or the next one says so.
let late="",landed:((email:string)=>void)|undefined;

const css=`
.pc{--paper:var(--page,oklch(.935 .045 88));--ink:var(--navy,oklch(.31 .055 266));--soft:var(--faded,oklch(.44 .045 266));--signal:oklch(.52 .19 28);--line:var(--fold,oklch(.88 .055 86));--white:oklch(.985 .012 88);--face:var(--display,"Arial Narrow"),sans-serif;
  box-sizing:border-box;position:fixed;inset:var(--y,0) 0 auto;margin:0 auto;translate:0 max(16px,calc((var(--h,100dvh) - 100%)/2));width:min(680px,calc(100vw - 32px));height:fit-content;max-width:none;max-height:calc(var(--h,100dvh) - 32px);padding:0;border:0;border-radius:4px 4px 10px 10px;overflow:hidden;background:var(--paper);color:var(--ink);font-size:calc(1rem*var(--size,1));line-height:1.45;text-align:left;pointer-events:auto;user-select:text;-webkit-user-select:text;box-shadow:0 24px 70px oklch(.12 .04 266/.6)}
.pc[open]{display:flex;flex-direction:column}
.pc::backdrop{background:oklch(.16 .04 266/.66)}
.pc *{box-sizing:border-box;margin:0}
.pc [hidden]{display:none!important}
.pc-sticks{flex:none;position:relative;height:40px;background:var(--ink)}
.pc-sticks i{position:absolute;left:0;right:0;height:18px;background:repeating-linear-gradient(115deg,var(--ink) 0 26px,var(--white) 26px 52px)}
.pc-sticks i:first-child{top:0;transform-origin:0 100%;animation:pc-clap .42s .08s cubic-bezier(.7,0,.84,0) backwards}
.pc-sticks i:last-child{bottom:0;background-position:26px 0}
.pc .pc-close{position:absolute;right:8px;top:46px;z-index:1;min-width:44px;min-height:44px;padding:0 14px;border:2px solid var(--paper);border-radius:6px;background:var(--ink);color:var(--paper);font:italic 800 1.25em/1 var(--face);cursor:pointer}
.pc-slate{flex:none;display:flex;flex-wrap:wrap;gap:0 24px;padding:8px 112px 8px 28px;min-height:56px;align-content:center;background:var(--ink);color:var(--paper);font:italic 800 min(1.25em,1.5rem)/1.25 var(--face);font-variant-numeric:tabular-nums}
.pc-slate b{color:var(--gold,oklch(.85 .16 86))}
.pc-body{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:22px 28px 24px;scroll-padding:16px}
.pc h2{font:italic 800 2.75em/.96 var(--face);letter-spacing:-.012em;text-wrap:balance;max-width:13em;outline:none}
.pc-lead{margin-top:10px!important;max-width:52ch;text-wrap:pretty}
.pc form{margin-top:18px}
.pc-row{display:grid;grid-template-columns:8.5em minmax(0,1fr);gap:4px 16px;padding:12px 0;border-top:2px dashed var(--line)}
.pc-row label{font:italic 800 1.3em/1.1 var(--face);padding-top:.55em}
.pc-row :is(input,textarea){display:block;width:100%;min-height:48px;padding:10px 12px;border:2px solid var(--ink);border-radius:6px;background:var(--white);color:var(--ink);font:inherit;font-size:max(16px,1em)}
.pc-row textarea{min-height:7.5em;resize:vertical}
.pc-row [aria-invalid=true]{border-color:var(--signal);box-shadow:inset 4px 0 0 var(--signal)}
.pc-row [readonly]{background:var(--paper)}
.pc-err{margin-top:6px!important;color:oklch(.45 .18 28);font-weight:700}
.pc-err:empty{display:none}
.pc-trap{position:absolute!important;left:-9999px;width:1px;height:1px;overflow:hidden}
.pc-note{margin-top:14px!important;padding:14px 16px;border:2px solid var(--signal);border-radius:6px;background:var(--white);font-weight:600;text-wrap:pretty}
.pc-note:empty{display:none}
.pc-ways{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px!important}
.pc-ways :is(a,button){display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border:2px solid var(--ink);border-radius:6px;background:transparent;color:var(--ink);font:italic 800 1.2em/1 var(--face);text-decoration:none;cursor:pointer}
.pc-foot{flex:none;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px 16px;padding:12px 28px max(12px,env(safe-area-inset-bottom));border-top:2px solid var(--ink)}
.pc-foot p{margin-right:auto;color:var(--soft);font-size:.875em;max-width:32ch}
.pc .pc-go{min-height:52px;min-width:11em;padding:0 24px;border:0;border-radius:6px;background:var(--signal);color:var(--white);font:italic 800 1.6em/1 var(--face);cursor:pointer}
.pc-go[aria-disabled=true]{background:var(--soft);cursor:progress}
.pc-done{padding:12px 0 4px}
.pc-done h3{display:inline-block;padding:.1em .35em .16em;border:4px solid var(--signal);border-radius:8px;color:var(--signal);font:italic 800 3.6em/1 var(--face);rotate:-3deg;animation:pc-stamp .3s cubic-bezier(.16,1,.3,1)}
.pc-done p{margin-top:20px;max-width:46ch;overflow-wrap:anywhere}
.pc :is(a,button,input,textarea):hover{filter:brightness(1.06)}
.pc button{user-select:none;-webkit-user-select:none}
.pc button:active{translate:0 1px}
/* What a pad presses, and the letters it writes with. */
.pc-close kbd{display:none;margin-right:8px;padding:.1em .4em .16em;border-radius:99px;background:var(--gold,oklch(.85 .16 86));color:var(--ink);font:inherit}
.pc[data-pad] .pc-close kbd{display:inline-block}
.pc[data-pad] .pc-slate{padding-right:150px}
.pc-keys{flex:none;display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px;padding:12px 28px;border-top:2px solid var(--ink)}
.pc-keys button{min-height:40px;padding:0;border:0;border-radius:4px;background:var(--line);color:var(--ink);font:italic 800 1.25em/1 var(--face)}
.pc-keys button:focus-visible{background:var(--ink);color:var(--paper)}
.pc-keys .pc-wide{grid-column:span 2}
.pc-row [data-to]{outline:3px solid var(--signal);outline-offset:2px}
.pc:has(.pc-keys:not([hidden])) :is(.pc-lead,.pc-foot){display:none}
.pc :is(a,button,input,textarea,h3):focus-visible{outline:3px solid var(--ink);outline-offset:2px}
.pc .pc-close:focus-visible{outline-color:var(--gold,oklch(.85 .16 86))}
@keyframes pc-clap{from{transform:rotate(-7deg)}}
@keyframes pc-stamp{from{opacity:0;transform:scale(1.5)}}
@media (max-width:560px){
  .pc{width:100vw;height:var(--h,100dvh);max-height:none;translate:none;border-radius:0}
  .pc-slate{padding:8px 90px 8px 18px;gap:0 10px;font-size:min(1.1em,1.3rem)}
  .pc-body{padding:18px 18px 20px}
  .pc h2{font-size:2.3em}
  .pc-row{grid-template-columns:minmax(0,1fr)}
  .pc-row label{padding:0}
  .pc-foot{padding-left:18px;padding-right:18px}
  .pc-foot p{display:none}
  .pc .pc-go{width:100%;min-width:0}
}
/* An open keyboard, or a phone on its side: give the room to the words. */
.pc[data-short]{translate:none;height:var(--h);max-height:none}
.pc[data-short] .pc-sticks{height:10px}
.pc[data-short] .pc-sticks i{height:10px}
.pc[data-short] .pc-slate{min-height:52px;padding-top:2px;padding-bottom:2px}
.pc[data-short] .pc-close{top:14px}
.pc[data-short] .pc-body{padding-top:10px}
.pc[data-short] .pc-foot{padding-top:6px;padding-bottom:6px}
.pc[data-short] .pc-foot p{display:none}
.pc[data-short] .pc-go{min-height:44px}
@media (prefers-reduced-motion:reduce){.pc *{animation:none!important}}
`;

type Props=Record<string,string>;
function make<K extends keyof HTMLElementTagNameMap>(tag:K,props:Props={},...kids:(Node|string)[]){
  const e=document.createElement(tag);for(const [k,v] of Object.entries(props))e.setAttribute(k,v);e.append(...kids);return e;
}
const labels:Record<Field,[string,Props]>={
  name:["Your name",{autocomplete:"name",autocapitalize:"words",enterkeyhint:"next"}],
  email:["Your email",{type:"email",autocomplete:"email",inputmode:"email",autocapitalize:"none",spellcheck:"false",enterkeyhint:"next"}],
  message:["Your message",{rows:"5"}],
};

// `onLate` hears how it went when the answer comes after the sheet was closed. A pad steers with `turn`.
export function openContact({root,onClose,onLate,name,pad}:{root:HTMLElement;onClose:()=>void;onLate:(sent:boolean)=>void;name:string;pad:boolean}):Sheet {
  if(open)return open;
  const off=new AbortController(),o={signal:off.signal},who=clean(name)||"Max",trap=make("input",{name:"extra",tabindex:"-1",autocomplete:"off"});
  const inputs={} as Record<Field,HTMLInputElement|HTMLTextAreaElement>,errors={} as Record<Field,HTMLElement>,touched=new Set<Field>();let to:Field|undefined;
  const show=(f:Field,text="")=>{errors[f].textContent=text;inputs[f].setAttribute("aria-invalid",String(!!text))};
  const rows=fields.map(f=>{
    const [label,props]=labels[f],id="pc-"+f,input=f==="message"?make("textarea",{id,name:f,required:"","aria-describedby":id+"-err",...props}):make("input",{id,name:f,required:"","aria-describedby":id+"-err",...props});
    const error=make("p",{class:"pc-err",id:id+"-err"});inputs[f]=input;errors[f]=error;input.value=draft[f];
    const value=()=>clean(input.value,f==="message");
    // Errors wait until the field is left. From then on they say what is still missing, and go as soon as it is right.
    input.addEventListener("input",()=>{draft[f]=input.value;touched.add(f);if(error.textContent)show(f,problem(f,value()))},o);
    input.addEventListener("blur",()=>{if(touched.has(f)&&to!==f)show(f,problem(f,value()))},o);
    return make("div",{class:"pc-row"},make("label",{for:id},label),make("div",{},input,error));
  });
  const note=make("p",{class:"pc-note",role:"status"}),ways=make("div",{class:"pc-ways",hidden:""});
  const take=make("b",{},String(draft.take));
  const go=make("button",{type:"submit",class:"pc-go",form:"pc-form"},"Send message");
  const form=make("form",{id:"pc-form",novalidate:""},...rows,make("div",{class:"pc-trap","aria-hidden":"true"},make("label",{},"Leave this empty",trap)),note,ways);
  const title=make("h2",{id:"pc-title",tabindex:"-1"},"Want to make something with Chirag?");
  const lead=make("p",{class:"pc-lead"},late?`Your last message was delivered to Chirag's mail. He can reply to ${late}.`:`${who}'s story ends here. Yours can start with a message to the person who built this city.`);
  const body=make("div",{class:"pc-body"},title,lead,form);
  const foot=make("div",{class:"pc-foot"},make("p",{},"Your email is used only so Chirag can reply."),go);
  const shut=make("button",{type:"button",class:"pc-close"},make("kbd",{"aria-hidden":"true"},"B"),"Close"),keys=make("div",{class:"pc-keys",hidden:""});
  const box=make("dialog",{class:"pc","aria-labelledby":"pc-title"},make("style",{},css),
    make("div",{class:"pc-sticks","aria-hidden":"true"},make("i"),make("i")),
    make("div",{class:"pc-slate"},make("span",{},"Port 510"),make("span",{},"Scene: driver wanted"),make("span",{},"Take ",take)),
    shut,body,keys,foot);
  box.toggleAttribute("data-pad",pad);

  const copy=make("button",{type:"button"},"Copy message");
  // The page holds these two links, so the game never has to carry the whole site config.
  const links=document.querySelector<HTMLElement>("[data-github]")?.dataset;
  ways.append(copy,...[[links?.github,"Open GitHub"],[links?.linkedin,"Open LinkedIn"]].flatMap(([href,text])=>href&&text?[make("a",{href,target:"_blank",rel:"noopener noreferrer"},text)]:[]));
  copy.addEventListener("click",async()=>{
    try{await navigator.clipboard.writeText(inputs.message.value);copy.textContent="Copied"}
    catch{inputs.message.focus();inputs.message.select();copy.textContent="Press copy on the selected text"}
  },o);
  const tell=(text:string,help=false)=>{note.textContent=text;ways.hidden=!help;copy.textContent="Copy message";if(text)(help?ways:note).scrollIntoView({block:"nearest"})};

  let busy=false,gone=false,done=0;late="";
  const working=(on:boolean)=>{busy=on;go.setAttribute("aria-disabled",String(on));go.textContent=on?"Sending...":"Send message";form.setAttribute("aria-busy",String(on));for(const f of fields)inputs[f].readOnly=on};
  const sent=(email:string)=>{
    // Sent again from a second sheet while the first was still on its way: one of them says so.
    if(title.hidden)return;
    const head=make("h3",{},"Cut. Print it."),back=make("button",{type:"button","aria-describedby":"pc-told"},"Back to the city");
    back.addEventListener("click",close,o);
    title.hidden=lead.hidden=form.hidden=foot.hidden=true;box.setAttribute("aria-label","Message sent");box.removeAttribute("aria-labelledby");
    body.append(make("div",{class:"pc-done"},head,make("p",{id:"pc-told",role:"status"},`Your message was delivered to Chirag's mail. He can reply to ${email}.`),make("div",{class:"pc-ways"},back)));
    write();body.scrollTop=0;back.focus();done=performance.now();
  };
  landed=sent;
  form.addEventListener("submit",async e=>{
    e.preventDefault();if(busy)return;
    const {ok,values,errors:wrong}=check(draft);
    for(const f of fields){touched.add(f);show(f,wrong[f])}
    if(!ok){tell("");inputs[fields.find(f=>wrong[f])!].focus();return}
    const mine=draft;working(true);tell("");take.textContent=String(mine.take);
    let status=0,data:{error?:string;fields?:Partial<Record<Field,string>>}={},held=0;
    try{
      const res=await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...values,extra:trap.value,ms:Date.now()-mine.since,id:mine.id}),signal:AbortSignal.timeout(25_000)});
      status=res.status;held=Number(res.headers.get("retry-after"))||60;data=await res.json().catch(()=>({}));if(res.ok&&gone){if(landed)landed(values.email);else late=values.email}
    }catch{}
    // A send that lands after the sheet was closed still empties the draft.
    if(status===200&&draft===mine)draft=blank();
    if(gone)return onLate(status===200);working(false);
    if(status===200)return sent(values.email);
    mine.take++;take.textContent=String(mine.take);
    if(data.error==="unavailable")return tell("This form cannot send yet: email is not set up on this site. Your words are still here. Copy them and reach Chirag on GitHub or LinkedIn.",true);
    if(status===422&&data.fields){for(const f of fields)show(f,data.fields[f]);tell("Check the fields marked above, then send again.");const bad=fields.find(f=>data.fields![f]);if(bad)inputs[bad].focus();return}
    if(status===429)return tell(held<=10?"That was quick. Wait a few seconds, then send again. Your words are still here.":`Too many messages from this connection. Try again in ${Math.ceil(held/60)} minutes. Your words are still here.`,held>10);
    if(!status)return tell("Could not reach the server: no connection, or it took too long. Your words are still here. Check your connection and send again.",true);
    tell(status>=500?"The message did not go through on our side. Your words are still here. Send again, or copy them and use another way.":"The server refused the message. Copy your words, reload the page and try again.",true);
  },o);

  // Pressing a field with a pad brings out letters for it, and Done puts them away again.
  const type=(edit:(was:string)=>string)=>{const i=inputs[to!];if(i.readOnly)return;i.value=edit(i.value);i.scrollLeft=i.scrollWidth;i.scrollTop=i.scrollHeight;i.dispatchEvent(new Event("input"))};
  const key=(text:string,press:()=>void,wide=false)=>{const b=make("button",{type:"button",...wide?{class:"pc-wide"}:{}},text);b.addEventListener("click",press,o);return b};
  // A name, and the first word of anything said, starts with a capital.
  keys.append(...[..."1234567890qwertyuiopasdfghjkl'zxcvbnm,.?"].map(c=>key(c,()=>type(was=>was+((to==="name"?/(^|[\s'-])$/:to==="message"?/(^|[.?!]\s)$/:/(?!)/).test(was)?c.toUpperCase():c)))),
    ...[..."@_-!"].map(c=>key(c,()=>type(was=>was+c))),key("Space",()=>type(was=>was+" "),true),key("Rub out",()=>type(was=>was.slice(0,-1)),true),key("Done",()=>{const f=to!;write();show(f,problem(f,clean(inputs[f].value,f==="message")));(inputs[fields[fields.indexOf(f)+1]]??go).focus()},true));
  function write(f?:Field){if(to)inputs[to].removeAttribute("data-to");to=f;keys.hidden=!f;if(!f)return;inputs[f].setAttribute("data-to","");keys.querySelectorAll("button")[14].focus();inputs[f].scrollIntoView({block:"nearest"})}
  const live=()=>[...(keys.hidden?box:keys).querySelectorAll<HTMLElement>("button,a[href],input,textarea")].filter(n=>n.tabIndex>=0&&n.offsetParent!==null);
  function turn(way:Go){
    box.setAttribute("data-pad","");const now=document.activeElement as HTMLElement,list=live(),f=fields.find(f=>inputs[f]===now);
    if(way==="close"){if(to){const f=to;write();inputs[f].focus()}else close()}
    else if(!list.includes(now))list[keys.hidden?1:0]?.focus();else if(way==="press"){if(!f)now.click();else if(!busy)write(f)}else toward(list,now,way)?.focus();
  }
  function close(){
    if(gone)return;gone=true;open=landed=undefined;off.abort();if(box.open)box.close();box.remove();
    (root.querySelector("canvas")??document.querySelector<HTMLCanvasElement>("canvas.p-canvas"))?.focus({preventScroll:true});onClose();
  }
  shut.addEventListener("click",close,o);box.addEventListener("close",close,o);
  // Ahead of the game's own listeners on the window: no key pressed here reaches the city. Releases still pass, so nothing sticks.
  addEventListener("keydown",e=>{
    e.stopImmediatePropagation();box.removeAttribute("data-pad");if(to){const f=to;write();inputs[f].focus()}
    if(e.key==="Escape"&&!e.isComposing){e.preventDefault();close();return}
    // The thank-you closes like every other sheet, but not on the very press that sent the message.
    if(done&&/^(Enter|e| )$/i.test(e.key)){e.preventDefault();if(!e.repeat&&performance.now()-done>600)close();return}
    if(e.key!=="Tab")return;
    const list=live(),i=list.indexOf(document.activeElement as HTMLElement),next=i<0?(e.shiftKey?-1:0):i+(e.shiftKey?-1:1);
    e.preventDefault();list.at(next%list.length)?.focus();
  },{...o,capture:true});
  // The keyboard on a phone shrinks only the visual viewport.
  const view=window.visualViewport,fit=()=>{
    const h=view?.height??innerHeight;box.style.setProperty("--h",h+"px");box.style.setProperty("--y",(view?.offsetTop??0)+"px");box.toggleAttribute("data-short",h<520);
    const at=document.activeElement;if(at instanceof HTMLElement&&body.contains(at))at.scrollIntoView({block:"nearest"});
  };
  view?.addEventListener("resize",fit,o);view?.addEventListener("scroll",fit,o);addEventListener("resize",fit,o);

  if(document.pointerLockElement)document.exitPointerLock();
  // The game keeps its text size setting on the heads-up display.
  box.style.setProperty("--size",getComputedStyle(root.querySelector(".p-hud")??root).getPropertyValue("--size")||"1");
  root.append(box);box.showModal();fit();
  // On glass, focusing a field would raise the keyboard over the question.
  (matchMedia("(pointer: coarse)").matches?title:draft.name?inputs.message:inputs.name).focus({preventScroll:true});
  return open={close,turn};
}
