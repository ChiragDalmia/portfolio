import type { Line } from "../story.ts";

// 9. ONE MORE TAKE. Saturday night, floodlights, storm coming. Song "final", then nothing at all, then "home".
//   call: "Get to the starting grid"
//   Hook: the villain wishes him luck. Surprise: the last car off the ferry is gold. Laugh: the taxi is held up by a supermarket cart.
//   Trailer moment: one pair of headlights, very slow, indicator on, rolling into the biggest live shot in the city.
//   Honest route: drive a clean race and finish in the first three. The owners fetch their own cars with their own keys.
//
//   The numbers are for four laps with rain at the end of the second. If the race is a different length, change grid-1 and form-3.
//   Two films are running at once here, and he only sees one. The other comes over the radio, and it is funnier than it is safe.
export const words:Record<string,Line>={
  // FILM grid, silent 4. (24,-470). Engines, big screens, a drone shot down the strip. Every screen shows Vale at a desk with flowers. Duke is on the
  // grid beside Max, being photographed by a man he pays. Max holds a folded form out of his window. Duke does not take it.
  "take-grid-1":["nana","Four laps. Dry now. Rain on lap two."],
  "take-grid-2":["duke","You're in my photograph."],
  "take-grid-3":["max","There's a wreck form here for your car."],
  "take-grid-4":["duke","I don't read. I'm read about."],
  "take-grid-5":["vale","Good evening, everybody. Do drive carefully."],

  // PLAY "wall". mark: on the grid. todo: "Choose your tires". The Pit Wall sheet: title "Pit wall", text "Nana wants a word. One word."
  // rows: "Soft" note "Quick for two laps. Then it is ice." | "Medium" note "Does what it says." | "Hard" note "Slow now. Still there later."
  "take-soft-1":["nana","Softs. Pass early, pay later. Go."],
  "take-medium-1":["nana","Mediums. Boring. Boring wins."],
  "take-hard-1":["nana","Hards. They'll leave you. Wait."],

  // PLAY "race". mark: the grid. todo: "Finish in the top three". Out of the top three at the flag, or a wreck, is a retry.
  // lost: ["Fourth","Close. They do not interview close."]
  // lost: ["Once more","Everybody was very brave. Three of them were faster."]
  // lost: ["Cut!","The car would like the wall to know it is sorry."]
  "take-start-1":["nana","Lights. Wait. Wait. Drive."],
  // A place won, one of:
  "take-up-1":["nana","That's one. Next."],
  "take-up-2":["nana","Good. Breathe out. Brake at the board."],
  "take-up-3":["nana","He's behind. Leave him there."],
  "take-up-4":["nana","Clean. Again."],
  // A place lost, one of:
  "take-down-1":["nana","He's past. Take him at The Kink."],
  "take-down-2":["nana","That cost one. Swear, then drive."],
  "take-down-3":["nana","Let him go. His tires won't."],
  "take-down-4":["nana","Mirror. That was the mirror's job."],
  // Good corners, one of:
  "take-fast-1":["nana","Two tenths. Do it again."],
  "take-fast-2":["nana","That's the lap. That one."],
  "take-fast-3":["invoice","I have stopped eating to watch."],
  "take-fast-4":["nana","Late brake. Early gas. Good."],
  // Wide, on the grass, into something, one of:
  "take-wide-1":["nana","Grass. No grip. Come back."],
  "take-wide-2":["nana","Three tenths, gone. Forget it."],
  "take-wide-3":["nana","Wall's not on the line."],
  "take-wide-4":["nana","Brake sooner. Leave faster."],
  // Duke, alongside. Two before the rain, two in it and two after it:
  "take-duke-1":["duke","They came to see me win!"],
  "take-duke-2":["duke","My helmet's got my face on it! Look!"],
  "take-duke-3":["duke","My hair's getting wet! It's insured!"],
  "take-duke-4":["duke","I've practiced my wave! I need this!"],
  "take-duke-5":["duke","Is it dry? Nobody tells me anything!"],
  "take-duke-6":["duke","I'm winning! Am I winning? Somebody read me the board!"],
  // Last lap. He pulls level down the back straight, and again into the last corner:
  "take-level-1":["nana","He's level. Hold your line."],
  "take-level-2":["duke","I can see my face in your door!"],
  // Tires going, at 30, 20, 10 and nothing left:
  "take-worn-1":["nana","Tires at thirty. Nurse them."],
  "take-worn-2":["nana","Twenty. No heroics."],
  "take-worn-3":["nana","Ten. That's not grip. That's luck."],
  "take-worn-4":["nana","Nothing left. Box. Box now."],

  // Stopped, or facing the wrong way, one of:
  "take-idle-1":["nana","You've stopped. It's a race."],
  "take-idle-2":["nana","Wrong way. Turn. Faster than that."],
  "take-idle-3":["invoice","I can see your headlights. I should not be able to."],
  "take-idle-4":["nana","First gear. Then the others."],

  // PLAY "call". Lap three. todo: "Pit before the rain". Invoice has been posted on a roof at The Kink as the weather station. It is his decision
  // when to come in: too soon is slow in the dry, too late is a lap on glass. Pit lane from (22,-500) to the box at (7.5,-454).
  "take-call-1":["invoice","It is raining on my left shoulder."],
  "take-call-2":["nana","Twenty seconds, then. You call it."],
  "take-call-3":["invoice","It is now raining on the rest of me."],
  // In time, too early, too late:
  "take-box-1":["nana","Wets on. Two point one. Go."],
  "take-box-2":["nana","Early. It's dry. Be gentle till it isn't."],
  "take-box-3":["nana","You're skating. In. Now."],
  // Drying out, on the last visit:
  "take-box-4":["nana","Slicks on. They're cold. So be nice."],

  // PLAY "ferry", under laps two to four, on the crew's own channel, one line at a time and never over Nana's. In this order. Between lines
  // cut the camera to nothing: he is racing, and has to picture it. ferry-6 to ferry-10 belong to the last lap but one.
  "take-ferry-1":["moxie","Gate's open! Everybody walk normal! Skeet, normal!"],
  "take-ferry-2":["ferro","Captain's watching the race. Bless him."],
  "take-ferry-3":["gupta","I'm in my car. Somebody has been eating in it."],
  "take-ferry-4":["skeet","Which way's reverse? Asking for the pickup."],
  "take-ferry-5":["khan","I am in the taxi. I have found the one that goes."],
  "take-ferry-6":["moxie","That's five off! Where's six? Khan? Where's six?"],
  "take-ferry-7":["khan","There is something in my way. It is a supermarket cart."],
  "take-ferry-8":["nana","Go round it."],
  "take-ferry-9":["khan","I am going round it. I am doing eleven. It feels like flying."],
  // He was the last one off. Tonight he goes first.
  "take-ferry-10":["nana","Everybody wait. He leads. Then nobody has to pass him."],
  "take-ferry-11":["moxie","Um. There's one more on here. It's gold."],

  // PLAY "form". Duke comes out of the pits ahead of him with one lap to go, flames and all. If he pits he wins it back on the line. If he does
  // not, the tires will tell him. Both can work.
  "take-form-1":["invoice","Your rival's got a new set of tires. I think this is his final form."],
  "take-form-2":["nana","His final form is eight tenths faster. Pit."],
  "take-form-3":["nana","One lap. He's ahead. Fix that."],

  // PLAY "last". On the final straight Vale comes on the radio, quite close.
  "take-last-1":["vale","Fourth would be a lovely result, {name}. I own a building. There's an apartment in it."],
  // The same offer to somebody in fifth or worse, for whom fourth would be a promotion.
  "take-last-5":["vale","Stay back there, {name}. It suits you. I own a building. There's an apartment in it."],
  "take-last-2":["vale","It has a door."],
  "take-last-3":["nana","Who's that?"],
  "take-last-4":["max","Wrong number."],
  // FILM finish. The line in slow motion, his face with the place in big type, Nana, one of these three, and then the bill.
  "take-flag-1":["nana","First. You can breathe now."],
  "take-flag-2":["nana","Second. That's a podium. That's a microphone."],
  "take-flag-3":["nana","Third. Third gets a microphone too."],
  // Rolling back in, first three:
  "take-bill-1":["invoice","One final form, observed. Fifty. That makes five hundred and ten."],

  // PLAY "walk". mark: by the podium, on foot. todo: "Walk to the microphone". From here on nothing can be lost.
  // Rain easing, thousands of phones. Under everything, if you listen for it, a small patient click, somewhere up the road.

  // THE ENDING. Five films in a row, under three minutes in all, the only long ones in the story. Skipping goes to the next film, not past them all.
  // FILM live, silent 6. The host, delighted, holds out the microphone (extra host "Host"). Max takes the camera operator gently by the elbow and turns
  // him round. On every screen in the city: a dark road. Then, a long way off, two small yellow lights, and an indicator going.
  // They take their time. Behind them another pair. Then another.
  "take-live-1":["host","Live on every screen! Who on earth are you?"],
  "take-live-2":["max","The driver. Could you point that at the road?"],
  "take-live-3":["host","What is that?"],
  "take-live-4":["max","That's a taxi."],
  "take-live-5":["vale","Cut the feed now, please."],
  "take-live-6":["pip","No, thank you."],

  // FILM read, silent 6. The taxi stops across the grid, a little crooked. Khan gets out of the driving side. Vale is already there, with an umbrella
  // held over him, a sheet of paper and a pen. Khan looks at the pen for a long time. Mrs. Gupta takes the glasses off her own nose.
  // He reads slowly, into the microphone, to the whole city, like a man reading in a language he was too proud to say he did not have.
  "take-read-1":["vale","You're tired, old friend. Sign this, and it was all a stunt."],
  "take-read-2":["gupta","Here. They're strong."],
  "take-read-3":["khan","'I accept that all seven cars were destroyed.'"],
  "take-read-4":["khan","I can see them from here."],
  "take-read-5":["khan","I signed seven like this. I did not read one."],
  "take-read-6":["invoice","Seven deaths, Mr. Vale. Payment was due in thirty days."],

  // FILM meter, silent 9. He gives the pen back. He walks past every camera to the taxi, and leans in. Now we know what the clicking was. Close on the
  // red numbers. His hand goes under the dash, to a place no passenger would look. Click. It is the first real silence in the whole story.
  // Let it last four seconds before he speaks and three after. No music. He is not acting, and we can tell, because it is so small.
  "take-meter-1":["khan","Sorry I took so long."],

  // FILM owners, silent 6. The camera swings back to him, of course. He puts his hand over the lens and turns it away. "home" begins, quietly.
  // One owner at a time, each beside a car, each looking slightly past the camera, as people do. Cut on the last word, never after it.
  "take-owners-1":["khan","No. Not me. Them."],
  "take-owners-2":["otis","It never started on a Monday. I've missed that."],
  "take-owners-3":["rosa","The roof never worked. I know every cloud in this town."],
  "take-owners-4":["lulu","The whole band learned to argue in this van."],
  "take-owners-5":["nico","Four payments left. On a car they told me was dead."],
  "take-owners-6":["hank","We were going to see the mountains. Della's still packed."],
  "take-owners-7":["gupta","I'd like my photograph signed again, please. Properly."],
  // Skeet parks the gold car at the end of the line. Duke, still in his helmet, walks round it twice.
  "take-owners-8":["duke","That's mine. Then whose was I driving? Somebody read me something!"],

  // FILM home, silent 8. Officer Sandy, out of breath, with a notebook. Vale does up one button. Nobody moves. He sets off up the strip on foot, under
  // his umbrella, getting smaller. Then the taxi: Khan is behind the wheel, and reaches across to open the wrong door for Max.
  // Last picture: low down the wet strip, the taxi leading at eleven miles an hour, and all of them going home behind it until only the lights are left.
  "take-home-1":["sandy","A quick word, sir. Several, actually."],
  "take-home-2":["vale","Of course. Would somebody call me a car?"],
  "take-home-3":["gupta","It's a nice evening, dear. Walk."],
  "take-home-4":["khan","Where to?"],
  "take-home-5":["max","Somewhere with a door."],
  "take-home-6":["khan","They have not called action."],
  "take-home-7":["max","Drive."],
};
