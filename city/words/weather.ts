import type { Line } from "../story.ts";

// 7. ABOVE THE WEATHER. Friday, just after sunrise, wet grass, a lid of cloud. Song "clouds", which should wait for the first ring.
//   call: "Meet Ferro at the airfield"
//   Hook: a lever that nobody has ever pulled. Surprise: Invoice is already behind the door Max fell out of the sky to open.
//   Laugh: "I took the lift." Trailer moment: out of the top of the cloud into sunlight, and for once nobody says anything.
//   Honest route: following is all he does. The plane ahead is never touched, and the pilot knows he is there.
export const words:Record<string,Line>={
  // FILM lesson, silent 3. (470,-98). The trainer on the grass, purple, patched. Ferro points at things from outside with a mug.
  "weather-lesson-1":["ferro","Stick moves the plane. Throttle moves the noise."],
  "weather-lesson-2":["max","And this one?"],
  "weather-lesson-3":["ferro","Never found out. Never needed it. Leave it be."],
  "weather-lesson-4":["ferro","Go through the rings. If you miss the ground, well done."],

  // PLAY "rings". mark: (478,-104) facing down the runway, in the trainer. todo: "Take off down the runway", then todo: "Fly through the rings".
  // uses: ["sky"]. Five of the nine are enough, in any order, and the first is straight ahead. Ferro is on the radio, sitting on the wing of the
  // other plane, eating toast.
  // lost: ["Bit of a landing","Ferro has seen worse. He was in it."]
  // lost: ["Once more","The plane is fine. It has a hill in it."]
  // lost: ["From the top","Up is the blue one. In the mornings it is grey."]
  // Through a ring, one of:
  "weather-ring-1":["ferro","Neat. The last pupil took it home with him."],
  "weather-ring-2":["ferro","That's one more than most."],
  "weather-ring-3":["ferro","Good. You can breathe, by the way."],
  "weather-ring-4":["ferro","Through the middle. Bit flash. Well done."],
  // Past a ring, one of:
  "weather-miss-1":["ferro","That was the outside of it. Roomy, out there."],
  "weather-miss-2":["ferro","It'll wait. It's a ring. Go round."],
  "weather-miss-3":["ferro","Close. For a bus."],
  "weather-miss-4":["ferro","You've frightened a pelican. He was due."],
  // Too low, one of:
  "weather-low-1":["ferro","That's a wave. They're usually under you."],
  "weather-low-2":["ferro","The sea's coming up. No. That's you."],
  "weather-low-3":["ferro","If you can read the boats, pull back a touch."],
  "weather-low-4":["ferro","Fish don't need to know you that well."],
  // Doing nothing much, one of:
  "weather-idle-1":["ferro","Lovely circle. Any plans?"],
  "weather-idle-2":["ferro","You've about an hour of fuel. The gauge says four. It's an optimist."],
  "weather-idle-3":["ferro","I'd aim at something. Not a hard something."],
  "weather-idle-4":["ferro","It's gone quiet up front. I'd want it louder."],

  // PLAY "follow". mark: in the air, over (330,60), y 40. todo: "Follow Vale's plane". goal: his plane.
  // It lifts off the water beside the yacht in two white lines. The chase starts with wheels almost in the waves, bends under Lantern Bridge,
  // climbs along the hill, then goes straight up at the cloud. Vale is on an open channel, as if from the next table. Never let two of
  // these run together: leave him six seconds of air between lines. Too far for ten seconds loses him.
  // lost: ["Gone","He left you some very nice sky."]
  // lost: ["Lost him","You were following a gull. It was flattered."]
  // lost: ["Once more","Stay behind him. Not so far behind that it is a different day."]
  "weather-follow-1":["max","He's up."],
  "weather-follow-2":["ferro","Stay on his tail. Near enough to be rude."],
  "weather-follow-3":["vale","Good morning, {name}. What a clear channel this is."],
  "weather-follow-4":["vale","My pilot says you'll stall. I asked him to be kinder."],
  "weather-follow-5":["vale","Clouds ahead. People turn back at clouds. It isn't a failing."],
  // Far behind, one of:
  "weather-far-1":["ferro","He's a dot. You want him at least a smudge."],
  "weather-far-2":["ferro","Cut the corner. The sky's got no kerbs."],
  "weather-far-3":["ferro","Nose down, then up. It's cheating. Do it."],
  "weather-far-4":["ferro","He's not slowing. I'd not slow."],

  // PLAY "cloud", no new mark. White, wet, engine only, the instruments shaking. He pulls the lever. A little pair of wipers starts to go.
  "weather-cloud-1":["max","I pulled the lever."],
  "weather-cloud-2":["ferro","Did you? What is it?"],
  "weather-cloud-3":["max","It's the wipers."],
  "weather-cloud-4":["ferro","Forty years I've leaned out of the window."],
  // Then out of the top, y 190. Sun. The music opens and the talking stops. Nothing at all for five full seconds. Then, softly:
  "weather-above-1":["ferro","I never say anything up here either."],

  // PLAY "drop". The other plane tips a wing and goes back down through a gap. Three small parachutes open under it, each with a film can.
  // They land on the roof of Crown Tower, (71,176,113). todo: "Jump for Crown Tower", then in the air todo: "Land on the roof".
  // mark: in the trainer above the tower. lost: ["Missed","It is a large roof. It is a larger town."]
  // lost: ["Very close","You have landed on a dentist."]
  // lost: ["Once more","Steer for the big dish. Forgive yourself early."]
  "weather-drop-1":["max","He's dropping them on the tower."],
  "weather-drop-2":["ferro","Then so are you. Parachute's under the seat. Should be."],
  "weather-drop-3":["max","What about your plane?"],
  "weather-drop-4":["ferro","She knows the way. She's done it without me before."],

  // PLAY "roof". On the roof, among aerials, one supermarket cart. todo: "Open the roof door"
  "weather-roof-1":["max","How."],

  // FILM reels, silent 4. He drags the bolt back. Invoice is standing exactly behind the door, straight, hands folded, a sandwich box at his
  // feet. Then the projector: the wreck, the fire, somebody shouting cut. Max does not look at the wreck. He looks behind it, where a cream
  // car, quite whole, drives carefully across the corner of the picture and waits at a red light.
  "weather-reels-1":["invoice","I took the lift."],
  "weather-reels-2":["max","Why didn't you get the film?"],
  "weather-reels-3":["invoice","This door only opens from your side. I have been here since four."],
  "weather-reels-4":["max","Look behind the wreck."],
  "weather-reels-5":["invoice","That is the real one, going home. I am still on fire."],

  // PLAY "take". todo: "Take the film cans". Three cans. The last has no dust on it, and a label in very neat writing: {name}. SATURDAY.
  // Folded under it is a wreck form for a gold sports car, not yet signed. He pockets it. That is Duke's, and it matters in scene 9.
  "weather-take-1":["max","This one's got my name on it."],
  "weather-bill-1":["invoice","One door, four hours, one hundred dollars. Four hundred and ten."],

  // FILM screens, silent 2.5. Below them, one after another, every screen in the plaza turns the same soft grey, and there is Vale, in a
  // jumper. The whole town stops walking to listen. By the end every face down there is looking up.
  "weather-screens-1":["vale","Good morning, Port 510. I'm sorry to spoil a nice day."],
  "weather-screens-2":["vale","This is {name}. He's not a bad person. He's only dangerous."],
  "weather-screens-3":["vale","If you see him, please don't shout. Just ring me."],
  "weather-screens-4":["max","How many screens does he own?"],
  "weather-screens-5":["invoice","I would take the stairs."],
};
