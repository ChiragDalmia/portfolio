import type { Line } from "../story.ts";

// 2. CALL SHEET. Wednesday morning, puddles, low sun. No song until the cones.
//   call: "Find Khan on the film set"
//   Hook: a cream car falls out of the sky onto its roof, and its twin goes up a ferry ramp. Then Moxie falls off a roof to say hello.
//   Surprise: the last drum rattles. Laugh: "That pause was fifteen dollars. So is this one."
//   Trailer moment: seven number plates pour out onto the pavement and a yellow one lies down in front of Khan's shoes.
//   Honest route: the whole scene. It is two safety tests.
export const words:Record<string,Line>={
  // FILM chair. The empty set, (-118,340). Khan alone in his chair with a cup, facing a street with nobody in it. Then what he says, as he says
  // it: a pair of good shoes, two folded hands and a face with the sun behind it, a cream car landing on its roof in the middle of the street, and the same car going up a ferry ramp.
  "sheet-chair-1":["max","You came back here?"],
  "sheet-chair-2":["khan","Nobody looks for an actor at nine."],
  "sheet-chair-3":["khan","Vale. He produces my films. And steals cars."],
  "sheet-chair-4":["khan","He borrows yours, wrecks its twin, ships the real one."],
  "sheet-chair-5":["khan","Seven cars sail tomorrow night. One is a yellow taxi."],
  "sheet-chair-6":["khan","We steal them back. We need a crew."],

  // PLAY "ride". mark: (-128,337), the coupe, Khan is mate. todo: "Drive Khan to Safe Enough". goal: the door at (52,-196).
  // The longest quiet road in the story, so let it be quiet. Leave two full seconds before ride-4, and four after ride-6.
  "sheet-ride-0":["khan","Moxie runs the best stunt crew in town. She falls off things for a living."],
  "sheet-ride-1":["max","That taxi. It's yours?"],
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

  // FILM arrive. The pavement outside Safe Enough, and a crash mat. Moxie comes off the roof, past the sign and into the mat, and gets up talking.
  // Invoice has been standing behind Max for some time. Hold his silence for a full second before the last line, and let him check his notes.
  "sheet-door-1":["moxie","You jumped my car park! Love it. Never again."],
  "sheet-door-2":["moxie","Want my crew? Get a stunt card. Labels, then cones."],
  "sheet-door-3":["max","I've driven before."],
  "sheet-door-4":["moxie","Off a roof. That's mostly falling."],
  "sheet-door-5":["invoice","I am Invoice."],
  "sheet-door-6":["invoice","That pause was fifteen dollars. So is this one."],

  // PLAY "labels". mark: outside the door. todo: "Take the label test"
  // The school's own test, on eight drums from Vale's effects truck. They have come on a supermarket cart.
  // It runs on its own clock and has its own retry. The lost lines are in reels/sheet.ts, and they say what really happened.
  "sheet-labels-1":["moxie","Vale's effects drums. No hazard signs! He says they spoil the shot."],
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
  "sheet-slow-3":["moxie","I've had whole vacations shorter than this."],
  "sheet-slow-4":["moxie","Drums don't walk. We tried."],

  // FILM plates, silent 5. The pavement again, so nobody has to be built indoors. Max walks the last drum over on its edge, both hands on the rim. It rattles.
  // Moxie frowns, and he tips it. Number plates pour across the boards for longer than anybody expects. No music, only tin. One is yellow.
  // It lies down in front of Khan's shoes, and he goes down on one knee to it. He says nothing for a second and a half. Then he does.
  "sheet-plates-1":["max","This one rattles."],
  "sheet-plates-2":["moxie","They don't rattle. They really shouldn't rattle."],
  "sheet-plates-3":["max","Seven."],
  "sheet-plates-4":["khan","This one I can say with my eyes shut."],

  // FILM yard, then PLAY "cones". todo: "Drive the cone course". Behind the school is somebody's idea of a street: painted houses on sticks, a sky
  // that is not finished, lamps, crash mats and three examiners. The school's own ten gates. The lost lines are in reels/sheet.ts.
  "sheet-cones-1":["moxie","Ten gates. You may hit two cones. I'll be behind these tires."],
  // Once a cone is down, or seven gates in if none is:
  "sheet-cones-2":["invoice","One cone, straightened by hand. Eight dollars."],
  "sheet-cones-3":["invoice","One cone, frightened. Eight dollars."],
  // A cone goes over, one of:
  "sheet-cone-1":["moxie","That one was nearly retired!"],
  "sheet-cone-2":["moxie","Okay, you're allowed two. That's a rule, not a target."],
  "sheet-cone-3":["moxie","It didn't even move! It's a cone!"],
  "sheet-cone-4":["invoice","I had only just straightened that."],
  // A clean run of gates, one of:
  "sheet-gate-1":["moxie","Oh, that's tidy. That's so tidy."],
  "sheet-gate-2":["moxie","Who even are you? Keep going!"],
  "sheet-gate-3":["moxie","Skeet hit twenty one of these. There are twenty."],
  "sheet-gate-4":["moxie","Yes! I'm coming out from behind the tires!"],

  // FILM card, silent 3. The pavement. Moxie holds out a yellow card, Max takes it, and we get a look at the photograph. He asks the question while he is still looking at it. Khan opens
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
