import type { Line } from "../story.ts";

// ONE MORE TAKE, a shooting script in ten files. Read this page first, whichever scene is yours.
//
// HOW TO READ IT. Beats are in playing order. FILM is hands off, and `silent` is the time with no words in it. PLAY is his.
//   Ids are <mission>-<beat>-<number> and are also the names of the recordings, so change the words, never the id.
//   A beat marked "one of" is a bark: pick in turn or at random with s.bark, never two in a row. Everything else plays in order.
//   todo, call and lost are ready to copy. Every step that can fail has three retry sheets: use them in turn, by s.takes.
//   Keep {name} out of any new line. The few lines that have it can only be recorded for a player called Max.
//
// WHO IS TALKING. Cover the names and you should still know.
//   Max says little and means it. Khan speaks in whole, warm, furnished sentences and hardly ever shortens a word. When he changes
//   the subject, that is the guilt. Invoice itemizes. Vale says please, uses your name and never needs an exclamation mark. Nana is
//   numbers and short verbs. Ferro plays down disasters. Moxie runs ahead of her own sentence. Skeet claims, then gives himself away.
//   Every line Duke says is about Duke. Mrs. Gupta says "dear" and then the worst true thing. Pip apologizes for the furniture.
//   Extras that come back: pip "Pip" (kind skater, clipboard), Vale's assistant: scenes 1, 5, 9, 10. landlady "Landlady" (retiree):
//   scenes 1, 10. sandy "Officer Sandy" (cop): scenes 1, 9. heavy is the game's own suit in the nearest chasing car.
//
// THE WEEK. Tuesday: scene 1. Wednesday: 2, 3, 4. Thursday: 5, 6. Friday: 7, 8. Saturday night: 9. Three weeks on: 10.
//   Seven stolen cars. Six are on the ferry once Nico has his back, and the seventh on board is a surprise: Duke's own gold one.
//
// THE OWNERS (extras, from scene 8 on). Everybody was sent a letter, and a signed photograph of Khan, instead of a car.
//   gupta  Mrs. Gupta       cream sedan      "My son was born in that car. The hospital validated the parking."
//   otis   Otis (foodie)    red pickup       "It never started on a Monday. I've missed that."
//   rosa   Rosa (dancer)    pink convertible "The roof never worked. I know every cloud in this town."
//   hank   Hank (retiree)   teal camper      "We were going to see the mountains. Della's still packed."
//   lulu   Lulu (surfer)    green van        "The whole band learned to argue in this van."
//   nico   Nico (skater)    blue hatch       "Four payments left. On a car they told me was dead."
//   and the yellow taxi, which was Khan's father's.
//
// THE THREAD UNDER EVERYTHING. Khan's father waited outside his first audition with the meter running. Khan said ten minutes, came out
//   famous and went home in Vale's car. The meter has never been switched off. Nobody is told the whole of it before scene 5.
//   Khan has never read a thing he signed, and he cannot drive. In scene 9 he does both, on live television.
//
// INVOICE'S BILL. It is always right, so add up if you change anything.
//   1 roof tape 40, lunch 12 = 52. 2 two pauses 30, one cone 8 = 90. 3 one nap 30 = 120. 4 one bolt 5, one performance 85 = 210.
//   5 one album 20, hearing it 20 = 250. 6 one suit, pressed 60 = 310. 7 a door, four hours 100 = 410. 8 five posters 50 = 460.
//   9 one final form, observed 50 = 510. 10 Khan reads all of it, then signs. Paid.
//
// THE CARTS. Max took ten out and brought nine back. The tenth turns up in every scene and nobody explains it.
//   2 under the drums. 3 crossing the strip. 4 in the yard. 5 outside the record shop, full of an album nobody wants. 6 at sea.
//   7 on the roof of Crown Tower. 8 holding the paste, until it is not. 9 parked in front of the taxi. 10 it comes home by itself.
//
// SECRETS. Small, optional, no marker on the map, nothing depends on them. Stand there on foot and press act.
//   a. The tenth cart. Sat on the deck of the S.S. REFUND, the wreck in the shallows at (190,142), like a passenger. Any time.
//   b. Driver of the month. A row of twelve framed photographs on the back wall of the TAXI! rank, (-107,257). One man, twelve
//      times, standing beside a yellow taxi. After the story there is a thirteenth frame, and it is his son.
//   c. The view. A small bill taped to the rail at the top of Lantern Light. It is not on the running total. He forgot his pen.
//   d. One more take. A chalk cross on the stage at OPEN MIKE, (-117,99). Each press is another go at the line. After the third,
//      a voice from the empty seats. Nobody is ever there.
//   e. The notice. The post that held the advert, at the dark end of the film set, (-194,338), once scene 1 is over. It has layers.
//
// 1. DRIVE. Tuesday night, rain. Song "take".
//   Hook: a star gets in on the wrong side and says one word. Surprise: the car hunting you is your own car.
//   Laugh: "Then we shall park." Trailer moment: the roof, the gap between the towers, and "Not yet."
//   Honest route: nobody has to be hit. Outrun the double, and with the patrol either lose it or stop and take a friendly warning.
export const words:Record<string,Line>={
  // FILM open, silent 9. Under 40 seconds in all, and it moves like it. Five pictures, each one worse weather than the last.
  // A. Flamingo Motel, (-66,-452), hour 18.45, the last of the sun. The sign says VACANCY. Then from his door, looking out: he is about
  //    to knock, she stands there with her arms folded, and behind them a couple walks off laughing with his key.
  "drive-open-1":["landlady","It's gone. Four minutes ago."],
  "drive-open-2":["max","I've been standing here for five."],
  // B. Market lane, hour 18.7. Max leans into a long train of carts from (-139,152) to (-196,152) with the shopkeeper trotting beside
  //    him, counting. He looks back and shrugs at the tenth. It thinks about that, turns, and rolls out of the picture.
  "drive-open-3":["grocer","You took ten out. That's nine."],
  "drive-open-4":["max","One had somewhere to be."],
  // C. No words. He walks towards the rain at the end of the street. over: "DRIVER WANTED. CASH. EXPERIENCE OPTIONAL." Film lights come on.
  // D. The set, (-140,336), hour 20.2, the rain rig pouring on a street that was already wet. Pip hurries in under a clipboard and
  //    gives him one sheet of paper. Close on it: an empty page with one typed line in the middle, which Max reads out.
  "drive-open-5":["pip","You're the driver? Good. This is your page."],
  "drive-open-6":["max","Drive when Khan gets in."],
  // E. Good shoes walk into the headlights and the rest of Khan follows, face last. On his own side somebody is waiting with a pen, so
  //    he arrives with his umbrella folded, takes the driver's door and climbs in across Max, seen through the windscreen. He is comfortable at once.
  "drive-open-7":["khan","Drive."],
  "drive-open-8":["max","They haven't called action."],
  "drive-open-9":["khan","{name}, I was supposed to enter from the other side. Does it look like I'm following the script?"],
  //    No cut here. The camera drifts back through the rear window into its driving place, and the car is his.

  // PLAY "go". mark: the hero coupe, (-128,337) facing +x, Khan is mate. todo: "Drive"
  // Barriers, extras in raincoats and one tea table leave in a hurry as he pulls out onto Harbour Road. Then a voice on the car radio,
  // so gentle that it takes a second to find it frightening.
  "drive-go-1":["vale","Nobody shout, please. Keep rolling."],
  "drive-go-2":["max","Where are we going?"],
  "drive-go-3":["khan","Away. It is an underrated direction."],

  // PLAY "double". mark: rolling on Harbour Road. todo: "Stay ahead of your double"
  // An identical coupe swings out of the lights, same plate, same dent. It draws level and leans. Crowds line the sidewalk with their
  // phones up: they think it is the new movie. About 45 seconds. He is through when the double has been behind him for long enough.
  // It can go wrong by stopping (boxed in) or by wrecking the car.
  // lost: ["Cut!","Both cars stopped. Only one of them was meant to."]
  // lost: ["Cut!","The double did it better. He has asked us to mention it."]
  // lost: ["Reset, please","Same rain, same road, more road this time."]
  "drive-double-1":["max","That's this car."],
  "drive-double-2":["khan","They build every car twice. One to wreck and one to admire."],
  "drive-double-3":["max","Which one are we?"],
  "drive-double-4":["khan","That is what I got in to find out."],
  // Duke, through his window, when he is alongside. One of:
  "drive-duke-1":["duke","That's my light you're in!"],
  "drive-duke-2":["duke","I do my own stunts! You're doing them wrong!"],
  "drive-duke-3":["duke","They want my left side! Move over!"],
  "drive-duke-4":["duke","I'm on the poster! Who are you on?"],
  // The sidewalk, as he goes by. One of (extra fan "Bystander"):
  "drive-fan-1":["fan","It's the new movie! Get the crash!"],
  "drive-fan-2":["fan","Who's the nobody driving?"],
  "drive-fan-3":["fan","The money they spend on rain!"],
  "drive-fan-4":["fan","Khan! Khan! Do the face!"],

  // PLAY "patrol". mark: on the strip. todo: "Lose the beach patrol". uses: ["patrol"]
  // Two patrol buggies pull out behind the pair of them. The double stops at once, because somebody has asked Duke for a photograph.
  // Now it is only Max. Shaken off or stopped, both go on: stopping gets him a warning and a wave (sandy-1, sandy-2).
  "drive-patrol-1":["sandy","Pull over, please! Both of you! Or whichever!"],
  "drive-patrol-2":["duke","Officer! This is my good side!"],
  "drive-patrol-3":["khan","An autograph or an arrest. With me it is hard to tell."],
  "drive-sandy-1":["sandy","That's a warning. Is that Khan?"],
  "drive-sandy-2":["sandy","It's still a warning. Loved the one with the horse."],

  // PLAY "roof". mark: the foot of the ramp, (-200,262). todo: "Up the ramp"
  // Three of Vale's sedans close the road ahead without hurrying. The only gap left is Park It.
  "drive-roof-1":["khan","Up."],
  "drive-roof-2":["max","That's a car park."],
  "drive-roof-3":["khan","Then we shall park."],

  // PLAY "jump". mark: the roof, (-172,287), y 12, facing +x. todo: "Jump off the roof"
  // The sedans stop across the top of the ramp behind him, side by side, and simply wait. At the far edge a masked man in a dinner
  // jacket has taped an arrow to the concrete. He is standing beside it, eating a sandwich. He steps back. The sandwich does not make it.
  // Short of the edge or short of the landing is a lost take, back on the roof in two seconds.
  // lost: ["Nearly","The script says he lands. He skipped a page."]
  // lost: ["Once more","Gravity was early. Everybody else was very good."]
  // lost: ["Again, please","The arrow points at the gap. It was a hint."]
  "drive-jump-1":["invoice","Between the towers! Not at the towers!"],
  "drive-jump-2":["max","How far down is that?"],
  "drive-jump-3":["khan","In the script we are already there."],
  "drive-jump-4":["khan","I would not brake."],
  // Only for whoever stops up there to think about it:
  "drive-jump-5":["khan","I say this as a coward. The long pedal."],
  // In the air: slow, the engine note gone, rain hanging, the whole wet city below. Two lines and no more. This is the trailer.
  // Leaving the roof is his. The flight is the film's: whatever the run up, the car flies one clean line between the towers.
  "drive-air-1":["max","This isn't a road."],
  "drive-air-2":["khan","Not yet."],

  // FILM land, silent 2. They roll to a stop under the lamps past the landing. Steam, ticking metal, rain. Two men looking straight ahead.
  // The song stops dead on the landing. After the second line the glovebox rings, there is a telephone in it. Then Khan gets out, says one
  // thing over the roof, and walks away into the headlights of somebody who stopped to let them land. The song comes back on the title.
  "drive-land-1":["max","Why my side?"],
  "drive-land-2":["khan","On my side there was a man holding a pen."],
  "drive-land-3":["invoice","Invoice speaking. Roof tape, forty. One lunch, twelve. Fifty two dollars."],
  "drive-land-4":["max","I don't have fifty two dollars."],
  "drive-land-5":["khan","On set at nine, {name}. Until then, do not sign anything."],

  // BARKS, for all of the above. One of each four.
  // Something missed by a coat of paint:
  "drive-near-1":["khan","I have kissed people from further away than that."],
  "drive-near-2":["khan","For that part they normally put down a mattress."],
  "drive-near-3":["khan","In the film you will want to miss by less."],
  "drive-near-4":["khan","I read that man's newspaper as we passed. It is about us."],
  // Good driving:
  "drive-good-1":["khan","You have done this before. Please say that you have."],
  "drive-good-2":["khan","Lovely. I believed every second of it."],
  "drive-good-3":["khan","If you were an actor I would have you replaced."],
  "drive-good-4":["khan","My hair moved. It is contracted not to."],
  // Hitting something:
  "drive-hit-1":["khan","You found the wall. Now find the road."],
  "drive-hit-2":["khan","Tell me that was on purpose. I will believe you."],
  "drive-hit-3":["khan","I felt that one in my last three films."],
  "drive-hit-4":["khan","It still goes. I shall need a short lie down."],
  // Standing still:
  "drive-wait-1":["khan","The word was drive."],
  "drive-wait-2":["khan","We appear to have become a parked car."],
  "drive-wait-3":["khan","I have had trailers that moved more than this."],
  "drive-wait-4":["khan","Take your time. I have only stolen myself."],
  // Back towards the set:
  "drive-wrong-1":["khan","That is the film set. We have just left the film set."],
  "drive-wrong-2":["khan","If we go back I must say my line, and it is a terrible line."],
  "drive-wrong-3":["khan","Behind us are four cameras and a contract."],
  "drive-wrong-4":["khan","I said away. This is toward."],

  // SECRETS, see the top of the file.
  "drive-secret-a":["max","You got further than I did."],
  "drive-secret-b":["max","Driver of the month. Same man, twelve times."],
  // Only once the story is over, at the thirteenth frame:
  "drive-secret-b2":["max","Trainee of the month. He looks terrified."],
  "drive-secret-c":["invoice","To the use of one view: four dollars. Sunset is extra."],
  "drive-secret-d1":["max","Drive."],
  "drive-secret-d2":["max","Drive?"],
  "drive-secret-d3":["max","DRIVE!"],
  "drive-secret-d4":["khan","The second one."],
  "drive-secret-e":["max","Seven notices under mine. Seven names, crossed out."],
};
