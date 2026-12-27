// What the plan and the game both need to know about the things that stand about.
// Radius, height, and the speed in metres a second that knocks it flying.
export const props={
  lamp:[.22,6.2,9],palm:[.3,9,17],tree:[.4,7,17],parasol:[.12,2.4,1.5],lounger:[.55,.6,1.5],bin:[.32,1.05,2],bench:[.7,.9,6],hydrant:[.28,.9,7],
  meter:[.14,1.4,3],lantern:[.12,1.35,2.5],crate:[.5,.9,2],cone:[.22,.7,.5],stall:[1.15,2.5,7],cafe:[.6,2.5,3],barrel:[.42,1.1,3],board:[.25,2.3,1.5],castle:[.7,.8,1],
  bush:[.5,1,3],flower:[.6,.8,4],box:[.36,1.2,3],buoy:[.5,1.3,2],pin:[.62,3.4,2],tyres:[.65,1.2,4],flamingo:[.3,1.5,1.5],fence:[.95,1.05,2.5],
  signal:[.2,5.6,9],hedge:[.8,1.1,4],pump:[.5,1.9,6],speaker:[.16,1.3,2],chair:[.3,.9,1.5],duck:[.9,1.5,2],mast:[.18,9,99],rock:[1.1,1.4,99],cactus:[.34,2.2,3],ball:[1.1,2.2,99],drum:[.4,1,2],melon:[.4,.5,.5],
} satisfies Record<string,[number,number,number]>;
export type PropKind=keyof typeof props;
export const paints=["#f0483e","#ffb52e","#2fa6a0","#3a6fd0","#f4efe2","#ff7fa5","#24304a","#8ccf5a","#ff8a3c","#9a6be0"];
// Beside the long pontoon, close enough to step aboard, with the bow clear of the yacht ahead.
export const mooring={x:111.9,z:402,yaw:.4};
// Which of them come in the colour the plan gave them.
export const tinted=new Set<PropKind>(["tree","bush","hedge","chair","parasol","lounger","board","stall","cafe","box","ball","flamingo","drum"]);
