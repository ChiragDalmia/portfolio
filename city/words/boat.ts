import type { Line } from "../story.ts";

// 6. SLOW BOAT. Thursday, half past four, low gold light. Song "hush" from Vale's first line, then drums from the first buoy.
//   call: "Find Cap Ferro at the marina"
//   Hook: Ferro would like the guests shown around, clumsily. Surprise: the third guest wakes up, takes his hat off, and is Vale.
//   Laugh: Invoice, sitting beside him, asking to be paid for seven deaths. Trailer moment: the bow of a whole ferry sliding to a stop
//   over one small boat with one small light.
//   Honest route: the buoys pop back up and harbour lights are made to be switched. Nobody is rammed. The ferry just waits its turn.
// Extras: guest1 "Guest" (tourist). Vale sits at the back in a holiday shirt over his suit, with his hat down.
export const words:Record<string,Line>={
  // FILM dock, silent 2.5. (118,382). Ferro and Max side by side on the quay, looking at a very large, very tired ferry. A yellow taxi goes
  // up her ramp.
  "boat-dock-1":["ferro","That's her. The Honest Margaret. Sails at six."],
  "boat-dock-2":["max","What happened to the other Margaret?"],
  "boat-dock-3":["ferro","Settled. On the bottom, mostly."],
  "boat-dock-4":["ferro","No buoys, no channel. No channel, no sailing."],
  // Said as he takes the wheel, with three guests in the back.
  "boat-dock-5":["ferro","So take these guests out for a look round. Clumsily."],

  // PLAY "tour". mark: (112,402) in the launch. Two buoys on the way north. The supermarket cart goes past the other way, upright, on the tide.
  "boat-tour-1":["max","On your left, the sea."],
  "boat-tour-2":["guest1","And on the right?"],
  "boat-tour-3":["max","More of it."],
  "boat-cart-1":["guest1","Is that a shopping cart?"],
  "boat-tour-4":["max","It floats."],
  "boat-tour-5":["ferro","Everything does, for a bit."],
  // The first buoy:
  "boat-tour-6":["guest1","What was that?"],
  "boat-tour-7":["max","A buoy. Historically."],
  // Anybody who unhooks one instead:
  "boat-tour-8":["ferro","Unhooked. That's cheating. That's lovely."],

  // FILM reveal, at the second buoy. Nobody has been looking at the man asleep in the back. He sits up, a hand comes up, and the hat comes off.
  "boat-guest-1":["vale","You steer beautifully, {name}. What a shame about the paperwork."],
  "boat-guest-2":["invoice","Mr. Vale. Seven deaths, still outstanding."],
  "boat-guest-3":["vale","It's in the post, Invoice."],
  "boat-guest-9":["vale","The lighthouse first, please. I paid for the whole tour."],
  // PLAY "guest". Past Lantern Light, then to the stern of the yacht. The boat still has to be driven, all the way through this.
  "boat-guest-4":["max","What do you want?"],
  "boat-guest-5":["vale","For you to have a nice career. I've brought a pen."],
  "boat-guest-6":["max","I read things first."],
  "boat-guest-7":["vale","That must make life very slow."],
  // If a buoy goes with him on board, and if anything else does:
  "boat-vale-1":["vale","Was that one of ours?"],
  "boat-vale-2":["vale","Take your time, please. I have your name on file."],
  // FILM yacht. The whole of it from the air, and a small boat behind it. Then the stern, and him, in the suit, still talking.
  "boat-guest-8":["vale","This is me. Oh, and we sail at five now. I do like to be early."],

  // PLAY "buoys". mark: beside the yacht, Vale gone. The last six, up the coast and under the pier. Countdown on screen. The guests are still
  // aboard, and have begun to enjoy themselves.
  "boat-buoys-1":["guest1","Is this still the tour?"],
  "boat-buoys-2":["max","This is the clumsy part."],
  "boat-buoys-3":["guest1","Do that one! Do that one!"],
  // Under the pier:
  "boat-pier-1":["guest1","Duck!"],
  "boat-pier-2":["invoice","I don't duck for free."],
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

  // A guest, about the driving. Fast, off the water, and past something with paint to spare:
  "boat-fast-1":["guest1","My hat's gone! Keep going!"],
  "boat-fast-2":["guest1","Is it meant to make that noise?"],
  "boat-fast-3":["invoice","I'm a stuntman. This is not a stunt. This is a commute."],
  "boat-air-1":["guest1","We left the water!"],
  "boat-air-2":["guest1","Again! Not you, spine."],
  "boat-air-3":["invoice","That was a jump. I'm off duty."],
  "boat-near-1":["guest1","I could read the rust on that!"],
  "boat-near-2":["invoice","Closer next time. They pay by the inch."],
  // Max in the water, and the boat not:
  "boat-swim-1":["guest1","Do we tip him now, or when he's back?"],
  "boat-swim-2":["ferro","The boat goes under you. That's the arrangement."],

  // PLAY "lights". mark: in the launch, north of the channel. Countdown: the ferry reaching the mouth. The channel is gone, and she is moving
  // anyway. Five lamps in the water. Pass close enough and the guest slaps each one round to hold with a clunk. She stops for every one of them,
  // a little nearer each time.
  "boat-lights-1":["max","She's moving."],
  "boat-lights-2":["ferro","Ah. He's going out on the lights. Bold. I did that."],
  "boat-lights-3":["ferro","Five of them. Set them all to hold and no captain moves. It's manners."],
  "boat-lights-5":["guest1","I'll do the switches! Just get me close!"],
  "boat-slap-1":["guest1","Got it!"],
  "boat-slap-2":["guest1","That one's stiff!"],
  "boat-slap-3":["guest1","Hold, please!"],
  // Across her bow:
  "boat-bow-1":["invoice","Now that is a stunt."],
  // The ferry's loudhailer (extra captain "Captain"), as lights go red. One of:
  "boat-captain-1":["captain","That was green. That was definitely green."],
  "boat-captain-2":["captain","Who is touching my lights?"],
  "boat-captain-3":["captain","I've got a kettle on here! I can't just stop!"],
  "boat-captain-4":["captain","Small boat! You are very small! I am very not!"],
  // On the fifth:
  "boat-lights-4":["guest1","Five stars. When's the next one?"],

  // FILM hold, silent 5. On the water behind the launch, which has turned to face her. The bow comes on until there is no sky left, and does
  // not stop, and does not stop, and stops. Her wash lifts them first. The anchor goes. Then a seaplane goes over from the yacht, low enough to part Max's hair.
  "boat-hold-1":["captain","We're on hold."],
  "boat-hold-2":["ferro","Till Saturday. Buoys need a man and a kettle."],
  // Back on the dock, dripping:
  "boat-bill-1":["invoice","One suit, pressed. Sixty dollars. Three hundred and ten."],
  "boat-hold-3":["max","That's Vale's plane."],
  "boat-hold-4":["ferro","Full of film. He keeps every take."],
  "boat-hold-5":["max","I can't fly."],
  "boat-hold-6":["ferro","You can. Landing wants practice."],
};
