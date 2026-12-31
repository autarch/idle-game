// Rival studios. Each has a style, which decides how they talk in the log.

export const RIVAL_FIRSTS = [
  "Mega",
  "Tap",
  "Golden",
  "Happy",
  "Super",
  "Clever",
  "Turbo",
  "Lucky",
  "Royal",
  "Jolly",
  "Brave",
  "Modest",
  "Shiny",
  "Grand",
  "Bold",
  "Rapid",
  "Hyper",
  "Fancy",
  "Mighty",
  "Noble",
  "Nimble",
  "Zesty",
  "Prime",
  "Atomic",
  "Cosmic",
  "Dapper",
];
export const RIVAL_LASTS = [
  "Goose Games",
  "Button Works",
  "Finger Labs",
  "Panda Studios",
  "Shed Interactive",
  "Pickle Soft",
  "Moose Digital",
  "Thumb Factory",
  "Biscuit Media",
  "Wizard Holdings",
  "Badger Arcade",
  "Sock Collective",
  "Teapot Group",
  "Otter and Sons",
  "Pudding Partners",
  "Noodle Industries",
  "Walrus Systems",
  "Elbow Online",
  "Custard Press",
  "Crumpet Company",
  "Kettle Ventures",
  "Hamster Mobile",
  "Parsnip Play",
  "Gravy Forge",
  "Pigeon Unlimited",
  "Doorbell Toys",
];

export interface RivalStyle {
  id: string;
  // One line for the UI, under the name.
  about: string;
  // How many players they start with, next to the player's own.
  size: number;
  growthPerSecond: number;
  // {rival} is the studio, {boss} is who runs it, and {game} is the game it is about.
  lines: {
    arrive: string;
    hit: readonly string[];
    cloned: readonly string[];
    bought: string;
    folded: string;
    chat: readonly string[];
  };
}

export const RIVAL_STYLES: readonly RivalStyle[] = [
  {
    id: "loud",
    about: "Three people and an air horn.",
    size: 0.5,
    growthPerSecond: 1 / 640,
    lines: {
      arrive: "{rival} is coming for you. {boss} says so, in capital letters, on a boat.",
      hit: [
        "{rival} has a hit with {game}. They rented a plane to say it.",
        "{game} by {rival} is number one. They bought a boat for the boat.",
        "{rival} has a hit with {game}. The air horn is hoarse.",
        "{game} by {rival} is a hit. There is a parade. It is three people.",
        "{rival} has a hit: {game}. They put it on a blimp.",
        "{game} is a hit for {rival}. They yelled it for nine hours.",
        "{rival} hits big with {game}. The boat has a second horn now.",
        "{rival} has a hit with {game}. The press release is one long shout.",
        "{rival} has a hit with {game}. They sent you a lemon.",
        "{game} is a hit. {boss} of {rival} got a megaphone.",
      ],
      cloned: [
        "{boss} of {rival} calls you a thief, live, for six hours. It rates well.",
        "{boss} challenges you to a fight at a mall. You do not go. Neither does {boss}.",
        "{rival} posts a video called THIEVES. It is nine seconds of air horn.",
        "{boss} of {rival} sails past your office and points.",
        "{rival} copies your copy of their game, to make a point. The point is lost.",
        "{boss} of {rival} reviews your clone on stream. One star, and a horn.",
        "{rival} hangs a banner off the boat. It has your name on it, spelled wrong.",
        "{boss} of {rival} declares war. Then asks what your hours are.",
      ],
      bought: "You buy {rival}. {boss} cries, takes the money, and cries again, more happily.",
      folded: "{rival} is out of money. The air horn is on sale. It has one owner and no regrets.",
      chat: [
        "{boss} of {rival} says their next game will 'end games'. In a good way.",
        "{rival} gives every player a hat. The hat costs $4.",
        "{boss} of {rival} posts a picture of a chart. The chart has no numbers on it.",
        "{rival} announces an announcement. Details at the announcement.",
        "{boss} of {rival} is live again. Today: opening boxes of their own shirts.",
        "{rival} launches a trailer for a trailer.",
        "{boss} of {rival} says sleep is for studios with four people.",
        "{boss} of {rival} buys a second air horn, 'for the quiet parts'.",
        "{rival} holds a launch party on the boat. The boat does not launch.",
        "{boss} of {rival} posts 'BIG NEWS SOON'. That was the news.",
        "{rival} says it has ten million players. It counts each thumb.",
        "{boss} of {rival} gives a talk. There are no slides. There is a drum.",
        "{rival} renames its only meeting room The War Room. It has a beanbag.",
        "{boss} of {rival} says the haters are fuel. The boat runs on diesel.",
      ],
    },
  },
  {
    id: "polite",
    about: "They care about craft. It is on the mugs.",
    size: 1.2,
    growthPerSecond: 1 / 760,
    lines: {
      arrive: "{rival} sends a card. 'We admire your work.' {boss} has fixed your grammar.",
      hit: [
        "{game} by {rival} is a hit. It is quiet. It has 90 kinds of moss.",
        "Everyone plays {game} by {rival}. They thank each one by name.",
        "{rival} has a hit with {game}. It took six years. You can tell.",
        "{game} by {rival} is a hit. Players say it feels hand made. It was.",
        "{rival} has a hit with {game}. The credits thank a tree.",
        "{game} by {rival} is a hit. Reviewers wrote 'gentle' and wept.",
        "{rival} has a hit with {game}. They are sorry about the queue.",
        "People love {game} by {rival}. It has one very good chair.",
        "{game} by {rival} is a hit. A new mug has been made.",
        "{rival} has a hit with {game}. The rain in it was recorded outside.",
      ],
      cloned: [
        "{boss} of {rival} writes that they are not angry. The letter is nine pages.",
        "{rival} says the copy is 'interesting'. You have never felt worse about a word.",
        "{boss} of {rival} sends you a book about honesty. It is signed.",
        "{rival} thanks you for 'the homage'. The quotes do a lot of work.",
        "{boss} of {rival} says they forgive you. You had not asked. It stings.",
        "{rival} mails you the first sketches, 'so the next copy is closer'.",
        "{rival} wishes your clone well. It lists nine small ways to fix it.",
        "A mug arrives from {rival}. It says 'We noticed'.",
      ],
      bought: "You buy {rival}. {boss} asks about the mugs. You have no plan for the mugs.",
      folded: "{rival} closes its doors, gently. {boss} waters the plants one last time.",
      chat: [
        "{rival} delays its next game by a year, to fix the sound of a door.",
        "{boss} of {rival} gives a talk about silence. It goes on for a while.",
        "{rival} took a tree out of a game because it 'was not honest'.",
        "{rival} puts out a patch. The notes are a poem. The poem is a bit long.",
        "{boss} of {rival} spends a month on a font. It is the same font, kinder.",
        "{rival} adds a 91st kind of moss. Fans say they can tell.",
        "{rival} gives its staff Fridays off to look at wood.",
        "{boss} of {rival} praises your last game. It sounds sincere. You check twice.",
        "{rival} recalls a game to sand the edges.",
        "{rival} prints its manual on paper that smells of rain.",
        "{boss} of {rival} wins an award and thanks the door.",
        "{rival} has a new mug. It is the old mug, made more slowly.",
        "{rival} posts no news this month, 'out of respect'.",
        "{boss} of {rival} answers every email by hand. They are up to March.",
      ],
    },
  },
  {
    id: "giant",
    about: "A company that also makes tires.",
    size: 2.5,
    growthPerSecond: 1 / 900,
    lines: {
      arrive: "{rival} enters the market. {boss} read a report about fun and is in favor.",
      hit: [
        "{rival} has a hit, {game}. It tested well with adults and tires.",
        "{game} by {rival} is everywhere. It was a strong quarter for joy.",
        "{rival} has a hit with {game}. A memo confirms it is fun.",
        "{game} by {rival} is a hit. Each copy comes with a tire leaflet.",
        "{rival} has a hit with {game}. The board asks what a hit is.",
        "{game} by {rival} is a hit. It was approved by nine committees.",
        "{rival} has a hit with {game}. The shareholders were told gently.",
        "{game} by {rival} does well. It is sold next to the wiper blades.",
        "{rival} has a hit with {game}. It grips well in the wet.",
        "{game} by {rival} is a hit in 40 countries and one car park.",
      ],
      cloned: [
        "{rival} sends 40 lawyers. You send them all a free trial. 31 of them are still playing.",
        "{boss} of {rival} is 'aware of the matter'. So is everyone in that building.",
        "{rival} opens a ticket about you. It is number 4,112,907.",
        "{boss} of {rival} sends a letter. It was written by a department.",
        "{rival} adds you to a slide called Risks. You are just below rain.",
        "{rival} forms a task force. The task force forms a second task force.",
        "{boss} of {rival} hears about the clone in a lift. They get out a floor early.",
        "{rival} sends you a bill for the idea. It is itemized. One line is 'fun'.",
      ],
      bought: "You buy {rival}. You own tires now. {boss} shakes your hand for a full minute.",
      folded: "{rival} leaves games for tires. {boss} says tires never leave a bad review.",
      chat: [
        "{rival} renames its games division. It is now called Moments.",
        "{boss} of {rival} plays their first game. It is 'round, like our tires'.",
        "{rival} holds a meeting about buttons. It adopts the button.",
        "{rival} appoints a Head of Whimsy. They wear a lanyard.",
        "{boss} of {rival} says games are 'a tire for the mind'.",
        "{rival} publishes its five year plan for fun. Year three is 'delight'.",
        "{rival} runs a survey: do you enjoy enjoyment. Most say yes.",
        "{boss} of {rival} visits the games floor. Asks which one is the game.",
        "{rival} merges two teams. Neither team knew there were two.",
        "{rival} moves the games division to floor 9. Floor 9 is tires. They share.",
        "{boss} of {rival} calls players 'end users of fun'.",
        "{rival} holds an all hands meeting. It takes two stadiums.",
        "{rival} ships a patch. It was signed off in March of last year.",
        "{rival} gives every game a part number.",
      ],
    },
  },
];

// Rivals never fall below this, so that a small player still meets someone.
export const RIVAL_MIN_PLAYERS = 4000;
// Players lose this share of demand for a theme to a rival who is in it and much bigger.
export const RIVAL_HARM = 0.45;
// While a rival has a hit, they pull this much more.
export const HIT_PULL = 1.6;
export const HITS_PER_SECOND = 1 / 330;
export const HIT_SECONDS = 150;
export const RIVAL_CHATS_PER_SECOND = 1 / 260;

// A studio this many times as big as a rival has outgrown them, and they close.
export const OUTGROWN_AT = 40;
// The share of a closed rival's players who come over.
export const FOLDED_PLAYERS_KEPT = 0.5;

// Buying a rival costs what they would sell in this many seconds, before the store takes a cut.
export const RIVAL_PRICE_SECONDS = 120;
// The share of a bought rival's players who come over. They stay, since the games they play come
// with them and the people who made those games keep them going. See rivalBuy(). It is well
// under 1 because they stay: with most of them, a slow player whose rivals are far bigger than
// they are is through phase 2 much too early.
export const BOUGHT_PLAYERS_KEPT = 0.4;

// A clone costs this many seconds of the studio's own income, and brings as much pull as this share
// of the whole portfolio.
export const CLONE_INCOME_SECONDS = 40;
export const CLONE_STOCK_SHARE = 0.25;
export const CLONE_GRUDGE = 14;
export const HIT_LOST_TO_CLONE = 0.2;
