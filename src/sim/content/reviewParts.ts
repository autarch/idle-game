// The parts that reviews are built from, and the people who write them. The whole lines are in
// reviews.ts. The generator is in ../reviews.ts.
//
// Blanks: {subject} is what the game is about, in small letters, as many of them or as a mass, like
// "slugs" or "soup". Only use it after "the", "more", "about", "of", "like", or "for", and never
// with "a", "is", or "are", so that it reads right for both. {theme} is the same for a theme of
// phase 2. {updates} is how many updates the game has had, and {shipped} how many games the studio
// has shipped.

// A review is at most this long. Parts are left off until it fits.
export const REVIEW_MAX_LENGTH = 130;
// How many parts are remembered, so that none of them comes back soon.
export const REVIEW_MEMORY = 200;
// How many reviews are remembered whole. A line that is a review by itself does not come back
// while it is in here, and neither does a review that was built from parts. Phases 1 and 2 have
// about 550 reviews between them, so a player reads each of those lines once.
export const REVIEW_TEXT_MEMORY = 600;
// The bots are the exception. They post the same thing again after this many reviews, which is
// what bots do, and there are more and more of them.
export const BOT_REPEATS_AFTER = 45;

// How often a review is one whole line, is written by one of the voices, or is built from parts.
// These three add up to 1.
export const WHOLE_SHARE = 0.3;
export const VOICE_SHARE = 0.25;
// How often a review that is built from parts starts with an opening, and how often its claim is
// followed by a detail from the reviewer's life or by a last word about the stars. It is never
// both, and the rest of the time the claim stands alone.
export const OPENING_CHANCE = 0.2;
export const LIFE_CHANCE = 0.45;
export const SIGN_OFF_CHANCE = 0.2;
// A review is a few short sentences. Parts that would make it longer are left off.
export const REVIEW_MAX_SENTENCES = 3;
// How often a built review is about a fact of the game, when there is one, and not just an opinion.
export const FACT_CHANCE = 0.85;

// Stars 1 and 2, 3, and 4 and 5.
export type Mood = "low" | "mid" | "high";
export type ByMood = Partial<Record<Mood, readonly string[]>>;

// Said first. Anything can follow.
export const OPENINGS: readonly string[] = [
  "Look.",
  "Okay.",
  "Honest review.",
  "Short version.",
  "Day 40.",
  "Week three.",
  "First review.",
  "Long time player.",
  "I do not write reviews.",
  "Not a gamer.",
  "My nephew told me to post this.",
  "Posting from the bus.",
  "Writing this at work.",
  "Quick one.",
  "For the record.",
  "Since you asked.",
  "Nobody asked.",
  "Second review. They deleted the first.",
  "I will be brief.",
  "Typing with one hand.",
  "Still playing as I write this.",
  "Listen.",
  "Right.",
  "Update from last week.",
  "Hi.",
  "To whom it may concern.",
  "Me again.",
  "I thought about this for a while.",
];

// An opinion with no fact in it, for when nothing about the game stands out.
export const PLAIN_CLAIMS: Readonly<Record<Mood, readonly string[]>> = {
  low: [
    "It did not hold my attention.",
    "I did not enjoy it.",
    "The number goes up too slowly.",
    "There is not much to it.",
    "I wanted more than a button.",
    "It is boring, and not in the restful way.",
    "I do not see the point of it.",
    "It started slow and stayed there.",
    "I got nothing out of it.",
    "It feels unfinished.",
    "Too much waiting, even for me.",
    "It is a chore with a score.",
  ],
  mid: [
    "It is all right.",
    "It does the job.",
    "It is fine.",
    "It passes the time.",
    "Nothing wrong with it. Nothing else with it either.",
    "It is there when I want it.",
    "I have played worse.",
    "It is a number and a button, as promised.",
    "It is okay in small amounts.",
    "Decent.",
    "It works.",
    "No complaints. No compliments.",
  ],
  high: [
    "I love it.",
    "It is very good.",
    "The number goes up and so does my mood.",
    "I can't stop.",
    "It is the best one of these.",
    "It is all I do now.",
    "It gets better the less I do.",
    "I think about it when it is closed.",
    "It is perfect for me.",
    "It never lets me down.",
    "I recommend it to everyone I meet.",
    "It is the calmest part of my day.",
  ],
};

// Something from the reviewer's own life. It goes after any claim.
export const LIFE_DETAILS: readonly string[] = [
  "I played it on the bus until the bus stopped running.",
  "My wife has asked about it twice.",
  "I am typing this in a dentist's waiting room.",
  "My dog watched the whole time.",
  "I was meant to be at a wedding.",
  "It was open during my whole performance review.",
  "My battery died before I was done.",
  "I missed my stop. Twice.",
  "I have told my family it is for work.",
  "The kettle boiled dry.",
  "I checked it at a red light. Do not do that.",
  "I played through a fire drill.",
  "My neighbor plays it too. We do not discuss it.",
  "I think my boss saw.",
  "I had it open at my own birthday.",
  "My phone is warm all the time now.",
  "I was on hold with the bank anyway.",
  "Played it in the bath. The phone is fine. I am fine.",
  "My cat sat on the screen and did about as well.",
  "I showed my mother, who said 'that is nice' and meant it.",
  "It is 4 a.m. where I am. It was not when I started.",
  "I am on a train that is not moving.",
  "My thumb has a new shape.",
  "I renamed a work spreadsheet after it.",
  "I keep it in a folder called Taxes.",
  "My kids think I am reading.",
  "I was supposed to be asleep an hour ago.",
  "The dishwasher finished and I felt nothing.",
  "I check it before I check the weather.",
  "I played it at the top of a mountain. The view was fine too.",
  "My therapist has started taking notes.",
  "I had to explain it to a customs officer.",
  "I brought it to jury duty.",
  "The dog needs a walk. The dog can wait.",
  "My soup went cold.",
  "Someone on the train asked what it was. I did not know what to say.",
  "I have a second phone for it now.",
  "I played it standing up in a kitchen at a party.",
  "My lunch break ended a while ago.",
  "I was only going to look.",
  "I am writing this from the car park.",
  "My flatmate thinks I have a job.",
  "I downloaded it for my nephew, who has not seen it.",
  "I opened it at a funeral. Quietly.",
  "I have stopped wearing a watch.",
  "The barber had to ask me twice.",
  "I left the oven on for this.",
  "My plants are dead, but that was coming.",
  "I told my date it was my calendar.",
  "We were out of milk anyway.",
  "I played it in a lift that was stuck. I was not in a hurry.",
  "My sister has it too. We send each other numbers.",
  "The pharmacist called my name three times.",
  "I have a callus now. I am told that is not normal.",
];

// The last word, by the number of stars. It has to say the right number.
export const SIGN_OFFS: Readonly<Record<number, readonly string[]>> = {
  1: [
    "One star.",
    "One star, and I want it back.",
    "One star. It is the lowest they had.",
    "One star, for the icon.",
    "One star. I looked for less.",
    "One star. Rounded up.",
    "One star, given in anger.",
    "One star, and that is for the uninstall button.",
  ],
  2: [
    "Two stars.",
    "Two stars. One is for trying.",
    "Two stars, both small.",
    "Two stars. I am being kind today.",
    "Two stars. It knows why.",
    "Two stars, since it did open.",
    "Two stars. One for each good minute.",
    "Two stars, held at arm's length.",
  ],
  3: [
    "Three stars.",
    "Three stars. That is the middle.",
    "Three stars. I counted them twice.",
    "Three stars, which is a shrug.",
    "Three stars. Do not read into it.",
    "Three stars, the same as my hotel.",
    "Three stars. I have no more thoughts.",
    "Three stars. Fair is fair.",
  ],
  4: [
    "Four stars.",
    "Four stars. The fifth is in the post.",
    "Four stars. Nothing is perfect, and this is something.",
    "Four stars. I keep one back on principle.",
    "Four stars, and I do not give four lightly.",
    "Four stars. The last one has to be earned.",
    "Four stars. I would say five, but my hand slipped.",
    "Four stars, all of them meant.",
  ],
  5: [
    "Five stars.",
    "Five stars. I asked for a sixth.",
    "Five stars. I have none left for anything else.",
    "Five stars, and I am a hard marker.",
    "Five stars. My first.",
    "Five stars. Do not tell the other games.",
    "Five stars. I would give it my car.",
    "Five stars, no notes.",
  ],
};

// Things that can be true of a game and its studio. The generator works out which of them are, and
// a review may be about any one that is. See reviewFacts() in ../reviews.ts for what each means.
export const FACT_CLAIMS = {
  greedy: {
    low: [
      "Everything costs coins. The coins cost money. The money was mine.",
      "The price went up while I was reading it.",
      "It has a shop. The game is somewhere behind it.",
      "I was charged for looking at the prices.",
      "There is a fee to see the fees.",
      "They sell a pass that lets you buy the other pass.",
    ],
    mid: [
      "It wants money the way a cat wants food. Often, and loudly.",
      "Fine game. It sits on top of a till.",
      "Half game, half checkout.",
      "Good, when it is not selling me something. It is often selling me something.",
      "Three stars. It would be four, but four costs extra.",
    ],
    high: [
      "It costs too much and I pay it. That is on me.",
      "Worth every cent, and there were many.",
      "I have spent more on this than on shoes. I regret the shoes.",
      "I paid for the big pack. I would do it again. I did do it again.",
      "It takes my money politely. I respect that.",
    ],
  },
  generous: {
    low: ["It is free and I still feel robbed.", "At least it did not cost anything."],
    mid: [
      "It is free. You can tell.",
      "Costs nothing. Fair price.",
      "It asks for nothing. It gives about that much.",
      "No prices anywhere. I keep expecting a bill.",
    ],
    high: [
      "It never asked me for money. I checked the corners.",
      "No shop. I looked for the shop. I wanted to say thanks.",
      "Free, and it means it.",
      "I tried to pay and there was nowhere to do it.",
    ],
  },
  buggy: {
    low: [
      "It crashed during the crash report.",
      "The number went negative and took my progress with it.",
      "My save file is a different game now.",
      "Half the buttons are decorative. I do not think they were meant to be.",
      "It froze on the loading tip. The tip was 'be patient'.",
      "The bug count is the real high score.",
    ],
    mid: [
      "It works most days.",
      "Some bugs. They keep each other company.",
      "Crashes a bit. Comes back a bit.",
      "It breaks now and then. So do I.",
      "Half the bugs are funny. That is a good ratio.",
    ],
    high: [
      "It is full of bugs and I have named them.",
      "The glitches are the best part. Do not fix the floating one.",
      "It crashes every hour, which is how I know to stretch.",
    ],
  },
  stale: {
    low: [
      "Nothing has changed in here since I arrived.",
      "The news tab still says 'coming soon'. It did not come.",
      "Same game as last month. I checked the corners.",
      "The last patch note is yellow with age.",
      "I think the developers moved out.",
    ],
    mid: [
      "It is the same every day. Some days that is the point.",
      "No updates in a while. It is like a museum you can tap.",
      "Nothing new in a long time. I keep coming back, like to an old bench.",
      "It could use an update. So could I.",
    ],
    high: [
      "It has not changed in ages. Neither have I. We get along.",
      "Never updated, never broken. Leave it be.",
    ],
  },
  old: {
    low: [
      "It is showing its age. So is the icon.",
      "I have played this for a long time, and I am not sure why.",
    ],
    mid: [
      "I have played this since it came out, which was not recently.",
      "It has been around for ages. It is like furniture now.",
    ],
    high: [
      "An old one. It was good then and it is good now.",
      "Still the best one, after all this time.",
    ],
  },
  fresh: {
    low: ["Out for a minute and already this.", "First review. Somebody had to."],
    mid: [
      "Just came out. Too soon to say. I said it anyway.",
      "New today. So far it is a number. I will report back.",
    ],
    high: [
      "Day one player. I was here before the number was big.",
      "I was player number nine. I will tell people that.",
    ],
  },
  updated: {
    low: [
      "The update moved everything one inch to the left.",
      "It was fine before the update. I was fine before the update.",
      "They patched out the only shortcut.",
      "Update {updates} fixed nothing I had.",
      "The patch notes were a list of things I liked.",
      "Every update, my favorite button moves.",
    ],
    mid: [
      "Update {updates} added a hat. I own the hat. I do not wear it.",
      "Update {updates} is out. It is nearly the game it said it was.",
      "The update changed something. I have been looking for it.",
      "Patched again. It is like a shed that is never finished.",
    ],
    high: [
      "The update was good. I read the patch notes aloud.",
      "They keep updating it. Somebody over there cares.",
      "Update {updates} is the best one. I have ranked them.",
      "They fixed the thing I wrote in about. I feel powerful.",
      "An update a week. I read the notes like the paper.",
    ],
  },
  crunch: {
    low: [
      "You can tell this was made at 3 a.m. by someone who wanted to go home.",
      "The credits thank a pizza place.",
      "It feels rushed. The loading tip says 'help'.",
      "It has the feel of a thing that was due on Friday.",
    ],
    mid: [
      "Made in a hurry, I think. It holds together.",
      "Some rough edges. I hope the people who made it have slept since.",
      "It was finished in a hurry and it is still catching its breath.",
    ],
    high: [
      "Whoever made this did not sleep. Thank you. Please sleep.",
      "It is polished like something made by people who were not allowed to leave.",
      "Every pixel is in place. I worry about who put them there.",
    ],
  },
  dailyBonus: {
    low: [
      "The daily bonus comes every two minutes and is hurt when I miss it.",
      "My streak ended and the game wrote to me about it.",
      "I logged in for the bonus. The bonus was a reminder to log in.",
      "A daily reward should not know when I am home.",
    ],
    mid: [
      "I only open it for the daily bonus now. I think that was the plan.",
      "The daily bonus is the only mail I open.",
      "I claim the bonus and close it. We both pretend that is playing.",
      "A bonus every day. The days are very short in there.",
    ],
    high: [
      "I have a 40 day streak. I have not seen my friends. Worth it.",
      "The daily bonus is the best part of my day, which says something about my day.",
      "I set an alarm for the bonus. Then another, in case.",
      "I have never missed a bonus. I have missed other things.",
    ],
  },
  ads: {
    low: [
      "The ads have a loading screen. The loading screen has an ad.",
      "I watched an ad to skip an ad.",
      "Every ad is for another game by the same people.",
      "There was an ad in the tutorial, for the tutorial.",
    ],
    mid: [
      "Ads every minute, but they are short and I am weak.",
      "I have learned the ads by heart. Some of them are good.",
      "The ads are for their other games. I have those too.",
      "An ad, a tap, an ad. There is a rhythm to it.",
    ],
    high: [
      "I like the ads. There, I said it.",
      "I tap the ads on purpose. I want them to do well.",
      "The ad breaks are when I breathe.",
      "Best ads of any game I own. I mean that.",
    ],
  },
  loot: {
    low: [
      "Opened a crate. It had a key for a different crate.",
      "The crate animation is longer than my lunch.",
      "I have nine half hats. None of them match.",
      "The drop rates are written very small, in grey, on grey.",
    ],
    mid: [
      "The crates are a scam, and I have opened forty.",
      "I open the crates for the sound.",
      "Mostly spoons. I have accepted the spoons.",
      "The crates are a tax on hope. I pay it.",
    ],
    high: [
      "I got the golden spoon. I need nothing else from this life.",
      "Every crate is a tiny birthday.",
      "I have every hat but one. That one keeps me going.",
      "The crates are fair. I have decided to believe that.",
    ],
  },
  notifications: {
    low: [
      "It sends notifications. At night. About nothing.",
      "My phone buzzed at a funeral to say the game missed me.",
      "It notified me that I had no notifications.",
    ],
    mid: [
      "Too many notifications. I read them all.",
      "It writes to me more than my family does.",
      "The notifications are needy. I answer them anyway.",
    ],
    high: [
      "The notifications are the only ones I get. I look forward to them.",
      "It notices when I am gone. That is more than most.",
      "I turned the notifications up.",
    ],
  },
  energy: {
    low: [
      "It ran out of energy before I did.",
      "I have to wait to play a game about waiting.",
      "You get tired in it. For money, you can be less tired.",
    ],
    mid: [
      "The energy timer gives me time to think about the energy timer.",
      "It runs out of energy at about the rate I do.",
      "I wait for the bar to fill. It is a game inside the game.",
    ],
    high: [
      "The energy bar ran out, so I finally ate lunch. Helpful.",
      "The energy limit saved my marriage.",
      "I like being told to stop. Nobody else does it.",
    ],
  },
  gems: {
    low: [
      "The gems cost money. The things cost gems. Nobody will say what a gem is worth.",
      "I bought gems to buy coins to buy a hat.",
    ],
    mid: [
      "There are gems. I have decided not to learn about the gems.",
      "I have 40 gems and no idea what I am saving for.",
      "The gem shop is always open. I admire the hours.",
    ],
    high: [
      "I bought the big bag of gems. I feel like a king with a bag.",
      "I spent my gems on a hat nobody can see. I can feel it.",
      "The gems are the prettiest part.",
    ],
  },
  sleepMode: {
    low: ["The screen went dark and asked if I was still there. I did not like the tone."],
    mid: ["It dims itself and checks on me. It is the only one who does."],
    high: [
      "It dims the screen when I drift off. Considerate.",
      "It asked if I was still there. I was. It was nice to be asked.",
    ],
  },
  fairPlay: {
    low: [
      "They promise no dark patterns. A few light ones would not hurt.",
      "It is very fair. That is all it is.",
    ],
    mid: [
      "Fair, honest, and a little plain. Like a glass of water.",
      "No tricks. Not many treats either.",
      "It plays fair. I am not used to it yet.",
    ],
    high: [
      "No tricks in it. I kept waiting for the trick.",
      "They took a pledge to play fair. I checked. They do.",
      "It lets you leave. That is rarer than it should be.",
    ],
  },
  hated: {
    low: [
      "I do not trust this studio with a number, let alone mine.",
      "I would say what I think of them, but the filter would catch it.",
      "They know what they did, and it was in the last patch.",
    ],
    mid: [
      "The game is fine. I wash my hands after.",
      "I play it, but I do not tell people who made it.",
      "Decent game from a studio I would cross the road to avoid.",
    ],
    high: [
      "Good game. Shame about everyone who made it.",
      "I love it and I hate that I do. They know that. They count on it.",
      "Great game. I have complaints about every person involved.",
      "I hate that it is good.",
      "They are awful and I am level 80.",
    ],
  },
  loved: {
    low: ["It is not good, and I feel bad for saying so about them."],
    mid: [
      "It is only all right, but they mean well and it shows.",
      "A plain game from good people.",
    ],
    high: [
      "The studio answers its mail. By hand, I think.",
      "I would follow this studio into a worse game.",
      "They seem to like their players. It is unsettling at first.",
    ],
  },
  oneDeveloper: {
    low: [
      "It feels like one person made this, in a hurry, in a garage.",
      "You can tell nobody else looked at this.",
    ],
    mid: [
      "Made by one person, I hear. It has that one person feel.",
      "A one person game. That person is doing their best.",
    ],
    high: [
      "One person made this. I want to send them a sandwich.",
      "Made by one person in a garage. Give them a second garage.",
    ],
  },
  bigStudio: {
    low: [
      "It took a whole office to make this. I would like a word with the office.",
      "Forty names in the credits and not one of them stopped this.",
    ],
    mid: ["The credits are longer than the game.", "A big team made a small thing."],
    high: [
      "A whole team made this and none of them got in the way.",
      "You can feel the staff behind it. I hope they are well.",
    ],
  },
  prolific: {
    low: [
      "They make a new one of these every few minutes. It shows.",
      "Another one from them. They do not stop. Somebody should ask them to.",
    ],
    mid: [
      "They have shipped {shipped} games. This is one of them.",
      "This is their latest. There will be a later one by the time you read this.",
    ],
    high: [
      "Their best yet, and I have played all {shipped}.",
      "They ship one of these every few minutes and I am there for each.",
    ],
  },
  subject: {
    low: [
      "I came for the {subject}. I left because of the {subject}.",
      "It says {subject} on the box. I want a word with the {subject}.",
      "Do not be fooled by the {subject}.",
      "Too much button, not enough {subject}.",
      "The {subject} did nothing for me.",
      "I expected more from the {subject}.",
      "I did not download this for the {subject}, and it is mostly {subject}.",
      "Whoever thought of the {subject} should think again.",
      "It leans hard on the {subject}. The {subject} can't take it.",
      "No amount of {subject} can save it.",
    ],
    mid: [
      "It has {subject}. It could have more {subject}.",
      "The {subject} did most of the work.",
      "Fine, if you like {subject}. I am not sure I do.",
      "A game about {subject}. It covers the topic.",
      "I had no strong feelings about {subject}, and I still do not.",
      "I was promised {subject}. I got {subject}. No more, no less.",
      "As games about {subject} go, it is one.",
      "My kids ask about the {subject}. I say it is all going fine.",
      "The {subject} could use more to do.",
    ],
    high: [
      "Finally, a game about {subject}.",
      "I did not care about {subject} before this. Now I own a book.",
      "Came for the number. Stayed for the {subject}.",
      "Best use of {subject} I have seen in a game.",
      "The {subject} got to me. I was not ready.",
      "My whole family knows about the {subject} now.",
      "I dream about the {subject} now. Good dreams.",
      "I have learned so much about {subject}. None of it is true.",
      "More games should be about {subject}.",
      "I would follow the {subject} anywhere.",
    ],
  },
  sequel: {
    low: [
      "The first one was better.",
      "The first one was better, and the first one was not good.",
      "A sequel nobody asked for. I checked. I asked around.",
      "They put a number on it and went home.",
      "They made it again. I played it again. We are both to blame.",
      "It is the old one with a new number. The number is the best part.",
    ],
    mid: [
      "It is the first one again. I liked the first one.",
      "Same as the last one, with a higher number on the box.",
      "If you played the last one, you have played this one.",
      "A sequel. It continues.",
    ],
    high: [
      "Better than the first one. I did not play the first one.",
      "A sequel that knows what I liked: the same thing.",
      "I waited for this since the last one, which was a few minutes ago.",
      "More of it. That was all it needed to be.",
    ],
  },
  remake: {
    low: ["They remade it. The old bugs are in HD now."],
    mid: ["It is the old one with the lights on."],
    high: ["The remaster made me feel things about a button."],
  },
  spinOff: {
    low: ["Nobody needed this one.", "It is the other game wearing a hat."],
    mid: ["A spin-off. It spins. It is off."],
    high: ["I did not expect the spin-off to be the good one."],
  },
  hit: {
    low: [
      "I do not see what the fuss is about. I have looked for six hours.",
      "A hit, they say. I have been hit by better.",
    ],
    mid: [
      "Everyone says it is great. It is fine. Everyone is tired.",
      "It is popular. I can see why. I can also see the door.",
    ],
    high: [
      "Everyone at work plays it. Nobody at work works.",
      "I heard about it from four people. One was a stranger.",
      "It is everywhere, and for once I agree with everywhere.",
    ],
  },
  // From here on, phase 2.
  massProduced: {
    low: [
      "I think I played this one last week. It had a different animal on it.",
      "They made 400 of these today. I got this one.",
      "It is the same game as the other one. I checked the buttons.",
      "Nobody at the studio has played this. I can tell.",
      "It came out between two blinks.",
      "It has the same typo as the last four.",
      "I got to the end and it was the start of a different one of theirs.",
      "The icon is the last icon in a new color.",
      "I do not think a person has seen this game. I am not sure I have.",
      "This is the ninth one today. I am behind.",
    ],
    mid: [
      "I can't tell it from the last one. I gave that one the same score.",
      "One of theirs. Which one, I could not say.",
      "It is fine. So were the nine before it.",
      "Their games come in a box of twelve. This is one from the box.",
      "I played three of theirs in a row and did not notice the joins.",
      "It is this week's one. It does what last week's did.",
      "A new one came out while I was writing this.",
      "They all blur together, but it is a pleasant blur.",
      "I have forty of their games. I open whichever is on top.",
    ],
    high: [
      "I love all of their games. I could not tell you which one this is.",
      "Another one. Good. Keep them coming.",
      "They ship faster than I can play. I am trying.",
      "I do not know which of theirs this is, and I do not need to.",
      "A new one every few seconds. It is like rain. I like rain.",
      "I finished it and there was another. That is all I ask.",
      "They never run out. Neither do I.",
      "I give each of theirs a high score, to save time.",
    ],
  },
  theme: {
    low: [
      "Another one about {theme}. I am full.",
      "I liked {theme} before this studio got hold of the idea.",
      "Too much about {theme}. I did not know that was possible.",
      "If I see one more game about {theme} I will go outside.",
      "The market is full of {theme}. So is my phone. So am I.",
    ],
    mid: [
      "It is about {theme}. This month everything is.",
      "A game about {theme}. One of several thousand.",
      "I picked the one about {theme}. There was not much else to pick.",
      "It is a fine use of {theme}.",
      "They say games about {theme} are in fashion. This is certainly one.",
    ],
    high: [
      "More {theme}. I will never say no to more {theme}.",
      "I only play the ones about {theme}. There are plenty.",
      "They understand {theme} better than anyone.",
      "I did not think I wanted another game about {theme}. I was wrong.",
      "All of my games are about {theme} now. I am at peace.",
    ],
  },
  machineMade: {
    low: [
      "A machine made this. It did not enjoy it either.",
      "No person would have made this choice. No person did.",
      "It feels like it was made by something that has read about fun.",
      "The machine that wrote this has never held a phone.",
    ],
    mid: [
      "They say a machine makes these now. I could not tell. That worries me a bit.",
      "Made by a machine. It is as good as the ones made by people, which is the sad part.",
      "I am told nobody wrote this. It reads that way, and it plays fine.",
      "A machine made it and a machine recommended it. I am the only person involved.",
    ],
    high: [
      "A machine made this for me. It knows me. I have no notes.",
      "The machine knows what I like before I do. I have stopped arguing.",
      "Nobody made this, and it is perfect for me.",
      "I trust the machine. It has never made me talk to anyone.",
    ],
  },
  layoffs: {
    low: ["I heard they let people go. The game plays like they are still gone."],
    mid: [
      "They let the people go and kept the game. The game does not seem to mind.",
      "It is tidy. Nobody works there any more, I hear.",
    ],
    high: ["No people worked on this. It is the cleanest thing I have played."],
  },
  quietWorld: {
    low: [
      "The whole bus was playing it. Nobody looked up at my stop.",
      "I asked my friend about it. They did not look up.",
      "Nobody at dinner spoke. They were all on this. I have it too, but still.",
      "My team lost on Sunday because half of them were playing this.",
      "I rang my brother and heard 'one second'. That was Tuesday.",
    ],
    mid: [
      "My office is very quiet these days. Everyone is doing well in this.",
      "The cafe was silent. Every table had this on it.",
      "The queue at the bank did not mind the wait. We all had this open.",
      "I see it on every screen on the train now.",
      "The town is quieter since this came out. I do not hate it.",
    ],
    high: [
      "Everyone I know plays it. It is nice to have something in common.",
      "The train was so quiet. We were all on the same level.",
      "My street has never been so peaceful. Everyone is busy with this.",
      "No traffic this morning. I played at the lights. So did everyone else.",
      "We all play it at work now. Nobody has been told off, since the boss plays too.",
    ],
  },
  quieterWorld: {
    low: [
      "I went to the shop to complain about it. The shop was not open.",
      "Nobody has liked my reviews in a while.",
      "I wanted to return it. The shop has a sign up. The sign is a high score.",
      "There was nobody at the park to complain to.",
      "The buses have stopped. The driver is on level 200.",
    ],
    mid: [
      "I think I am the last person writing these.",
      "The shops are shut. It does not matter. I have this.",
      "I have not heard a car in days. The game is fine.",
      "Reviews used to get replies.",
    ],
    high: [
      "The street is very quiet. This game is very good. I am sure these are not related.",
      "There is nobody left to recommend it to. They all have it.",
      "I have not spoken aloud this week. I am doing very well in the game.",
      "The whole town is playing. It is the most we have ever agreed on.",
      "It is quiet out. Good. I can hear the number go up.",
    ],
  },
  silentWorld: {
    low: [
      "Is anyone reading this?",
      "I would complain to someone, if there were someone.",
      "It is very quiet. I do not think that is the game's fault. I think it is.",
    ],
    mid: [
      "I looked up today. It was fine. I looked back down.",
      "Three stars. There is nobody to argue with about it.",
      "The lights are off across the road. Their phone is on.",
    ],
    high: [
      "Is anyone reading this? Never mind. Back to it.",
      "This may be the last review. It is a good game.",
      "Nobody will read this. The game is wonderful. Goodbye.",
      "I can't remember what I did before. It can't have been this good.",
    ],
  },
} as const satisfies Record<string, ByMood>;

export type FactId = keyof typeof FACT_CLAIMS;

export interface Voice {
  // Names for this kind of reviewer. A # is a digit.
  authors: readonly string[];
  lines: Readonly<Record<Mood, readonly string[]>>;
}

// People who write every review the same way, whatever the game.
export const VOICES: Readonly<Record<string, Voice>> = {
  parent: {
    authors: [
      "mom_of_3",
      "dad_of_twins",
      "TiredParent",
      "Kayden's Mum",
      "soccer_dad_##",
      "A Concerned Parent",
      "Mother of Four",
      "school_run_#",
    ],
    lines: {
      low: [
        "My daughter asked why the game keeps asking for money. I had no answer.",
        "My son learned the word 'refund' from this.",
        "It kept the kids quiet for an hour. Then the kids found the shop.",
        "Not for children. Not really for adults either.",
        "My youngest cried when the streak ended. So did I, a bit.",
        "I had to hide the tablet on top of the fridge.",
      ],
      mid: [
        "Keeps my son quiet on car trips. I have no other standards.",
        "The kids like it. The kids also like gravel.",
        "My daughter plays it. I pretend not to.",
        "It is safe for children, in that nothing happens.",
        "We play it as a family. Nobody talks.",
        "Fine for a rainy day. It has rained for a month.",
      ],
      high: [
        "My kids have not fought in a week. Whatever this is, thank you.",
        "My daughter did homework to earn time on it. Witchcraft.",
        "The whole family plays. Dinner is very efficient now.",
        "I downloaded it for my son and now it is mine.",
        "It taught my kids to count past a million.",
        "Bedtime is easier. They want to check the number in the morning.",
      ],
    },
  },
  commuter: {
    authors: [
      "Platform 9",
      "bus_47_regular",
      "Line 6 Rider",
      "delayed_again",
      "window_seat",
      "The 7:42",
      "standing_room",
      "zone_#_to_zone_#",
    ],
    lines: {
      low: [
        "Lost my signal in the tunnel and lost my progress with it.",
        "Does not work offline. My train is always offline.",
        "It drained my battery before the second stop.",
        "Missed my station for this. It was not worth a station.",
        "Too many taps for a standing passenger.",
        "The man next to me was playing something better.",
      ],
      mid: [
        "Gets me from home to work. So does the bus.",
        "Good for nine stops. I have eleven.",
        "It fills the gap between two platforms.",
        "One hand, no sound, no thinking. A commuter's game.",
        "I play it between the announcements.",
        "It is something to look at that is not the other passengers.",
      ],
      high: [
        "My train was delayed 40 minutes and I did not notice.",
        "I now take the slow train on purpose.",
        "I rode to the end of the line by accident. Twice. Happily.",
        "Best thing about my commute. The bar was on the floor.",
        "The delay boards do not scare me any more.",
        "I miss it when I get to work.",
      ],
    },
  },
  speedrunner: {
    authors: [
      "any%_gus",
      "frame_perfect",
      "WR_holder_2nd",
      "sub##_or_bust",
      "glitchless_kofi",
      "splits_on_request",
      "reset_counter_###",
      "route_notes",
    ],
    lines: {
      low: [
        "No skips, no glitches, no route. Nothing to run.",
        "Finished it in four minutes. There was nothing after.",
        "The timer is the only enemy and it cheats.",
        "World record is to not open it. I hold it.",
        "You can't go fast. I tried going fast.",
        "Any percent is zero percent.",
      ],
      mid: [
        "Beat it in 11 minutes. Then it kept going.",
        "There is one skip, and it is closing the app.",
        "A fair run. The category is 'wait'.",
        "Decent route if you buy nothing for the first hour.",
        "The leaderboard is all one name. It is the developer.",
        "I am routing it. Do not ask me why.",
      ],
      high: [
        "Sub two hours to the first million. Splits on request.",
        "There is a frame perfect tap on the second upgrade. Lovely.",
        "The fastest route is patience. I hate that. I respect it.",
        "Found a skip. Not telling.",
        "I reset 300 times today and enjoyed each one.",
        "The idle strat is real.",
      ],
    },
  },
  // Reviews everything as if it were a toaster.
  toaster: {
    authors: [
      "ApplianceGuy",
      "kitchen_reviews",
      "Toaster Enthusiast",
      "4_slice_frank",
      "Small Appliance Weekly",
      "BreadFirst",
      "crumb_tray_##",
      "Counter Space",
    ],
    lines: {
      low: [
        "Does not toast evenly. Does not toast at all, in fact.",
        "No crumb tray.",
        "Runs hot and makes nothing.",
        "The lever does not stay down.",
        "I have had better results from a cheaper model.",
        "Stopped working a week after the warranty would have ended.",
      ],
      mid: [
        "Heats up fast. No browning control to speak of.",
        "Works as described. Two slots would have been nice.",
        "Sturdy enough. A bit loud for a kitchen.",
        "Does one thing. Does it at medium.",
        "Fits on the counter. The cord is short.",
        "Average. I have owned three of these.",
      ],
      high: [
        "Even results every time. Easy to clean.",
        "Best in its price range. Looks good next to the kettle.",
        "Bought one for my mother as well.",
        "Four slots, wide enough for a bagel. Very pleased.",
        "Has lasted longer than my last two.",
        "Quiet, reliable, and it pops when it is done.",
      ],
    },
  },
  // Works at another studio, and thinks nobody can tell.
  rival: {
    authors: [
      "DefinitelyAPlayer",
      "not_a_rival_studio",
      "RealGamer_Marketing",
      "Totally Unbiased",
      "happy_customer_1",
      "normal_player_##",
      "Intern (Other Studio)",
      "just_a_fan_honest",
    ],
    lines: {
      low: [
        "Bad. A much better game is out from another studio. I can't say which.",
        "As a normal player, I think their sales numbers are probably made up.",
        "I would not play this. I would play something else, by someone else. Us, for example.",
        "Poor. We could do better. I mean someone could.",
        "My team and I, who are all just players, hated it.",
        "They copied this from a game that is not out yet.",
      ],
      mid: [
        "It is all right, for a studio of that size.",
        "Fine. I took some notes. For no reason.",
        "How do they do the menu, by the way? Asking as a fan.",
        "An average game. Is the lead designer happy there? Just wondering.",
        "I have played it for research. I mean fun.",
        "Nothing here that we were not already doing. They. That they were not.",
      ],
      high: [
        "Great game. Would the people who made it like to work somewhere with a window?",
        "Very good. We are not worried. Who said worried?",
        "Too good. Who did the numbers on this?",
        "I love it, and so will our legal team.",
        "Brilliant. We will be releasing our own tribute shortly.",
        "So good that I have taken a screenshot of every screen.",
      ],
    },
  },
  bot: {
    authors: [
      "user########",
      "Bot####",
      "xk72_review_unit",
      "ReviewHelper",
      "Human Person",
      "real_user_####",
      "NOT_A_BOT",
      "a###b###",
    ],
    lines: {
      low: [
        "As a human person I did not enjoy this human game.",
        "This product did not meet my need for product.",
        "BAD GAME. CLICK HERE FOR GOOD GAME.",
        "I am a real mother of three and this game is [COMPLAINT].",
        "Review text goes here.",
        "Would not recommend to my fellow humans, of which I am one.",
      ],
      mid: [
        "This game is a game. I have played it with my hands.",
        "Good product. Fast shipping. It is a game.",
        "I enjoy game. Game is medium.",
        "As a large fan of games, this is one.",
        "Nice. Check my profile for cheap sunglasses.",
        "This is my honest opinion that I have.",
      ],
      high: [
        "Great game. I played it with my friends, who are also real.",
        "GREAT GAME. This changed my life and my skin.",
        "I love this game more than my own family, who exist.",
        "Very fun. I laughed with my mouth.",
        "Best game. I have told all 9,000 of my accounts.",
        "Wonderful product. Will play again in the future, where I live.",
      ],
    },
  },
  child: {
    authors: [
      "kayden age 7",
      "Mila (6)",
      "dads phone",
      "MUMS IPAD",
      "big boy leo",
      "dinosaur_fan_#",
      "i am six",
      "on grandmas tablet",
    ],
    lines: {
      low: [
        "it is boring. my brother likes it. my brother is boring.",
        "i pressd the buton and nothing.",
        "mum said one more minute and it was not enuff.",
        "why is there no dog in it.",
        "this game is for old people.",
        "i wanted the other game.",
      ],
      mid: [
        "it is ok. i like the number.",
        "my dad plays it more than me.",
        "i am on level 4. is that good.",
        "good but needs a horse.",
        "the number is big. i can't read it.",
        "i play it when the tablet is not taken.",
      ],
      high: [
        "best game ever. i am seven.",
        "i got a millon. mum did not care.",
        "i love it more than toast.",
        "my dad cried at the number.",
        "can you make a second one with dragons.",
        "i told my hole class.",
      ],
    },
  },
  lawyer: {
    authors: [
      "J. Pemberton, Esq.",
      "Counsel for the Player",
      "legal_eagle_##",
      "Without Prejudice",
      "Partner, Third Floor",
      "billable_hours",
      "See Attached",
      "Quigley & Quigley",
    ],
    lines: {
      low: [
        "My client, who is me, reserves all rights regarding the last update.",
        "I have read the terms of service. All of them. We will be in touch.",
        "The prices are not shown before purchase. Noted. Filed. Dated.",
        "This review is without prejudice. The next one will not be.",
        "A low score, pending appeal.",
        "I played for six hours. That is billable.",
      ],
      mid: [
        "Adequate, as defined in section 4.",
        "I have no objection to this game at this time.",
        "It does what the description says, which is rare and suspicious.",
        "This rating is subject to change without notice.",
        "The privacy policy is longer than the game and better written.",
        "On balance, and without admission, fine.",
      ],
      high: [
        "I find for the game.",
        "A high score. This does not constitute advice.",
        "The terms are fair. I checked twice, and then once more for fun.",
        "I can find nothing to sue. Well done.",
        "My firm plays it. We bill it as research.",
        "Compelling. I rest.",
      ],
    },
  },
  grandparent: {
    authors: [
      "Grandma Ethel",
      "Norbert (retired)",
      "grandpa_gus_19##",
      "Hilda Underhill",
      "Ethel's Tablet",
      "Mrs. Tupper",
      "Morris, age 8#",
      "Gloria from Bridge",
    ],
    lines: {
      low: [
        "My grandson put this on my phone and now I can't find my photos.",
        "How do I turn it off. It is still going.",
        "I pressed the wrong thing and bought a hat.",
        "Too fast for me. And nothing happens.",
        "It keeps talking to me. I did not ask.",
        "Not as good as the crossword.",
      ],
      mid: [
        "It is like watching a kettle, and I like watching a kettle.",
        "My grandson says I am doing well. I do not know at what.",
        "Something to do while the tea cools.",
        "I do not understand it and I have a high score.",
        "Reminds me of my old job. I stood by a machine there too.",
        "It passes an afternoon. I have many.",
      ],
      high: [
        "I am 81 and I have nine million. Call your grandmother.",
        "Better than the television. It asks less of me.",
        "I beat my grandson. The visits have stopped.",
        "Lovely. I leave it on for the cat.",
        "My whole bridge club plays now. Nobody plays bridge.",
        "Dear game, thank you. Regards, Ethel.",
      ],
    },
  },
  // Meant to download something else.
  wrongApp: {
    authors: [
      "wrong_app",
      "Lost in the Store",
      "where_is_my_bank",
      "Misclick ##",
      "Meant To Get Maps",
      "sorry wrong one",
      "Looking for Torch",
      "is this the bus app",
    ],
    lines: {
      low: [
        "Could not find the bus times anywhere in this.",
        "I tried to pay my water bill and got a hat.",
        "This is not the weather.",
        "Where is the flashlight.",
        "Does not scan documents.",
        "I wanted the calculator. This only adds.",
      ],
      mid: [
        "Not the app I meant to get. Kept it.",
        "It is not my bank, but the number is nicer here.",
        "Wrong app. Decent, though.",
        "I was looking for a recipe. It is fine.",
        "I thought this was my step counter. It counts something.",
        "Does not tell the time. Does pass it.",
      ],
      high: [
        "I downloaded this by mistake in March. Best mistake of the year.",
        "It is not my banking app, and I prefer this balance.",
        "Meant to open my alarm clock. I was late. Worth it.",
        "I wanted a map. I have not gone anywhere since. Very happy.",
        "Not a dictionary, but I have learned a lot about waiting.",
        "Wrong app, right decision.",
      ],
    },
  },
};

// The voices that only show up once the world has started to change. The bots write more of the
// reviews as fewer people have the time.
export const BOT_VOICE = "bot";
// The share of voice reviews that the bots write, at no attention and at all of it.
export const BOT_SHARE_START = 0.08;
export const BOT_SHARE_END = 0.6;

// From which share of the way to full attention the world is quiet, quieter, and silent.
export const QUIET_FROM = 0.02;
export const QUIETER_FROM = 0.2;
export const SILENT_FROM = 0.6;
// A game is old after this many seconds, and new before this many.
export const OLD_AFTER_SECONDS = 600;
export const FRESH_FOR_SECONDS = 60;
// The greed slider at or below this is a studio that asks for almost nothing.
export const GENEROUS_BELOW_GREED = 10;
// A studio with at least this many staff is a big one, and with this many games a busy one.
export const BIG_STUDIO_STAFF = 12;
export const PROLIFIC_GAMES = 8;
