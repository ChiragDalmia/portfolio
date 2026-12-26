import type { Line } from "../story.ts";

// 10. DRIVER WANTED. One golden evening, three weeks on, from the first picture to the last. Song "home". over, on the first picture: "Three weeks later"
//   No call: it follows by itself when he comes to the shut shop beside the motel, (-27,-466). call: "See the place Khan found"
//   Hook: the shop is next door to the room he did not get. Surprise: the tenth cart. Laugh: Invoice's bill, read aloud.
//   Trailer moment: the sign, and the man under it who now gets to say who is experienced.
//   Honest route: everything here is a gift. Nothing can be lost and nothing is on a clock.
export const words:Record<string,Line>={
  // PLAY "open". mark: (-27,-466). todo: "Open the shutter". It sticks, then flies up. Dust, sun, an empty floor and one chair.
  // The landlady is sweeping next door.
  "wanted-open-1":["landlady","Your room's free again, love."],
  "wanted-open-2":["max","I've got a door."],

  // PLAY "sign". todo: "Hang the sign". He steps back into the road to see if it is straight. It is not. He leaves it.
  "wanted-sign-1":["max","Driver wanted. Experience optional."],

  // PLAY "queue". When he turns round there is a queue, and there has been one for a while. todo: "Talk to the queue". One at a time, in this order.
  "wanted-queue-1":["skeet","I've got references. I wrote them this morning."],
  "wanted-queue-2":["moxie","I'm not applying! I just heard there'd be a queue!"],
  "wanted-queue-3":["pip","Hi. Sorry. I can do phones. I can say no now."],
  "wanted-queue-4":["duke","I'd be willing to be on the sign."],
  "wanted-queue-5":["nana","Your left jack's four degrees off. I start Monday."],
  "wanted-queue-6":["ferro","Smells of gasoline and damp. You'll be happy here."],
  "wanted-queue-7":["invoice","I have a great deal of experience. Will that be a problem?"],
  "wanted-queue-8":["max","It's optional."],
  // A teal camper goes by, loaded to the roof, horn going:
  "wanted-queue-9":["della","Mountains!"],

  // PLAY "taxi". Everybody hears it before they see it. The yellow taxi comes round the corner at a walking pace, takes two attempts at the curb
  // and stops with one wheel on it. The meter is dark. todo: "Go and meet the taxi"
  "wanted-taxi-1":["khan","I have parked."],
  "wanted-taxi-2":["max","That's the sidewalk."],
  "wanted-taxi-3":["khan","It is a wide sidewalk."],

  // FILM bill, silent 4. On the bonnet. Invoice unfolds one long sheet. Khan puts on his own glasses, new ones, and reads all of it, moving his
  // lips. Everybody waits. After line 2 he looks at Max, and both of them are back outside the school. He signs: his name, and no star.
  "wanted-bill-1":["khan","'Dramatic pauses, two.' I counted three."],
  "wanted-bill-2":["invoice","The third was yours."],
  "wanted-bill-3":["khan","I have read it all. Where do I sign?"],
  "wanted-bill-4":["invoice","At the bottom. $510. Paid in full."],

  // PLAY "clap". todo: "Open the clapperboard". While they were busy a supermarket cart has rolled down the street and stopped at the shutter.
  // The clapperboard is lying in it, covered in signatures. Nobody pushed it.
  "wanted-clap-1":["max","Ten."],
  "wanted-clap-2":["khan","We have all signed it. Everybody read it first."],
  "wanted-clap-3":["khan","Well, {name}? They have called action."],
  // He opens it. Clack. Cut to the sheet, which is the real contact form:
  //   title: "Want to make something with Chirag?"
  //   text: "Say what it is. He reads things first."
  //   sent: "That's a take. He will write back."
  // Closing it without writing is fine. The sign stays up, and the city is his.

  // FILM drive, straight after the form. Max at the wheel, and Khan gets in on the right side. Then the call sheet, over one long picture.
  "wanted-drive-1":["max","Meter?"],
  "wanted-drive-2":["khan","Leave it off."],
  "wanted-drive-3":["khan","Drive."],
  // After the last picture, with the wheel in his hands:
  "wanted-end-1":["khan","So. Where to, driver?"],

  // BARKS, if he wanders off before the end. One of:
  "wanted-wait-1":["skeet","Boss? Is it boss? What are we calling you?"],
  "wanted-wait-2":["moxie","It's your shop! You can come in!"],
  "wanted-wait-3":["khan","I shall wait. I have the family gift for it now."],
  "wanted-wait-4":["invoice","I am waiting at no charge. I dislike it."],
};
