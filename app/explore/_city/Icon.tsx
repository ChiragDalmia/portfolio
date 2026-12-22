import type { Page } from "./runtime";

const art:Partial<Record<Page,string>>&Record<string,string>={
  phone:"M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z M10 18.5h4 M11 5h2",
  map:"M2.5 5 9 2.8l6 2.4 6.5-2.3V19L15 21.2l-6-2.4L2.5 21z M9 3v15.7M15 5.3v15.8",
  work:"M4 6.5h16a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2z M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M2 12h20M10 12v2h4v-2",
  messages:"M20 16a2 2 0 0 1-2 2H9l-6 3V6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z M7 9h9M7 13h6",
  photo:"M3.5 7H7l1.8-3h6.4L17 7h3.5A1.5 1.5 0 0 1 22 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18.5v-10A1.5 1.5 0 0 1 3.5 7zm13 6a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z",
  garage:"M3 12 6 5.5h12l3 6.5v6H3z M3 12h18M6 15h2m8 0h2M5 18v2m14-2v2M1 10h3m16 0h3",
  races:"M5 22V3m0 1c6-4 9 3 16-1v11c-6 4-10-3-16 1m5-12v11m5-10v11M5 9c6-4 9 3 16-1",
  pass:"M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zM14 5v2m0 4v2m0 4v2",
  radio:"M5 4 19 1M3 6h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM13 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm3-2h3m-3 4h3",
  links:"M10 14a5.5 5.5 0 0 0 8 0l2.2-2.2a5.5 5.5 0 0 0-8-8l-1.4 1.4M14 10a5.5 5.5 0 0 0-8 0l-2.2 2.2a5.5 5.5 0 0 0 8 8l1.4-1.4",
  settings:"M3 5h4m4 0h10M3 12h10m4 0h4M3 19h5m4 0h9M7 2h4v6H7zM13 9h4v6h-4zm-5 7h4v6H8z",
  pause:"M7.5 5h2v14h-2zm7 0h2v14h-2z",
  reset:"M4 10a8.2 8.2 0 1 1 2 8M4 4v6h6",
  close:"M5 5l14 14M19 5 5 19",back:"M19 12H4m7-7-7 7 7 7",next:"M5 12h15M13 5l7 7-7 7",
  sun:"M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0zM12 2v2m7 1-1.5 1.5M22 12h-2m-1 7-1.5-1.5M12 22v-2m-7-1 1.5-1.5M2 12h2m1-7 1.5 1.5",
  moon:"M20 15a9 9 0 0 1-11-11 9.2 9.2 0 1 0 11 11z",
  pin:"M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  up:"M12 21V3M4 11l8-8 8 8",walk:"M15 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM5 12l2-3 5-2 2 4 4 1M12 7l-2 7 5 3 1 5M10 14l-2 4-5 2",
  cycle:"M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4",
  search:"M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 7 7",
  tram:"M6 3h12l2 3v11H4V6zm-2 9h16M12 3v9m-5 3h1m8 0h1M8 17l-3 5m11-5 3 5M8 20h8M9 1h6",
  sound:"M3 9v6h4l6 5V4L7 9zM17 8.5a5 5 0 0 1 0 7M19.6 5.6a9 9 0 0 1 0 12.8",mute:"M3 9v6h4l6 5V4L7 9zM16.5 9.3l5.4 5.4M21.9 9.3l-5.4 5.4",
  play:"M6 3 20 12 6 21Z",bell:"M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20a2 2 0 0 0 4 0",done:"M4 12l6 6L21 6",
  help:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0zM9 9a3 3 0 1 1 4.2 2.75c-.8.3-1.2.8-1.2 1.75V14m0 3v.3",
};
export default function Icon({name,size=22}:{name:string;size?:number}){
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round"><path d={art[name]??art.pin}/></svg>;
}
