import type { Line } from "../story.ts";

// 3. FAKE WRECKS. Wednesday, late sun into dusk. Song "strip" from the moment the sedans appear.
//   call: "Find Skeet at the bowling lane"
//   Hook: the only man who knows will not say, unless you beat him. Surprise: there is somebody asleep in the back of the car.
//   Laugh: "Officially, I died in this car in March." Trailer moment: Nana's door coming down and the blue car sliding under it.
//   Honest route: bowl him, follow at a distance, and the driver hands you the keys himself. Then drive well. Nobody is touched.
export const words:Record<string,Line>={
  // FILM lane, silent 1. (92,-428). Skeet polishing a ball with his own sleeve, one foot up on the bench, waiting to be asked. Moxie leans
  // on the ball return with chips.
  "wrecks-lane-1":["skeet","The yard? Course I know. I basically run it. They don't know that yet."],
  "wrecks-lane-2":["max","Where is it?"],
  "wrecks-lane-3":["skeet","You'd have to beat me. I average sixty. Ask anybody."],
  "wrecks-lane-4":["moxie","He counts his practice balls."],
  "wrecks-lane-5":["skeet","That's strategy!"],

  // PLAY "bowl". mark: the lane. uses: ["bowl"]
  // Five frames each, turn about, on the city's own lane. Skeet throws one ball a frame, two of them for the gallery, and stands behind him and helps.
  // He keeps just far enough ahead that the last ball decides it: by seven pins, then by five, then by none. Another take starts at the fourth frame.
  // lost: ["Skeet wins","He has asked for a statue. Moxie says the last two frames don't count."]
  // lost: ["Again","The pins are still there. That was the problem."]
  // lost: ["Best of three","He is telling Moxie about it. She was here."]
  // One each time they start again:
  "wrecks-one-1":["skeet","One ball a frame. I've never needed the second."],
  "wrecks-one-2":["skeet","I'm tired from winning. That's your chance."],
  "wrecks-one-3":["skeet","Left hand. Eyes shut. Moxie, say when."],
  // A strike or a spare, one of:
  "wrecks-strike-1":["skeet","Lane's bent! I bent it!"],
  "wrecks-strike-2":["skeet","I was about to tell you to do that!"],
  "wrecks-strike-3":["skeet","That's my ball. That's just my ball working."],
  "wrecks-strike-4":["skeet","Yeah, well, it's not a sport."],
  // A gutter, one of:
  "wrecks-gutter-1":["skeet","That's how I open. Lets the lane relax."],
  "wrecks-gutter-2":["skeet","Leave it. The gutter's where I do my best work."],
  "wrecks-gutter-3":["skeet","I'm not laughing. I've got a condition."],
  "wrecks-gutter-4":["skeet","See, now I feel bad. I don't, but I could."],
  "wrecks-gutter-5":["skeet","You're allowed to hit them. That's the whole game."],
  "wrecks-gutter-6":["skeet","I knew a guy who bowled like that. He's in a band now."],
  // Down the middle, and nothing falls, one of:
  "wrecks-miss-1":["skeet","It moved! Pins do that when I look at them."],
  "wrecks-miss-2":["skeet","So close. That's bowling for no."],
  "wrecks-miss-3":["skeet","Right through them. Respectful. I like it."],
  "wrecks-miss-4":["skeet","They're only pins. They're more scared of you."],
  // His own balls. One he throws while he is on the telephone, and one with both hands, on one knee:
  "wrecks-call-1":["skeet","Hang on, I'm at work. Yeah. Bowling."],
  "wrecks-call-2":["skeet","Can't talk, I'm in a final. No, sitting down soon."],
  "wrecks-grip-1":["skeet","This is the professional grip."],
  "wrecks-grip-2":["skeet","Two hands. That's twice the bowling."],
  // Waiting, one of:
  "wrecks-idle-1":["skeet","You throwing it or adopting it?"],
  "wrecks-idle-2":["skeet","I bowled a perfect game once. Lights were off."],
  "wrecks-idle-3":["skeet","I've got a meeting after this. With a guy. Big guy."],
  "wrecks-idle-4":["skeet","It's heavy, yeah? Mine's heavier. That's the same one."],

  // PLAY "tip". On the way back up the lane, no film. While he talks a freshly washed blue hatch rolls out of the car wash behind him,
  // (8,-460), and turns up the street. Moxie sees it first.
  "wrecks-tip-1":["skeet","I let you have that. Somebody write that down."],
  "wrecks-tip-2":["moxie","Nobody's writing it down."],
  "wrecks-tip-3":["skeet","Port 510 Cargo, by the docks. They wash them at the gas station first."],
  "wrecks-tip-4":["moxie","Wash them like that blue one? That one there? Leaving?"],

  // As Max gets on her bike:
  "wrecks-ride-1":["moxie","Take my bike! Hang back! You're traffic!"],
  // Along the way, if he is doing it right:
  "wrecks-tail-1":["max","He's indicating. Nobody's there. Who does that?"],
  "wrecks-tail-2":["max","He stopped. For a red light. What's he hiding?"],
  "wrecks-tail-3":["max","He let a pigeon cross. This man is a professional."],

  // PLAY "follow". mark: beside Moxie's bike, (96,-345), or whatever he likes. todo: "Follow the blue car"
  // About 40 seconds round the north blocks, ending at the top of the strip, (28,-440). Moxie on the phone, eating. Too close and he
  // speeds up, too far for ten seconds and he is gone.
  // lost: ["He got away","He was indicating. He gave you every chance."]
  // lost: ["Lost him","It was a small blue car in a town with three."]
  // lost: ["From the wash","Close enough to see. Far enough to look like traffic."]
  // Too far, one of:
  "wrecks-far-1":["moxie","He's getting small! Why's he getting small?"],
  "wrecks-far-2":["moxie","More pedal! The good pedal!"],
  "wrecks-far-3":["moxie","I can see him from here, and I'm at the snack bar!"],
  "wrecks-far-4":["moxie","Left! He went left! Your other one!"],
  // Another take, after too close:
  "wrecks-back-1":["moxie","Again! And hang back this time!"],
  // Too close, one of:
  "wrecks-close-1":["moxie","Too close! You're basically his trailer!"],
  "wrecks-close-2":["moxie","Drop back. Look at a shop. Look bored!"],
  "wrecks-close-3":["moxie","He's looked in his mirror twice. Be a tree!"],
  "wrecks-close-4":["moxie","Give him room. Pretend he smells."],

  // PLAY "keys". He pulls over at the top of the strip and gets out with a clipboard (extra mover "Driver", kind goon). He is glad somebody has
  // come. todo: "Talk to the driver", then "Get in the blue car"
  "wrecks-keys-1":["mover","You from the office? Finally. Here. It pulls left."],
  "wrecks-keys-2":["max","I'm not from the office."],
  "wrecks-keys-3":["mover","Nobody is, mate. Sign here."],
  "wrecks-keys-4":["max","I was told not to."],
  "wrecks-keys-5":["mover","Suit yourself. It's scrap anyway. Lovely engine."],

  // PLAY "strip". mark: (22.4,-436) facing south in the blue hatch. todo: "Get to Nana's before the door shuts". Countdown on screen.
  // He is hardly in the seat when the one beside him says good evening, and three sedans come round the corner. Everybody says his piece before the
  // clock starts, because the run belongs to the horns. Then down the strip, and west to (-267,411). At about z 0 the supermarket cart crosses the road, in no hurry.
  // It can go wrong on the clock or by being boxed in.
  // lost: ["The door is shut","Nana does not open doors twice. She made an exception."]
  // lost: ["Boxed in","Three cars, one gap, and you were very polite about it."]
  // lost: ["Once more","Invoice would like it noted that he was facing backwards."]
  "wrecks-strip-1":["invoice","Good evening. Please do not brake suddenly."],
  "wrecks-strip-2":["max","How long have you been there?"],
  "wrecks-strip-3":["invoice","Officially, I died in this car in March. I sleep very well in it."],
  "wrecks-strip-4":["nana","Nana Bolt. Moxie called. My garage door drops in forty seconds."],
  "wrecks-strip-6":["nana","I can hear you. Don't lift. Duck."],
  // The tenth cart, crossing at about z 0:
  "wrecks-cart-1":["invoice","That cart has right of way."],
  // One street before the harbour:
  "wrecks-turn-1":["nana","Harbour Road. Right. Brake late."],
  // The sedans, from their windows, one of:
  "wrecks-heavy-1":["heavy","That car's been crushed! Officially!"],
  "wrecks-heavy-2":["heavy","You're driving a write-off! Pull over!"],
  "wrecks-heavy-3":["heavy","He won't even shout at us! It's horrible!"],
  "wrecks-heavy-4":["heavy","Come back! There's a form for this!"],
  // Good speed, one of:
  "wrecks-fast-1":["nana","Good. Fourth. Hold it."],
  "wrecks-fast-2":["nana","Two car lengths. Make it five."],
  "wrecks-fast-3":["invoice","I have been blown up with less urgency."],
  "wrecks-fast-4":["nana","Better. You found third."],
  // Slow, or hit something, one of:
  "wrecks-slow-1":["nana","Forty? Walk, then."],
  "wrecks-slow-2":["nana","That's six seconds. Buy them back."],
  "wrecks-slow-3":["invoice","My head has met the other window."],
  "wrecks-slow-4":["nana","It's a hatch. Hit nothing. It feels everything."],
  // Any street will do. Off the strip, one of:
  "wrecks-wrong-1":["nana","That's not the strip. Fine. Follow the arrows."],
  "wrecks-wrong-2":["invoice","This is a scenic route. I do not bill for those."],
  "wrecks-wrong-3":["nana","Long way round. Drive it like the short one."],

  // FILM proof, silent 1. The door hits the ground behind them. Nana is already reading the number off the bonnet, wrench in hand.
  // Then Invoice takes a bolt out of his breast pocket and holds it to the light like a jewel.
  "wrecks-proof-1":["nana","Number matches. Crushed in March, says the letter."],
  "wrecks-proof-2":["invoice","I died in its twin. Very well, too. The door was plywood."],
  "wrecks-proof-3":["max","So where's the paperwork?"],
  "wrecks-proof-4":["invoice","The yard office. I could simply walk in. I have a bolt."],
  "wrecks-proof-5":["max","A what?"],
  // By telephone, afterwards:
  "wrecks-bill-1":["invoice","One interrupted nap, thirty dollars. One hundred and twenty to date."],
};
