import type { Line } from "../story.ts";

// 6. SLOW BOAT. Thursday, half past four, low gold light. Song "hush" from Vale's first line, then drums from the first buoy.
//   call: "Find Cap Ferro at the marina"
//   Hook: Ferro would like the guests shown around, clumsily. Surprise: the third guest takes his hat off, and it is Vale.
//   Laugh: Invoice, sitting beside him, asking to be paid for seven deaths. Trailer moment: the bow of a whole ferry sliding to a stop
//   over one small boat with one small light.
//   Honest route: the buoys pop back up and harbour lights are made to be switched. Nobody is rammed. The ferry just waits its turn.
// Extras: guest1 "Guest" (tourist). Invoice wears a sun hat over the mask. Vale sits at the back with his hat down.
export const words:Record<string,Line>={
  // FILM dock, silent 2.5. (118,382). Ferro and Max side by side on a bollard, looking at a very large, very tired ferry. Cars in tarps are
  // going up her ramp. One of the tarps is ticking.
  "boat-dock-1":["ferro","That's her. The Reliable Two. Sails at six."],
  "boat-dock-2":["max","What happened to the first one?"],
  "boat-dock-3":["ferro","Settled. On the bottom, mostly."],
  "boat-dock-4":["ferro","No buoys, no channel. No channel, no sailing."],
  "boat-dock-5":["ferro","So take these guests out for a look round. Clumsily."],

  // PLAY "tour". mark: (112,402) in the launch. todo: "Take the guests to the lighthouse". goal: out through (182,440), then (392,88).
  // Max reads the tour off a card. The supermarket cart goes past the other way, upright, on the tide.
  "boat-tour-1":["max","On your left, the sea."],
  "boat-tour-2":["guest1","And on the right?"],
  "boat-tour-3":["max","More of it."],
  "boat-tour-4":["max","It floats."],
  "boat-tour-5":["ferro","Everything does, for a bit."],

  // PLAY "guest". When he slows down beside the lighthouse. todo: "Take him to the yacht". goal: (352,120).
  // Nobody has been looking at the man in the back. He takes his hat off and folds it. The camera comes round behind Max's shoulder and stays
  // there. The boat still has to be driven, all the way through this.
  // lost: ["Overboard","Everybody was very wet and one of them was very polite."]
  // lost: ["Cut!","The boat is fine. It is just lower than before."]
  // lost: ["Once more","That was a rock. It is on the tour now."]
  "boat-guest-1":["vale","You steer beautifully, {name}. What a shame about the paperwork."],
  "boat-guest-2":["invoice","Mr. Vale. Seven deaths, still outstanding."],
  "boat-guest-3":["vale","It's in the post, Invoice."],
  "boat-guest-4":["max","What do you want?"],
  "boat-guest-5":["vale","For you to have a nice career. I've brought a pen."],
  "boat-guest-6":["max","I read things first."],
  "boat-guest-7":["vale","That must make life very slow."],
  // At the yacht. He steps across without looking down and leaves the hat on the seat.
  "boat-guest-8":["vale","This is me. Oh, and we sail at five now. I do like to be early."],

  // PLAY "buoys". mark: beside the yacht, (330,120), Vale gone. todo: "Smash the buoys". uses: ["buoy"]. Countdown on screen.
  // Eight, up the coast from the harbour mouth to the pier and back again in whatever order he likes. The guests are still aboard, and have
  // begun to enjoy themselves.
  // lost: ["Time","The channel is still there. So is your dignity. One must go."]
  // lost: ["Once more","Ferro says you missed one. It waved."]
  // lost: ["Again","Too tidy. You are meant to be bad at this."]
  "boat-buoys-1":["guest1","Is this still the tour?"],
  "boat-buoys-2":["max","This is the clumsy part."],
  "boat-buoys-3":["guest1","Do that one! Do that one!"],
  // A buoy goes, one of:
  "boat-pop-1":["ferro","Oh dear. The tide, I expect."],
  "boat-pop-2":["ferro","He was new, too."],
  "boat-pop-3":["ferro","Tut. Somebody ought to look into that."],
  "boat-pop-4":["ferro","Never liked him. Always leaning."],
  // Too slow, one of:
  "boat-slow-1":["ferro","No rush. She's only leaving for good."],
  "boat-slow-2":["ferro","That's a nice speed for a funeral."],
  "boat-slow-3":["ferro","The throttle's the big one. It goes further than that."],
  "boat-slow-4":["ferro","They've started her engine. No panic. Some panic."],
  // Hitting something that is not a buoy, one of:
  "boat-bump-1":["ferro","That'll be the harbour wall. It's usually there."],
  "boat-bump-2":["ferro","Bit of water inside. It'll be warmer than the outside."],
  "boat-bump-3":["ferro","Still mostly on top. That's the whole trick."],
  "boat-bump-4":["invoice","I had this suit pressed this morning."],
  // Going the wrong way, one of:
  "boat-wrong-1":["ferro","That's the open sea. It's not on the list."],
  "boat-wrong-2":["ferro","Carry on that way and you'll need a passport."],
  "boat-wrong-3":["ferro","I went out there once. Took a fortnight. Came back by truck."],
  "boat-wrong-4":["guest1","Oh, are we leaving the country?"],

  // PLAY "lights". mark: in the launch by (205,410). todo: "Set the harbour lights to hold". Countdown: the ferry reaching the mouth.
  // The channel is gone, and she is moving anyway. Five green lamps in the water, (205,410), (230,430), (260,440), (262,330), (240,345). Come
  // alongside, press act, and each one turns red with a clunk. Her horn gets nearer every time.
  // lost: ["She sailed","Ferro waved. It seemed rude not to."]
  // lost: ["Green means go","It meant it."]
  // lost: ["Again","She is large and slow. You are neither. Use that."]
  "boat-lights-1":["max","She's moving."],
  "boat-lights-2":["ferro","Ah. He's going out on the lights. Bold. I did that."],
  "boat-lights-3":["ferro","Five of them. Set them all to hold and no captain moves. It's manners."],
  // The ferry's loudhailer (extra captain "Captain"), as lights go red. One of:
  "boat-captain-1":["captain","That was green. That was definitely green."],
  "boat-captain-2":["captain","Who is touching my lights?"],
  "boat-captain-3":["captain","I've got a kettle on here! I can't just stop!"],
  "boat-captain-4":["captain","Small boat! You are very small! I am very not!"],
  // On the fifth:
  "boat-lights-4":["guest1","Five stars. When's the next one?"],

  // FILM hold, silent 4. Water level. The fifth lamp, red, with the launch tied to it. The bow comes in from the top of the picture and does not
  // stop, and does not stop, and stops. A drip. Then a seaplane goes over from the yacht, low enough to part Max's hair.
  "boat-hold-1":["captain","We're on hold."],
  "boat-hold-2":["ferro","Till Saturday. Buoys need a man and a kettle."],
  "boat-hold-3":["max","That's Vale's plane."],
  "boat-hold-4":["ferro","Full of film. He keeps every take."],
  "boat-hold-5":["max","I can't fly."],
  "boat-hold-6":["ferro","You can. Landing wants practice."],
  // Back on the dock, dripping:
  "boat-bill-1":["invoice","One suit, pressed. Sixty dollars. Three hundred and ten."],
};
