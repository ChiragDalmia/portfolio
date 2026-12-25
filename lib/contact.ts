// The contact form's rules, shared by the form and the route so both say the same thing.
export type Field="name"|"email"|"message";
export type Values=Record<Field,string>;
export type Errors=Partial<Record<Field,string>>;
export const limits={name:80,email:254,message:[10,4000]} as const;
export const maxBytes=32_768;
export const fields=["name","email","message"] as const;

// Control characters and the marks that reorder text never get through. One-line fields lose line breaks too,
// so nothing typed can start a new mail header.
const junk=/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g;
export function clean(value:unknown,lines=false){
  if(typeof value!=="string")return "";
  const s=value.replace(/\r\n?|[\u2028\u2029]/g,"\n").replace(junk,"");
  return (lines?s:s.replace(/\s+/g," ")).trim();
}
const address=/^[^\s@<>()[\]\\,;:"]{1,64}@[^\s@<>()[\]\\,;:"./]+(\.[^\s@<>()[\]\\,;:"./]+)*\.[^\s@<>()[\]\\,;:"./]{2,}$/;

export function problem(field:Field,value:string){
  if(field==="name")return !value?"Enter your name.":value.length>limits.name?`Keep your name to ${limits.name} characters.`:undefined;
  if(field==="email")return !value?"Enter your email so Chirag can reply.":value.length>limits.email||!address.test(value)?"That email looks incomplete. Use the form you@example.com.":undefined;
  const [least,most]=limits.message;
  return !value?"Write a message.":value.length<least?`Write at least ${least} characters.`:value.length>most?`Too long by ${value.length-most} characters. The limit is ${most}.`:undefined;
}
export function check(input:Partial<Record<Field,unknown>>){
  const values:Values={name:clean(input.name),email:clean(input.email),message:clean(input.message,true)},errors:Errors={};
  for(const f of fields){const p=problem(f,values[f]);if(p)errors[f]=p}
  return {ok:!Object.keys(errors).length,values,errors};
}
