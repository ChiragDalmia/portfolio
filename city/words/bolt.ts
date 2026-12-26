import type { Line } from "../story.ts";

// 4. ONE BOLT. Wednesday night, thin fog, floodlights. Song "hush".
//   call: "Meet Invoice at the freight yard"
//   Hook: his whole plan is one bolt. Surprise: the newest form blames Max, and Vale himself walks into the yard.
//   Laugh: a yard full of mechanics afraid to move. Trailer moment: Invoice alone in the floodlight, holding the bolt above his head.
//   Honest route: wake the gate man and sign the visitors' book. Then the rule turns round: stay in the light, do not run, and let Lars show
//   him about. On the way out it is Vale who holds the book. Either way nobody is touched, and nothing is taken but one sheet of paper with
//   Max's own name on it. Being seen is only a retake.
// Extras: mechanic1 "Bruno", mechanic2 "Tito", mechanic3 "Lars", round (-143,475). gateman "Walt", asleep on his feet by the way in.
export const words:Record<string,Line>={
  // FILM walk, silent 4. Mango Street, (-98,487), behind the stacks. Invoice straightens his tie. Then the camera stays with Max, and we watch
  // over his shoulder as the small black figure walks out into all that light and puts his arm up. Tools stop. Nobody says anything.
  "bolt-walk-1":["invoice","Mechanics can argue for nine minutes. I have timed them."],
  "bolt-walk-2":["max","And if they don't?"],
  "bolt-walk-3":["invoice","I found this on the ground. I need whichever one of your vehicles it fell off to come forward."],
  "bolt-walk-4":["mechanic1","Nobody start anything."],

  // PLAY, at the way in. Prompt: "Sign the visitors' book". Walt has held that clipboard for years and never needed it.
  "bolt-sign-1":["gateman","A visitor? Here? Put your name down."],
  "bolt-sign-2":["gateman","Huh. You're already on a list. Not this one."],
  "bolt-sign-3":["gateman","Lars! Walk him round. Stay where he can see you."],
  "bolt-sign-4":["invoice","You signed in? With your own name? I feel unwell."],
  // Somebody runs past him, one of. He does not wake up.
  "bolt-walt-1":["gateman","We're closed. We're a car wash."],
  "bolt-walt-2":["gateman","Five more minutes, Mr. Vale."],
  // The visitor runs, or gets lost, one of:
  "bolt-badge-1":["mechanic3","No running! It's a yard!"],
  "bolt-badge-2":["mechanic3","Where's the visitor? I had him a second ago."],
  // Lars shows him round:
  "bolt-tour-1":["mechanic3","That's the pickup. That's where the forklift was. That's Tito."],
  "bolt-tour-2":["mechanic3","Don't mind the yellow one. It ticks."],
  "bolt-tour-3":["mechanic3","That's the office. I'm not allowed in. I ask questions."],

  // PLAY "sneak". mark: (-98,487). todo: "Slip past while they argue"
  // Route: (-106,486), (-106,479), a five metre dash in the open to (-106,472), then (-106,468). Every so often one of them turns round to point.
  // The argument plays by itself from argue-1 and starts again if it runs out. He hears it get further away.
  // lost: ["Cut!","You were not in this scene."]
  // lost: ["Seen","They thought you were the bolt's lawyer."]
  // lost: ["Once more","Wait for the pointing. Then don't be where it points."]
  "bolt-argue-1":["mechanic2","That's off the pickup."],
  "bolt-argue-2":["mechanic3","The pickup's never had a bolt in its life."],
  "bolt-argue-3":["mechanic1","It's off the crane."],
  // They all look up. So does Invoice.
  "bolt-argue-4":["mechanic2","Who's standing under the crane?"],
  "bolt-argue-5":["mechanic3","You are."],
  "bolt-argue-6":["invoice","I can describe it again. It is round, and then it stops."],
  "bolt-argue-7":["mechanic1","Could be the forklift."],
  "bolt-argue-8":["mechanic2","We sold the forklift."],
  "bolt-argue-9":["mechanic1","Who sold the forklift?"],
  "bolt-argue-10":["mechanic3","I thought you sold the forklift."],
  "bolt-argue-11":["invoice","Please take your time. Something here is about to fall over."],
  "bolt-argue-12":["mechanic2","Who are you, anyway?"],
  "bolt-argue-13":["invoice","I am with the bolt."],
  // When Max is on the north side, behind the van:
  "bolt-argue-14":["mechanic3","Try the van."],
  "bolt-argue-15":["mechanic2","The van has all its bolts. I counted."],
  "bolt-argue-16":["mechanic1","How many is all?"],
  // Once all of that has been said, one of these now and then:
  "bolt-hum-1":["mechanic2","It's a good bolt, though."],
  "bolt-hum-2":["mechanic3","Could be a nut."],
  "bolt-hum-3":["mechanic1","Nobody say nut."],
  "bolt-hum-4":["invoice","Shall I turn it over? There is a second side."],
  "bolt-hum-5":["mechanic1","My back hurts."],
  "bolt-hum-6":["mechanic2","What if it's from us? What if we're loose?"],
  "bolt-hum-7":["mechanic3","I'm on nights for the quiet."],
  // When Max is on his way back to the office. Lars is sent, and gets as far as the door.
  "bolt-argue-17":["mechanic1","It'll be on the form. Lars, get the form."],
  "bolt-argue-18":["mechanic3","Which form?"],
  "bolt-argue-19":["mechanic2","The one that says bolt."],
  // Max is nearly noticed: a head comes round. One of:
  "bolt-heard-1":["mechanic1","Was that you, or was that a person?"],
  "bolt-heard-2":["mechanic3","Something moved. Something with legs."],
  "bolt-heard-3":["mechanic2","If that's the crane, I'm going home."],
  "bolt-heard-4":["mechanic1","Hello? We're not open. We're not even here."],
  // And Invoice pulls it back. One of:
  "bolt-pull-1":["invoice","Gentlemen. The bolt."],
  "bolt-pull-2":["invoice","I believe it is getting warmer."],
  "bolt-pull-3":["invoice","I need all six eyes, please. One of you is loose."],
  "bolt-pull-4":["invoice","It has rolled. That is new."],
  // Max stays put too long, one of, quietly in his ear:
  "bolt-wait-1":["invoice","I have four minutes of bolt left."],
  "bolt-wait-2":["invoice","One of them has offered me tea. Please hurry."],
  "bolt-wait-3":["invoice","They are beginning to agree. That is very bad."],
  "bolt-wait-4":["invoice","I am now holding it with the other hand."],

  // PLAY "tick". mark: behind the containers, (-106,468). todo: "Find what is ticking"
  // Under the voices, a small patient click. It gets louder near a tarp. An engine crane is chained up beside the supermarket cart.
  "bolt-tick-1":["mechanic3","The battery's out of that taxi. I'm holding it. It's still ticking."],
  "bolt-tick-2":["max","You again."],
  // He lifts the corner of the tarp, no film, one slow push of the camera: yellow paint, a red glow, the numbers going over.
  "bolt-tick-3":["max","The meter's still running."],
  "bolt-tick-4":["invoice","Then somebody still owes."],

  // FILM forms, silent 5. The office table, (-106,466), one desk lamp. A stack of wreck forms, and Max turning them over faster and faster.
  // Close on the signature: large, generous, with a small star at the end. Then the newest sheet. We see the typed name before he says it.
  "bolt-forms-1":["max","Destroyed in filming. Destroyed in filming."],
  "bolt-forms-2":["invoice","Who signed them?"],
  "bolt-forms-3":["max","There's a star on it. Like a photograph."],
  "bolt-forms-4":["max","This one says who was driving."],
  "bolt-forms-5":["max","It's dated Monday. I was hired on Tuesday."],

  // PLAY "out". mark: the table, (-106,466). todo: "Get out through the fence"
  // The arguing stops all at once. Vale has come in by the main gate, with a torch and no coat. He asks them what they have lost, and now six
  // torches are looking at the ground. Way out: (-104,460), (-100,446), or west to (-184,454).
  // lost: ["There you are","He pulled out a chair for you. He had a pen."]
  // lost: ["Seen","He said good evening. That was the worst part."]
  // lost: ["Cut!","The light goes round. You go when it does not."]
  "bolt-vale-1":["vale","Good evening. What have we lost?"],
  "bolt-vale-2":["mechanic1","A bolt, sir."],
  "bolt-vale-3":["vale","Then let's all look for it. Quietly."],
  "bolt-vale-4":["invoice","I now think it was mine. Good night."],
  // Vale walks off along the front with his back to the door. This is the moment to go, and the reason not to wait for another.
  "bolt-vale-5":["mechanic1","I'll look in the office, sir. From the back."],
  // Searching, one of:
  "bolt-search-1":["vale","Somebody is here. That's quite all right."],
  "bolt-search-2":["vale","You must be cold. There's a chair in the office."],
  "bolt-search-3":["vale","I'd only like to talk. I never do anything else."],
  "bolt-search-4":["vale","Please don't lift the tarps. People get attached."],
  // For a visitor it is simpler. Vale walks to the gate, and now he has the book. Prompt: "Sign out", and then FILM book.
  "bolt-out-1":["vale","You signed in. Nobody ever signs in."],
  "bolt-out-2":["vale","Sign out, please. I like a thing finished."],
  "bolt-out-3":["max","I've signed enough tonight."],
  "bolt-out-4":["vale","Then keep your copy. I have your name in two places now."],
  // On the street, once he is clear:
  "bolt-bill-1":["invoice","One bolt, five. One performance, eighty five. Two hundred and ten."],

  // FILM car, silent 4. The coupe, parked with its lights off at (-100,446). Khan in the passenger seat, sitting forward like a boy. Max gets
  // in and does not start it. The taxi first: Khan's whole face opens. Then the form on his knee, and it shuts. After car-6 Max gets out
  // and walks away down the middle of the road. The camera stays in the car. Rain begins. Khan says the last line to an empty seat.
  "bolt-car-1":["khan","Did you see her?"],
  "bolt-car-2":["max","She's fine. Is that your signature?"],
  "bolt-car-3":["khan","How many are there?"],
  "bolt-car-4":["max","All of them."],
  "bolt-car-5":["khan","Drive, please."],
  "bolt-car-6":["max","You drive."],
  "bolt-car-7":["khan","I never learned."],
};
