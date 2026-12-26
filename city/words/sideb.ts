import type { Line } from "../story.ts";

// 5. SIDE B. Thursday. It rained all night and has just stopped. The sun is low, which nobody is in the mood for.
//   It runs straight on from One Bolt: "Meet Khan by the boxing ring"
//   Hook: Khan has no excuse, and Mrs. Gupta has heard every word. Surprise: Vale hides his shipping list inside Khan's own album.
//   Laugh: the photograph on the pads. Trailer moment: Max's glove hits Khan's paper face in slow motion, and the needle drops.
//   Honest route: pad work only. She never hits back and nobody is hurt. In the shop he sells records and reads what he is handed.
export const words:Record<string,Line>={
  // FILM morning, then PLAY "way". The coupe is where he left it and Khan is not. Three messages on the telephone, spread along the road.
  "sideb-way-1":["khan","This is a message. I have left you the car. The keys are on the front tire."],
  "sideb-way-2":["khan","I walked. It is a long city on foot. Nobody asked me to sign anything."],
  "sideb-way-3":["khan","I am at the boxing ring, on the beach. I would like to say it out loud. Once."],
  "sideb-way-4":["max","I'm only returning the car."],
  "sideb-way-5":["khan","It is me again. I have bought two coffees. Yours is getting cold. So is mine."],
  "sideb-way-6":["khan","There is a lady here, wrapping her hands. She knows my name. I do not enjoy how."],

  // FILM sorry, silent 2. (72,-190). Khan on the ring steps with two coffees, one of them cold. Max stays standing. Behind them both, out
  // of focus, a small woman in a quilted robe stops wrapping her hands. After line 3 she walks into focus.
  "sideb-sorry-1":["khan","He held out a pen, and I was late for a fitting. That is my whole defence."],
  "sideb-sorry-2":["max","You didn't read them."],
  "sideb-sorry-3":["khan","I read the top line. It said thank you."],
  "sideb-sorry-4":["gupta","I have your photograph. It came instead of my car."],

  // PLAY "ask". mark: (72,-190). todo: "Talk to Mrs. Gupta". Then todo: "Climb into the ring"
  "sideb-ask-1":["gupta","You want to see my letter? One round first."],
  "sideb-ask-2":["max","I don't fight."],
  "sideb-ask-3":["gupta","No, dear. You hit a cushion and I tell you about it."],
  "sideb-ask-4":["gupta","Not you, Mr. Khan. You're already up here."],

  // PLAY "round". mark: in the ring, (84,-182). todo: "Last one round". uses: ["box"]
  // Thirty seconds. She holds the pads, he hits them, she is never where she was. Khan's signed photograph is taped to the left one.
  // The clock waits until both of them are in the picture. When she is a step too far off, the same key steps in and hits.
  // Leaving the ring, or fewer than eight hits, is a lost take.
  // lost: ["Sit down, dear","She has brought orange quarters. They are for herself."]
  // lost: ["Round one, again","The pads won on points."]
  // lost: ["Back in","You left by the ropes. She has seen husbands do it faster."]
  "sideb-bell-1":["gupta","I hold up a pad, dear. You hit it. Then we're friends."],
  // The first time the left one comes up:
  "sideb-round-1":["khan","Is that my face on the pad?"],
  "sideb-round-2":["gupta","It's a very good likeness. Left hand, dear."],
  // At eight hits, which is enough, then fourteen, then twenty:
  "sideb-car-1":["gupta","That's eight. You've earned the letter. Keep going, I'm enjoying it."],
  "sideb-car-2":["gupta","They came at breakfast, dear. He wiped his feet. I'll give him that."],
  "sideb-car-3":["gupta","Twenty. My late husband managed nineteen, God rest his elbow."],
  // A hit, one of:
  "sideb-hit-1":["gupta","There. Was that so terrible?"],
  "sideb-hit-2":["gupta","My grandson would have felt that. He's four."],
  "sideb-hit-3":["gupta","Better. Stop apologizing to it."],
  "sideb-hit-4":["gupta","Good. That was for the bus I take now."],
  // A miss, one of:
  "sideb-miss-1":["gupta","That was air, dear. We've plenty."],
  "sideb-miss-2":["gupta","I'm eighty one. I'm over here."],
  "sideb-miss-3":["gupta","You hit where I was. Everybody does."],
  "sideb-miss-4":["gupta","Is this your job? Don't make it your job."],
  // Standing about, one of:
  "sideb-rest-1":["gupta","Are you resting? I'm not resting."],
  "sideb-rest-2":["gupta","I've had tea breaks with more in them."],
  "sideb-rest-3":["gupta","I can hear you thinking. It isn't helping."],
  "sideb-rest-4":["gupta","You're very thin. We'll talk about that after."],

  // FILM letter, silent 1. Ringside. She peels the tape off the pad, unhurried, and gives the photograph back to Khan. Then she takes an
  // envelope out of her robe. Close on it: a record shop's price sticker, holding down the flap.
  "sideb-letter-1":["gupta","My son was born in that car. The hospital validated the parking."],
  "sideb-letter-2":["khan","Mrs. Gupta, I did not read it."],
  "sideb-letter-3":["gupta","No, dear. But you signed it so nicely."],
  "sideb-letter-4":["gupta","I kept the envelope. Men like that forget the envelope."],
  "sideb-letter-5":["max","Mango Records. Get in, Khan. Not that side."],

  // PLAY "ride". mark: (72,-190), the coupe, Khan is mate. todo: "Drive to Mango Records". goal: (-106,-119).
  // Seven lines on a short road, so do not open the shop until ride-8 has been heard. After ride-5, say nothing for as long as you dare.
  "sideb-ride-1":["khan","My father waited outside my first audition with the meter running."],
  "sideb-ride-2":["khan","I told him ten minutes."],
  "sideb-ride-3":["max","And?"],
  "sideb-ride-4":["khan","I came out famous. I went home in Vale's car."],
  "sideb-ride-5":["max","What did the meter say?"],
  "sideb-ride-6":["khan","I never asked him. I signed for his taxi between lunch and a haircut."],
  "sideb-ride-7":["max","It's still going."],
  "sideb-ride-8":["khan","He wired it to its own battery. He did not trust passengers."],

  // PLAY "shift". Inside Mango Records. mark: the door, (-106,-119). todo: "Look after the shop"
  // Skeet has arranged it, and says so on his way out of the door. The owner is at lunch and may not know. Three bins: slow, steady, loud. Six customers, one at a time,
  // each with a problem instead of a title. Nobody asks for
  // anything until line 7 has landed. Four sold and the bell goes for the courier. The honest way is to listen to what they ask.
  // lost: ["The queue has left","It went to the shop next door. That is a dentist."]
  // lost: ["Lunch is over","The owner is back, and he has met you now."]
  // lost: ["Again, softly","Listen to the person first. Then the record."]
  "sideb-shift-1":["skeet","You're on till five. I know the owner. I know of the owner."],
  "sideb-shift-2":["khan","There is a rack by the door. You may ignore it."],
  "sideb-shift-3":["max","'Khan Sings'?"],
  "sideb-shift-4":["khan","It was ahead of its time."],
  "sideb-shift-5":["max","It's marked down."],
  "sideb-shift-6":["khan","How far down?"],
  "sideb-shift-7":["max","It's holding the door open."],
  // Extras customer1 to customer6, all named "Customer". Each has a question, the bin it lives in, and a word for the right and the wrong record.
  // Slow:
  "sideb-want-1":["customer1","It's for a breakup. Hers, not mine. Well. Mine now."],
  "sideb-yes-1":["customer1","Oh. That's exactly what it feels like."],
  "sideb-no-1":["customer1","This is for a different emotion."],
  // Loud:
  "sideb-want-2":["customer2","My neighbours have bought a drum. I'd like to reply."],
  "sideb-yes-2":["customer2","Yes. They'll hate this."],
  "sideb-no-2":["customer2","That's an apology. I'm not sorry."],
  // Steady:
  "sideb-want-3":["customer3","I'm painting a fence. It's a very long fence."],
  "sideb-yes-3":["customer3","I could do both sides to this."],
  "sideb-no-3":["customer3","There's a chorus in it. A fence hasn't got a chorus."],
  // Loud:
  "sideb-want-4":["customer4","It's a funeral. He was a drummer."],
  "sideb-yes-4":["customer4","He'd have asked for it louder. Thank you."],
  "sideb-no-4":["customer4","He left a band over this one."],
  // Slow, and she whispers all of it:
  "sideb-want-5":["customer5","The baby's asleep. First time. Keep it that way."],
  "sideb-yes-5":["customer5","I may lie down here. Is that allowed?"],
  "sideb-no-5":["customer5","That's a trumpet. That's a trumpet!"],
  // Steady:
  "sideb-want-6":["customer6","For running. I don't run fast. I just don't stop."],
  "sideb-yes-6":["customer6","That's my speed exactly. How sad."],
  "sideb-no-6":["customer6","I'd have to hurry. No, thank you."],
  // Nobody served for a while, one of:
  "sideb-queue-1":["customer5","Is anybody... no, you finish. You just stand there."],
  "sideb-queue-2":["customer6","I had hair when I joined this queue."],
  "sideb-queue-3":["customer1","It was for a birthday. He's older now."],
  "sideb-queue-4":["customer2","I took the afternoon off to buy one record."],
  // The last customer is a masked man in a dinner jacket. He would like to be thought a stranger. He has "Khan Sings" under his arm.
  "sideb-bill-1":["invoice","One album, to avoid suspicion, twenty. Hearing it, twenty more."],
  "sideb-bill-2":["invoice","Two hundred and fifty to date. Side B is worse."],

  // FILM courier, silent 3. The bell. Pip, soaked with nerves, and Max behind the counter: they know each other, and both decide not to. A
  // full shop is dancing when the door opens. The song stops, everybody freezes and turns, and Pip has to ask in front of all of them. Then they all
  // turn and look at Khan.
  "sideb-courier-1":["pip","Hi. Sorry. Do you have 'Khan Sings'?"],
  "sideb-courier-2":["max","Nobody's ever asked me that."],
  "sideb-courier-3":["pip","It's for work. He's so nice about everything. I haven't slept."],
  "sideb-courier-4":["max","Which side?"],
  "sideb-courier-5":["pip","B. It's always side B."],

  // PLAY "list". mark: at the counter. todo: "Read the list while Pip talks"
  // Khan has carried the album over himself. A folded list falls out: six cars, a ferry, a time. While Khan signs the sleeve, Max reads it close
  // to his chest: one shot, the list in large type with Pip's face over the top of it. About twelve seconds of holding in all. When it goes quiet Pip
  // looks round, and has to be asked something. Being caught costs the line he was on. Then, in the film, he hands it over, because Pip came for it.
  "sideb-sign-1":["khan","Allow me to sign it. I will sign anything. It is how we got here."],
  "sideb-sign-2":["pip","Would you? Sorry. Could you put 'to Mum'? It's not for Mum."],
  "sideb-chat-1":["max","Is that your scooter outside?"],
  "sideb-chat-2":["pip","Is it on the line? It's on the line. I'll apologize to it on the way out."],
  "sideb-chat-3":["max","What's it like, working for Vale?"],
  "sideb-chat-4":["pip","There's fruit. You have to ask for the fruit. I've never asked."],
  "sideb-chat-5":["max","Do you like the album?"],
  "sideb-chat-6":["pip","I've carried nine copies up nine floors. I like the lift."],
  "sideb-peek-1":["pip","Was that a page? I thought I heard a page. Sorry."],
  "sideb-peek-2":["pip","Are you reading? Don't stop for me. Well. No. Do stop."],
  "sideb-list-1":["pip","You didn't read that, did you?"],
  "sideb-list-2":["max","I read everything."],
  "sideb-list-3":["pip","That's... actually, that's really good. Bye."],
  // Outside, with the sun going down. A cart full of "Khan Sings" stands at the curb with a sign on it: PLEASE.
  "sideb-end-1":["max","It doesn't say tonight. It says six o'clock."],
  "sideb-end-2":["khan","Then we need a boat. I know a captain. He has only sunk twice."],

  // BARKS on the ride. One of each four.
  "sideb-wait-1":["khan","You may shout at me and drive. I have seen you do harder things."],
  "sideb-wait-2":["khan","If this is my punishment, it is very well parked."],
  "sideb-wait-3":["khan","The shop shuts at five. I know because I once cut its ribbon."],
  "sideb-wait-4":["khan","I can be quiet. I have been told that I cannot."],
  "sideb-wrong-1":["khan","West, I think. I say it with no authority at all."],
  "sideb-wrong-2":["khan","I would follow you anywhere. This may be anywhere."],
  "sideb-wrong-3":["khan","Mango Records is the other way. So is the sun."],
  "sideb-wrong-4":["khan","I once signed for a street like this one."],
  "sideb-crash-1":["khan","I deserved that. The hydrant did not."],
  "sideb-crash-2":["khan","Was that for me or for the lamp?"],
  "sideb-crash-3":["khan","I still have the coffee. I have it everywhere."],
  "sideb-crash-4":["khan","My father had one crash. It was a swan. He never got over it."],
};
