import type { Line } from "../story.ts";

// 2. CALL SHEET. Wednesday morning, puddles, thin sun. No song until the drum.
//   call: "Find Khan on the film set"
//   Hook: two photographs of one car, one of them crushed. Surprise: the last drum rattles. Laugh: "That pause was fifteen dollars."
//   Trailer moment: seven number plates pour out onto the pavement and a yellow one spins to a stop against Khan's shoe.
//   Honest route: the whole scene. It is two safety tests.
export const words:Record<string,Line>={
  // FILM chair, silent 2. The empty set, (-118,340). Khan alone in his chair with a flask, facing a street with nobody in it. He puts two
  // photographs side by side on a wet flight case: the same cream car, crushed, and the same cream car, going up a ferry ramp.
  "sheet-chair-1":["max","You came back here?"],
  "sheet-chair-2":["khan","Nobody expects an actor on set at nine."],
  "sheet-chair-3":["khan","Vale borrows a car for a film. He wrecks its twin and keeps the car."],
  "sheet-chair-4":["max","And the owner?"],
  "sheet-chair-5":["khan","Gets a letter. They sail tomorrow night. Seven cars, and one is a yellow taxi."],

  // PLAY "ride". mark: (-128,337), the coupe, Khan is mate. todo: "Drive Khan to Safe Enough". goal: the door at (52,-196).
  // The longest quiet road in the story, so let it be quiet. Leave two full seconds before ride-4, and four after ride-6.
  "sheet-ride-1":["max","The taxi's yours?"],
  "sheet-ride-2":["khan","My father's."],
  "sheet-ride-3":["max","What was he like?"],
  "sheet-ride-4":["khan","Thirty years of interviews, and nobody has asked me that."],
  "sheet-ride-5":["max","So?"],
  "sheet-ride-6":["khan","Punctual."],
  "sheet-ride-7":["max","Who signs for the cars?"],
  "sheet-ride-8":["khan","Oh, a nice man hands somebody a nice pen."],
  "sheet-ride-9":["max","Hands who?"],
  // There is no turning. The road is dead straight.
  "sheet-ride-10":["khan","Is this not our turning?"],

  // FILM door, silent 1. The pavement outside Safe Enough. Moxie comes down the steps talking. Invoice has been standing behind Max for
  // some time. Hold his silence for a full second before the last line, and let him check his watch.
  "sheet-door-1":["moxie","You jumped my car park! Love it. Never do it again."],
  "sheet-door-2":["moxie","Labels, then cones. No card, no crew."],
  "sheet-door-3":["max","I've driven before."],
  "sheet-door-4":["moxie","Off a roof. That's mostly falling."],
  "sheet-door-5":["invoice","I am Invoice. We have spoken about lunch."],
  "sheet-door-6":["invoice","That pause was fifteen dollars."],

  // PLAY "labels". mark: outside the door. todo: "Take the label test inside"
  // The school's own test, on eight drums from Vale's effects truck. They have come on a supermarket cart.
  // It runs on its own clock and has its own retry. lost: ["Not today","Two of those drums must never meet. You introduced them."]
  // lost: ["Everybody out","It is only a small cloud. It is quite a good colour."]
  // lost: ["Try again","Read, then carry. In that order it is a very easy job."]
  "sheet-labels-1":["moxie","Vale's effects drums. No labels! He says labels spoil the shot."],
  "sheet-labels-2":["max","I know that cart."],
  "sheet-labels-3":["moxie","It was just here one morning."],
  // Right bay, one of:
  "sheet-right-1":["moxie","Yes! And everyone keeps their eyebrows."],
  "sheet-right-2":["moxie","Look at you, reading!"],
  "sheet-right-3":["moxie","That's the one. Next, next, next."],
  "sheet-right-4":["moxie","See, this is why I like new people."],
  // Wrong bay, one of:
  "sheet-bad-1":["moxie","Nope! Those two make a cloud."],
  "sheet-bad-2":["moxie","That's how Skeet lost the eyebrow. Other bay!"],
  "sheet-bad-3":["moxie","Love the confidence. Wrong wall."],
  "sheet-bad-4":["moxie","Read it, then carry it. You're doing them backwards!"],
  // Dawdling, one of:
  "sheet-slow-1":["moxie","No pressure! There's a clock, but no pressure."],
  "sheet-slow-2":["moxie","Hug it and go. You're not dancing with it."],
  "sheet-slow-3":["moxie","I've had whole holidays quicker than this."],
  "sheet-slow-4":["moxie","Drums don't walk. We tried."],

  // FILM plates, silent 5. The pavement again, so nobody has to be built indoors. Max rolls the last drum out of the door. It rattles.
  // Moxie frowns and tips it. Number plates pour across the stones for longer than anybody expects. No music, only tin. One is yellow.
  // It rolls in a circle and stops against Khan's shoe. He does not need to bend down to know. Then he does.
  "sheet-plates-1":["max","This one rattles."],
  "sheet-plates-2":["moxie","They don't rattle. They really shouldn't rattle."],
  "sheet-plates-3":["max","Seven."],
  "sheet-plates-4":["khan","This one I can say with my eyes shut."],

  // PLAY "cones". mark: outside the door. todo: "Drive the cone course"
  // The school's own ten gates. Invoice walks among the cones in the yard, setting one straight with both hands.
  // lost: ["Three cones down","They are in a cone hospital. It is a shed."]
  // lost: ["Again","You went through the gate. So did the gate."]
  // lost: ["Out of time","Slow in, quick out. Not slow in, slow out, lunch."]
  "sheet-cones-1":["moxie","Ten gates. Slow in, tidy out. I'll be behind this wall."],
  "sheet-cones-2":["invoice","One cone, straightened by hand. Eight dollars."],
  // A cone goes over, one of:
  "sheet-cone-1":["moxie","That one was nearly retired!"],
  "sheet-cone-2":["moxie","Okay, you're allowed two. That's a rule, not a target."],
  "sheet-cone-3":["moxie","It didn't even move! It's a cone!"],
  "sheet-cone-4":["invoice","I had only just straightened that."],
  // A clean run of gates, one of:
  "sheet-gate-1":["moxie","Oh, that's tidy. That's so tidy."],
  "sheet-gate-2":["moxie","Who even are you? Keep going!"],
  "sheet-gate-3":["moxie","Skeet hit twenty one of these. There are twenty."],
  "sheet-gate-4":["moxie","Yes! I'm coming out from behind the wall!"],

  // FILM card, silent 3. The pavement. Moxie slaps a card into Max's hand. He asks the question while he is still looking at it. Khan opens
  // his mouth, and nothing comes: two full seconds on his face. Invoice puts his pencil away. That is the third pause. See scene 10.
  "sheet-card-1":["moxie","You're cleared. Terrible photo. Keep it."],
  "sheet-card-2":["max","How did Vale get your father's taxi?"],
  "sheet-card-3":["invoice","I will not be charging for that one."],
  "sheet-card-4":["khan","We need one real car that is supposed to be scrap."],
  "sheet-card-5":["moxie","Skeet knows. He'll make you bowl for it."],
  // As he walks away, by telephone:
  "sheet-bill-1":["invoice","Two pauses, one cone. With the tape and the lunch, ninety dollars."],

  // BARKS on the ride. One of each four.
  "sheet-wait-1":["khan","I am in no hurry. The ferry is."],
  "sheet-wait-2":["khan","I would get out and walk, but then people see me walking."],
  "sheet-wait-3":["khan","Is it broken, or are we thinking?"],
  "sheet-wait-4":["khan","My father could wait like this. I never learned it."],
  "sheet-wrong-1":["khan","I believe the school is behind us, getting smaller."],
  "sheet-wrong-2":["khan","A charming street. It was charming the last time too."],
  "sheet-wrong-3":["khan","I do not drive, so I say this humbly. No."],
  "sheet-wrong-4":["khan","We are now lost in a town with one main road."],
  "sheet-hit-1":["khan","That was a parked car. It had not done anything."],
  "sheet-hit-2":["khan","This is the calm one of our drives, I thought."],
  "sheet-hit-3":["khan","They will pass you. They are kind people."],
  "sheet-hit-4":["khan","There was tea in this cup."],
};
