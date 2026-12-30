import type { LootRarity, ResourceId } from "../state";

// The joke is that a day here is two minutes long.
export const DAY_SECONDS = 120;
// The bonus is worth this many seconds of what the games earn, and a bit more for each day in a row.
export const BONUS_INCOME_SECONDS = 15;
export const BONUS_PER_STREAK_DAY = 0.1;
export const BONUS_STREAK_CAP = 10;
// So that it is worth a click even when nobody is playing.
export const BONUS_MIN_CASH = 50;

// What the nag says. It moves on to the next one after each NAG_SECONDS that the bonus sits there.
export const NAG_SECONDS = 15;
export const NAGS: readonly string[] = [
  "Your daily bonus is ready!",
  "Your daily bonus is still ready!",
  "Your daily bonus is starting to wonder about you.",
  "Your daily bonus told the other bonuses you would come.",
  "Your streak is packing a small suitcase.",
  "Your daily bonus is not angry. It is just disappointed.",
  "Fine. Your daily bonus will eat alone.",
];

// The nag does not say the same thing every day. Each claim moves on to the next of these. The
// first is NAGS itself.
export const NAG_SETS: readonly (readonly string[])[] = [
  NAGS,
  [
    "Your daily bonus is here.",
    "Your daily bonus is waiting. It brought a book.",
    "Your daily bonus has finished the book.",
    "Your daily bonus asked the other buttons about you.",
    "Your streak is looking at job listings.",
    "Your daily bonus says it is fine. It is not fine.",
    "Your daily bonus has gone to bed. The door is open.",
  ],
  [
    "Daily bonus ready!",
    "Daily bonus still ready! No rush! Some rush!",
    "Your daily bonus is tapping its foot.",
    "Your daily bonus has started a countdown. It will not say to what.",
    "Your streak wrote you a letter. It is mostly questions.",
    "Your daily bonus has seen you clicking other things.",
    "Your daily bonus is ready. It will always be ready. That is its whole life.",
  ],
  [
    "A bonus! For you! Today!",
    "The bonus is getting cold.",
    "Your daily bonus put a little flag up.",
    "Your daily bonus is doing the thing where it sighs.",
    "Your streak has one foot out the door.",
    "Your daily bonus is telling people you are busy. It does not believe it.",
    "Take the bonus or do not. It is only a bonus. It is only all it has.",
  ],
  [
    "Claim your daily bonus!",
    "Claim your daily bonus. Please.",
    "Your daily bonus would like a word.",
    "Your daily bonus has cleared its whole day for this.",
    "Your streak is keeping a diary. You are in it.",
    "Your daily bonus is still here. It has nowhere else to be.",
    "Your daily bonus forgives you. Claim it and it will forget, too.",
  ],
];

// What the log says when the bonus is claimed. {day} is the day of the streak, from 1 up.
export const BONUS_LINES: readonly string[] = [
  "You claim your daily bonus. Day {day}. The days are short here.",
  "Daily bonus claimed. Day {day}. You did not earn it. You were just here.",
  "You claim the daily bonus for day {day}. Yesterday was two minutes ago.",
  "Day {day} of your streak. The bonus is the same. The pride is new.",
  "You claim your bonus. Day {day}. A small fanfare plays for an audience of one.",
  "Daily bonus, day {day}. It is called daily. Nobody has checked the math.",
  "You collect the bonus for day {day}. The sun has not moved.",
  "Day {day}. You claim your bonus. The button says 'come back tomorrow'. It means soon.",
  "You claim your daily bonus. Day {day}. You feel rewarded, as designed.",
  "Bonus claimed, day {day}. The streak is safe. You did not know you were worried.",
  "You claim the bonus. Day {day}. It was free money, and it still felt like a chore.",
  "Day {day}. The daily bonus is yours. So is the next one, if you never leave.",
  "You claim your daily bonus. Day {day}. Coins fall out. They are your own coins.",
  "Daily bonus, day {day}. You built this trap yourself, and it works.",
  "You claim day {day} of the bonus. The calendar here has given up.",
  "Day {day}. You press the bonus button. It was the best part of your two minutes.",
  "You claim your daily bonus. Day {day}. Somewhere a chart ticks up. It is about you.",
  "Bonus collected. Day {day}. The game says 'see you tomorrow' and starts a timer.",
  "You claim the daily bonus. Day {day}. The confetti is the cheap kind.",
  "Day {day} of the streak. You tell yourself you could stop. You claim it.",
  "You claim your bonus for day {day}. Time flies when a day is this small.",
  "Daily bonus claimed. Day {day}. The nag goes quiet. It is only resting.",
  "You claim day {day}. The bonus thanks you for your loyalty to it.",
  "Day {day}. You claim the bonus before it can be sad at you.",
  "You claim your daily bonus. Day {day}. That is {day} more than you planned.",
  "Day {day}. The bonus is here. It was here all along, behind a timer.",
  "You claim your bonus for day {day}. It comes with a sticker. The sticker is a picture of a sticker.",
  "Daily bonus, day {day}. The box shakes a bit first. You paid someone to make it shake.",
  "You claim day {day}. The next day is already in the shop, for people in a hurry.",
  "Bonus claimed. Day {day}. You check what day {day} gives. It gives day {day}.",
  "Day {day} of the streak. It is now older than some of your games.",
  "You claim the daily bonus. Day {day}. The sound it makes was tested on 40 people and a dog.",
  "Day {day}. You take the bonus and look at the clock. The clock looks away.",
  "You collect day {day}. A window opens to say well done. Another opens to close the first.",
  "Daily bonus claimed, day {day}. Rain or shine. You have not checked which.",
  "You claim your bonus. Day {day}. A wise person would have had a sandwich.",
  "Day {day}. The bonus is wrapped. The wrapping is the nicer half.",
  "You claim the bonus for day {day}. The streak counter grows a small flame.",
  "Daily bonus, day {day}. You came back. The chart said that you would.",
  "You claim day {day}. There is a rule against missing one. You wrote the rule.",
  "Bonus in hand. Day {day}. It is worth less than the tap, but the tap was free.",
  "Day {day} of your streak. You mention it to someone. They ask if you are eating well.",
  "You claim your daily bonus. Day {day}. You hardly noticed your thumb do it.",
  "Day {day}. The bonus has a bow on it today. The bow is the update.",
  "You claim day {day} of the bonus. A tiny calendar gets a tiny cross.",
  "Daily bonus claimed. Day {day}. If you skip one, a raccoon cries. You drew the raccoon.",
  "Day {day}. You are up early for the bonus, or late. It is hard to say.",
  "You collect the daily bonus. Day {day}. It fits in the palm of a very small hand.",
  "Bonus claimed for day {day}. The gift is not the coins. The gift is the habit.",
  "You claim the daily bonus. Day {day}. There is no day off. You looked.",
  "Day {day}. You claim it with your eyes closed. The button is where it always is.",
  "You take the bonus for day {day}. It says 'you deserve this' to everyone.",
  "Daily bonus, day {day}. A drum roll, a sparkle, and then the same amount as before.",
  "You claim your bonus. Day {day}. Your streak would like you to know it is proud of you.",
  "Day {day}. One more square on the card. The card has no last square.",
  "You claim day {day}. You have been here longer than the plants.",
  "Bonus claimed. Day {day}. It tells you to rest, and shows a clock counting down.",
  "You claim the daily bonus. Day {day}. The old bonuses are kept in a list. You have read it.",
  "Day {day} is done. That took a second. The rest of the day is still to come.",
  "You claim your daily bonus. Day {day}. You would have been fine without it, probably.",
  "Daily bonus claimed. Day {day}. Somebody set the pace of this. It was a meeting.",
  "You collect day {day}. The coins land in a neat pile. They have been told to.",
  "Day {day}. You reach for the bonus like a light switch.",
  "You claim the bonus. Day {day}. A banner says 'only today'. It says so each day.",
  "Bonus for day {day}, claimed. The streak has a name now. You will not say it out loud.",
  "You claim your daily bonus. Day {day}. Nothing bad has happened yet. That is the streak at work.",
  "Day {day}. The game claps for you. It claps the same way for everyone.",
  "You claim day {day}. It is a long way back to day one, and there is nothing there.",
  "Daily bonus, day {day}. Free, small, and right on time.",
  "You claim the bonus for day {day}. Your future self is already on the way to the next one.",
  "Day {day}. The bonus went up by one. You feel seen, by a formula.",
  "You claim your bonus. Day {day}. In the time it took, a real bird flew past.",
  "Bonus collected, day {day}. The box closes by itself. It knows you will be back.",
  "You claim the daily bonus. Day {day}. You could set an alarm for it. You have.",
  "Day {day} of the bonus. It greets you by your user number.",
  "You claim day {day}. The streak is the longest thing you have finished, and it has no end.",
  "Daily bonus claimed. Day {day}. The confetti from last time is still on the floor.",
  "You claim your daily bonus. Day {day}. It was either this or the washing up.",
  "Day {day}. You claim it, and the timer starts over without a word.",
  "You take the daily bonus. Day {day}. It tastes a little of cardboard.",
  "Bonus claimed. Day {day}. You are ahead of nobody, by {day}.",
  "Day {day}. The bonus waits for you like a dog. You taught it that.",
  "You claim the bonus for day {day}. A real day has more hours in it, they say.",
];

export const ADS_PER_SECOND = 1 / 75;
export const AD_CLOSE_DELAY_SECONDS = 3;
// An ad that nobody touches goes away by itself, so that it can't sit there for good.
export const AD_LIFE_SECONDS = 25;
export const AD_CLICK_HYPE = 5;
export const AD_CLICK_INCOME_SECONDS = 4;
// {game} is the game in the ad.
export const AD_LINES: readonly string[] = [
  "Tired of this game? Try {game}! It is also this game!",
  "97% of people can't finish {game}. The other 3% work here.",
  "You have been chosen to play {game}. Everyone has been chosen.",
  "{game}: now with a second button!",
  "Doctors hate {game}. They have asked us to stop calling.",
  "Your friend Gary is playing {game}. You do not have a friend named Gary. Yet.",
  "WARNING: your computer has too little {game} on it.",
  "{game}. Because the silence was getting loud.",
  "Play {game} for 5 seconds. You will not believe how long that is.",
  "This is not an ad for {game}. This is {game}. Hello.",
  "Do not download {game}. (Our intern thought of this one.)",
  "{game} misses you. {game} is outside.",
  "They said nobody could beat {game}. Nobody tried. The end.",
  "Congratulations! You are visitor number {game}!",
  "{game}! It is free! It was always free! We just like shouting!",
  "Only 1 in 10 people can stop playing {game}. Be one of the nine!",
  "Lonely? {game} will not help, but it is open.",
  "You will NOT believe level 2 of {game}. There is no level 2.",
  "People in your area are playing {game}. They would like to be left alone.",
  "{game}: rated 5 stars by its mother!",
  "CLICK HERE to play {game}. Or do not. We get paid when you look.",
  "Is {game} the best game ever made? Our lawyer says we may ask.",
  "This person played {game} for one hour. They are fine. Nothing happened!",
  "{game} is like your favorite game! Legally speaking, not at all!",
  "LIMITED TIME: {game} is available until it is not!",
  "Your phone has room for {game}. We checked. Sorry.",
  "New from the makers of this ad: {game}!",
  "Teachers are furious about {game}! We did not ask which ones!",
  "{game}. Now 30% more game! (Measured by weight.)",
  "One weird trick to enjoy {game}: lower your hopes!",
  "Skip this ad in 5... 4... have you tried {game}? ...3...",
  "Scientists can't explain {game}. Nobody has asked them to.",
  "{game} has over 9 players! Be number 10 and feel something!",
  "Stop scrolling! This is the part where we say {game}!",
  "Before: sad. After: sad, but with {game}!",
  "Mom found {game}. Now dinner is whenever.",
  "We bet you can't play {game} without smiling. We bet small.",
  "{game} is the number one game in a category we made up!",
  "FREE COINS in {game}!* (*Coins not included.)",
  "Your battery is at 100%. That is too much. Play {game}.",
];
// The log tells the first clicks on an ad, and after that one click in this many.
export const AD_CLICK_LOG_FIRST = 4;
export const AD_CLICK_LOG_EVERY = 3;

export const AD_CLICK_LINES: readonly string[] = [
  "You click your own ad. You pay yourself, and take a small fee.",
  "You click your own ad. The charts call you 'highly engaged'.",
  "You click your own ad. It leads to a page with the same ad.",
  "You click your own ad. Marketing sends you a thank you card.",
  "You click your own ad. It worked on you. You are not sure how to feel.",
  "You click your own ad. Somewhere in the studio a small bell rings.",
  "You click your own ad. You are now your own best customer.",
  "You click your own ad. It asks if you have heard of your game. You say no, to be polite.",
  "You click your own ad. The ad is surprised. Nobody does that.",
  "You click your own ad. It counts as a new player. You are counted twice now.",
  "You click your own ad. A report somewhere calls this 'organic growth'.",
  "You click your own ad. It thanks you by name. That is worse.",
  "You click your own ad. You already own the game. It sells it to you anyway.",
  "You click your own ad. The click-through rate goes up. It was zero.",
  "You click your own ad, just to see. You see.",
  "You click your own ad. Legally this is fine. You looked it up after.",
  "You click your own ad. It opens the store. The store opens the game. The game shows the ad.",
  "You click your own ad. Your thumb did it before you could vote.",
  "You click your own ad. The ad has been waiting all day for someone like you.",
  "You click your own ad. It is the most honest feedback you have had this week.",
  "You click your own ad. The ad network pays you a cent and bills you two.",
  "You click your own ad. You try to close it. The X is hard to find. You hid it yourself.",
  "You click your own ad. A dashboard somewhere lights up. It is your dashboard.",
  "You click your own ad. It says 'players near you love this game'. You are near you.",
  "You click your own ad. The video will not skip. You made that rule.",
  "You click your own ad. It is the best ad of the day. It is also the only click.",
  "You click your own ad. For a second, you want the game. Then you remember.",
  "You click your own ad. It asks you to rate it. You give it five stars. Of course you do.",
  "You click your own ad. Marketing counts you as a lead and calls you twice.",
  "You click your own ad. The money leaves one pocket for the other, minus the pocket.",
  "You click your own ad. It promised free coins. You know better than anyone.",
  "You click your own ad. Your data is sold. You buy it back at a markup.",
  "You click your own ad. Somewhere a chart goes up. You made the chart too.",
  "You click your own ad. It plays the jingle. You wrote the jingle. It is still in your head.",
  "You click your own ad. The ad says 'welcome back'. You never left.",
  "You click your own ad. This counts as market research. You learn nothing.",
  "You click your own ad. It follows you to three other websites, out of habit.",
  "You click your own ad. You are in the target group. That says something about the group.",
  "You click your own ad. It works out to a very small raise.",
  "You click your own ad. The timer says five seconds. It has said that for ten.",
  "You click your own ad. The intern who made it gets a bonus. It is a cent.",
  "You click your own ad. Somewhere a server thinks you are new here.",
  "You click your own ad. It loads slowly. You know whose fault that is.",
  "You click your own ad. The skip button moves. You taught it that.",
  "You click your own ad. The landing page asks for your email. It already has it.",
  "You click your own ad. It congratulates you. You are the millionth visitor, again.",
  "You click your own ad. The banner blinks faster, as if it knows.",
  "You click your own ad. You earn a little. The word for this is not 'earn'.",
  "You click your own ad. The button said 'Play now'. You were already playing.",
  "You click your own ad. Your accountant will have questions. So do you.",
  "You click your own ad. The analytics show one visitor, from your own desk.",
  "You click your own ad. It plays with the sound on. Everyone in the room looks up.",
  "You click your own ad. The fine print is very fine. You made it small on purpose.",
  "You click your own ad. It says 'only 3 left'. There are as many as you like.",
  "You click your own ad. A cookie is set. You will follow yourself around for weeks.",
  "You click your own ad. Sales puts it on a slide and calls it 'momentum'.",
  "You click your own ad. It was a big green button. You can't resist a big green button.",
  "You click your own ad. The ad blocker did not stop you. Nothing does.",
  "You click your own ad. It is cheaper than therapy, and it pays a little better.",
  "You click your own ad. The cost per click is low. So is the value per you.",
];

export const CRATES_PER_SECOND = 1 / 80;
export const CRATES_MAX = 5;
export const CRATE_GEM_PRICE = 10;
// The least time between two lines in the log about a rare drop. The crate shows every drop by
// itself, so the log only needs to say so now and then.
export const CRATE_RARE_LINE_GAP_SECONDS = 300;

// What the log says when a crate had something good in it. {item} is the name of what was in it,
// as LOOT has it. Those names start with a capital, and only some have an article, so {item} must
// come after a colon or stand as a sentence of its own. Junk gets no line: the crate says what was
// in it, and the log would only say it again.
export const CRATE_RARE_LINES: readonly string[] = [
  "You open a crate: {item}. Rare, it says. It does feel a little rare.",
  "The crate glows blue. {item}. You are briefly a person things happen to.",
  "A rare one: {item}. You look around for someone to tell.",
  "You open a crate. {item}. It is rare. You are told this in a special font.",
  "The crate opens with a better sound than usual. {item}.",
  "Rare drop: {item}. This is the one that keeps people opening crates. It is working.",
  "You open a crate: {item}. Not junk. You check again. Not junk.",
  "The crate hums. {item}. For once it was worth the click.",
  "The crate clicks twice before it opens. {item}. That is the rare click.",
  "A blue glow, and then: {item}. You sit up a little.",
  "Rare: {item}. The crate plays a short tune it has been saving.",
  "You open a crate and it is not junk: {item}. You are not used to this.",
  "The crate thinks about it, and then gives you something good: {item}.",
  "You open a crate: {item}. The word 'rare' floats up and stays a while.",
  "Something rare was in there: {item}. The other crates look on.",
  "The lid opens the slow way. {item}. This is the feeling they sell.",
];

export const CRATE_LEGENDARY_LINES: readonly string[] = [
  "The crate opens with a light you can hear. Legendary: {item}.",
  "Legendary. {item}. You stand up. Nobody else is in the room.",
  "You open a crate and the screen goes gold: {item}. So this is what the others were for.",
  "A legendary drop: {item}. The odds said this would not happen. You wrote the odds.",
  "The crate takes its time. Then: {item}. You forgive it everything.",
  "Legendary: {item}. You take a screenshot. There is no one to send it to, so you keep it.",
  "Gold light, and a choir from somewhere. {item}. You check that the sound is really on.",
  "Legendary: {item}. The crate will not do this again for a long time, and it knows.",
  "You open a crate, and it is the one: {item}. You say 'oh' out loud.",
  "The crate shakes for a full second. Legendary: {item}. You will tell people. They will nod.",
];

export interface LootDef {
  name: string;
  rarity: LootRarity;
  // How likely it is next to the others.
  weight: number;
  text: string;
  gems?: number;
  // An amount for each resource. For cash it is in seconds of income instead, so that it stays
  // worth something.
  gives?: Partial<Record<Exclude<ResourceId, "cash" | "code">, number>>;
  cashSeconds?: number;
}

const junk = (name: string, text: string): LootDef => ({
  name,
  text,
  rarity: "common",
  weight: 10,
  gems: 1,
});

export const LOOT: readonly LootDef[] = [
  junk("A spoon", "It goes with your other spoons."),
  junk("Half a hat", "Collect the other half. There is no other half."),
  junk("Grey pixel", "One of 16 million. Not one of the good ones."),
  junk("Damp sock", "It was dry when we packed it."),
  junk("Coupon for a crate", "Expired."),
  junk("A slug", "It seems happy enough."),
  junk("Slightly different slug", "It does not get on with the first one."),
  junk("Wallpaper of a wall", "It looks just like the wall."),
  junk("Emote: Sigh", "You already know how to do this one."),
  junk("Dust, bundle of 3", "Best value."),
  junk("Used napkin", "Signed. You can't read by whom."),
  junk("Button (does not click)", "The other kind costs extra."),
  {
    name: "Coins from the sofa",
    rarity: "rare",
    weight: 22,
    text: "Real money. Yours, in fact.",
    gems: 2,
    cashSeconds: 25,
  },
  {
    name: "Idea on a napkin",
    rarity: "rare",
    weight: 9,
    text: "It says 'what if two buttons'.",
    gems: 2,
    gives: { ideas: 4 },
  },
  {
    name: "Box of confetti",
    rarity: "rare",
    weight: 16,
    text: "The internet notices.",
    gems: 2,
    gives: { hype: 15 },
  },
  {
    name: "Golden spoon",
    rarity: "legendary",
    weight: 3,
    text: "One of one. There are several.",
    gems: 15,
    cashSeconds: 120,
  },
  {
    name: "Muse in a jar",
    rarity: "legendary",
    weight: 2,
    text: "It would like to be let out.",
    gems: 5,
    gives: { ideas: 20 },
  },
];
