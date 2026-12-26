import type { Line } from "../story.ts";

// 8. SECOND UNIT. Friday, dusk into night. Song "hush", with "rain" for the driving lesson.
//   call: "Meet the crew at Nana Bolt's"
//   Hook: six cars, and the only driver is Skeet. Surprise: the back row of the drive-in is not full of strangers.
//   Laugh: Khan learns which one goes. Trailer moment: headlights come on along the back row, one car after another.
//   Honest route: posters, a class and sitting still. Nobody has to be outrun, though he may if he likes.
export const words:Record<string,Line>={
  // FILM cold. Max walks up to the garage. Vale is on every radio at once, and people put their phones down and turn away.
  "unit-radio-1":["vale","He's still out there. If you see him, just ring me."],
  "unit-cold-1":["fan","I clapped for him on Tuesday."],
  // He has an umbrella up. It has not rained since Wednesday.
  "unit-cold-2":["nana","It isn't raining."],
  "unit-cold-3":["max","It's a disguise."],
  // FILM plan, silent 2. Nana's garage, (-267,400). Everybody round a hood with a harbour chart and six toy cars on it.
  "unit-plan-1":["nana","Six cars. One ferry. Gate's open eleven minutes, at race time."],
  "unit-plan-2":["khan","The podium speaks live, on every screen he owns."],
  "unit-plan-3":["max","So we race, and we rob a ferry."],
  "unit-plan-4":["gupta","Nobody's robbing, dear. We're collecting."],
  "unit-plan-5":["nana","I need six drivers. I have Skeet."],
  // PLAY "load", straight after, on the way to the car.
  "unit-load-1":["max","The owners can drive."],
  "unit-load-2":["moxie","Bring their keys? They think the cars are dead!"],
  "unit-load-3":["max","I kept a key once. To an apartment."],

  // PLAY "posters". mark: outside Nana's, (-255,394). todo: "Put up the posters". goal: the nearest board without one.
  // Five boards: (44,112), (-14,239), (-100,206), (-206,262), (60,360). Nico, whose car it was, rides along with the paste. The town has seen
  // Vale's broadcast: people cross the road, point, ring. Vale's sedans turn up if he lingers, and following is all they do.
  // lost: ["Boxed in","They were very kind about it. They have a chair for you."]
  // lost: ["Once more","One board at a time. Paste side down."]
  // lost: ["Boxed in again","You were recognized by a man who thought you were taller."]
  // The clock on the screen is this, and it starts with the car.
  "unit-paste-0":["nico","Five boards. The paste dries in half a minute!"],
  "unit-paste-1":["nico","Found this outside. It's perfect for the paste."],
  "unit-paste-2":["max","Give it a minute."],
  // Two boards later it comes loose. It overtakes them, on the inside, and stays in front until both of them have said so.
  "unit-cart-1":["nico","Is that our paste?"],
  "unit-cart-2":["max","It knows where we're going."],
  // Caught by hand, or already waiting at the last board:
  "unit-cart-3":["nico","Got it! It was going downhill. Emotionally."],
  "unit-cart-4":["nico","How did it get here first?"],
  "unit-cart-5":["max","Don't ask it."],
  // The street, seeing him, one of (extra local "Neighbour"):
  "unit-local-1":["local","That's him! The dangerous one!"],
  "unit-local-2":["local","He looked so normal on the screen."],
  "unit-local-3":["local","Don't shout, he said not to shout!"],
  "unit-local-4":["local","I'm ringing that nice man."],
  // Vale again, on the car radio, never raising his voice:
  "unit-radio-2":["vale","Nobody's cross with him. I've told the patrol to be gentle."],
  "unit-radio-3":["vale","If it were me, I'd want somebody to ring."],
  // And once more, rolling in at the drive-in:
  "unit-radio-4":["vale","He'll be hungry by now. If you feed him, ring me after."],
  // The patrol, once, on the long leg. Stopping for her is only a friendly word:
  "unit-sandy-1":["sandy","Pull over, please! There's paste on the road!"],
  "unit-sandy-2":["sandy","That's a warning. For the paste."],
  "unit-sandy-3":["sandy","They told my sister her van was wrecked. Mind how you go, love."],
  // A sedan that has come alongside:
  "unit-heavy-1":["heavy","He'd only like a chat, sir. There's a chair."],
  "unit-heavy-2":["heavy","Bring your keys. That's quite good, that."],
  // Skeet and Moxie by phone, going well, one of:
  "unit-post-1":["skeet","I know a guy who does posters. It's me. I'm the guy."],
  "unit-post-2":["moxie","That's another! It's nearly straight!"],
  "unit-post-3":["skeet","I did one too. It's on a dog. Long story."],
  "unit-post-4":["moxie","They're reading it! They're actually reading it!"],
  // Too slow, one of:
  "unit-late-1":["nana","Boards. Plural. Move."],
  "unit-late-2":["nana","Paste dries in half a minute. So do you."],
  "unit-late-3":["moxie","Stick it and run! It's a poster, not a mural!"],
  "unit-late-4":["skeet","I'd be done by now. I'd be done twice."],
  // One person at each board, reading it as he drives off. Do not explain them. Only the keys matter. In this order:
  "unit-key-1":["otis","A red pickup? I've still got the key. Stupid, really."],
  "unit-key-2":["rosa","They sent me a photograph. Of him."],
  "unit-key-3":["lulu","What time's this race?"],
  "unit-key-4":["hank","Della. Della, fetch the keys."],
  // At the fifth there is nobody. Only the poster, and a yellow taxi on it, drawn by hand.
  "unit-bill-1":["invoice","Five posters, ten dollars each. One is upside down. Four hundred and sixty."],

  // "class". mark: Nana's yard, (-266,372). The course builder with real cars: put the steps in order and the crew acts out whatever you say.
  // The seven steps are the school's own. As each is put in the right place somebody at the desks has a word:
  // lost: ["Three wrong","Class dismissed. They have all gone the same way, into a wall."]
  // lost: ["Again","You gave them certificates first. Skeet has framed his."]
  // lost: ["From the start","A convoy is a queue with ambition. Order matters."]
  "unit-class-1":["moxie","Seven steps, one convoy. What's first? Skeet, hand down."],
  "unit-enrol-1":["gupta","Put my name down. Spell it properly this time."],
  "unit-ident-1":["skeet","I've got three IDs. Which one's good?"],
  "unit-train-1":["ferro","I've led a convoy before. Parts of it arrived."],
  "unit-attend-1":["moxie","Everyone say here! Skeet, just the once."],
  "unit-assess-1":["nana","Nine metres apart. Thirty an hour. Nobody overtakes."],
  "unit-issue-1":["rosa","It's got my face on it. I look insured."],
  "unit-check-1":["khan","They have confirmed that I am me. It is a relief."],
  // The sum at the end. Everybody looks at the only car with nobody in it, and then at him.
  "unit-count-1":["nana","Six cars. Five drivers. Who takes the taxi?"],
  "unit-count-2":["moxie","Khan?"],
  "unit-count-3":["khan","I have people for that."],
  // In the wrong place. Each of them says what is wrong with it, and the sheet says it again beside the answer:
  "unit-order-1":["nana","No. That's fourth. We're on two."],
  "unit-order-2":["nana","Test them on what? Somebody ends up in the sea."],
  "unit-order-3":["nana","What passes? Nobody has one."],
  "unit-order-4":["moxie","Ooh, no. That's how you get Skeet."],
  "unit-order-5":["nana","Still too early. Passes come sixth."],
  // Another take of the class, and only of the class:
  "unit-order-6":["nana","Again. From the top."],

  // FILM lesson, silent 1.5. The same yard, the last light, two cones, the blue hatch. Khan at the wheel with both hands on it, as if it were a tray.
  // It is a funny scene until line 5. Do not cut away after line 7. He turns the key himself. Then Max pats the roof, and lets go.
  "unit-lesson-1":["max","That's the brake."],
  "unit-lesson-2":["khan","And the one that goes?"],
  "unit-lesson-3":["max","The other one."],
  "unit-lesson-4":["khan","Fifty three films. They pulled the car with a rope."],
  "unit-lesson-5":["khan","My father offered. Every Sunday."],
  "unit-lesson-6":["max","What did you say?"],
  "unit-lesson-7":["khan","That I had people for that."],
  // FILM loop. He drives round them by himself, in hops and then not in hops. PLAY "away", Khan beside Max, the last light going.
  "unit-loop-1":["max","Look up! Not at the hood!"],
  "unit-loop-2":["gupta","Second gear, dear. It won't bite."],
  "unit-loop-3":["moxie","He's doing it! Skeet, he's doing it!"],
  "unit-away-1":["nana","Vale's men. Two streets off. Take Khan. Hide."],
  "unit-away-2":["khan","I went round a whole cone."],
  "unit-away-3":["max","You went over it."],
  "unit-away-4":["khan","I went round it afterwards."],
  // A black sedan comes the other way, slowly. Khan goes below the window. Then it turns round.
  "unit-away-5":["khan","I am not here. I am upholstery."],
  "unit-away-6":["max","They're turning round."],
  // If nobody drives:
  "unit-away-7":["nana","Why are you still here? Drive!"],
  // lost: ["Found you","He only wanted a word. He had brought a chair for it."]

  // PLAY "hide". mark: at the gate, the blue hatch, Khan is mate. goal: the bay in the back row, facing the screen.
  // Vale's man drives the rows with his lamp on. On the screen, a stranger's work: the portfolio tour. Get down, stay still, and pull Khan down
  // each time he sits up. A moving car or a head in the lamp is another take.
  // lost: ["Lights","You have been asked to leave by a man with an ice cream. Get down before he comes round."]
  // lost: ["He found his light","Khan sat up, and the lamp was very happy to see him. Keep him down."]
  // lost: ["Once more","Hitting your mark means staying on it."]
  "unit-hide-1":["khan","Who is this man on the screen?"],
  "unit-hide-2":["max","He makes things."],
  "unit-hide-3":["khan","He has made a great many things."],
  "unit-hide-4":["heavy","Excuse me. Has anybody seen a dangerous driver?"],
  "unit-hide-5":["della","Shh! We're watching this."],
  "unit-hide-6":["heavy","Who's that in there?"],
  "unit-hide-7":["della","That's only my nephew. And his grandfather."],
  "unit-hide-8":["khan","His what?"],
  // He sits up for this, with the lamp two cars away:
  "unit-hide-13":["khan","Wait. This is the good part."],
  // Parked with his back to it:
  "unit-hide-9":["khan","The film is the other way."],
  // When it ends, and nobody has moved:
  "unit-hide-10":["khan","Nothing in it exploded."],
  "unit-hide-11":["max","No."],
  "unit-hide-12":["khan","I watched all of it."],
  // If he fidgets, one of, all whispered:
  "unit-still-1":["khan","Lower. You have a very visible head."],
  "unit-still-2":["khan","Not the lights. I know lights. They tell everybody."],
  "unit-still-3":["khan","If you start the engine I shall have to act."],
  "unit-still-4":["khan","Stay. It is the hardest thing I was ever paid for."],

  // FILM row, silent 6. The torches go out of the gate. The film ends. Then, at the far end of the row, one pair of headlights. The next car. The
  // next. In every window somebody is holding up a key. Mrs. Gupta knocks on the glass. Khan starts to get out, with a speech on his face.
  "unit-row-1":["della","We read your poster."],
  "unit-row-2":["khan","I should say something to them."],
  "unit-row-3":["gupta","Drive your father's taxi. Then say it."],
  "unit-row-4":["nana","Race is tomorrow. Nine thirty. You start last."],
};
