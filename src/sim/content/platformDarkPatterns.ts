// Numbers and text for the dark patterns of phase 2, as they show up on the player's own screen.

export const NOTIFICATIONS_PER_SECOND = 1 / 45;
export const NOTIFICATIONS_MAX = 5;
// Opening one gives this many seconds of data. It is just enough to make it hard to ignore them.
export const NOTIFICATION_DATA_SECONDS = 3;
export const NOTIFICATION_LINES: readonly string[] = [
  "Your slugs miss you.",
  "Someone looked at your profile. It was us.",
  "Nothing happened! Tap to see it.",
  "You have 1 new notification. This is it.",
  "Your build finished. It had been finished for a while. It just wanted to talk.",
  "3 people you do not know did something you would not understand.",
  "Reminder: you turned off reminders.",
  "Your studio is still here. We checked.",
  "It has been 45 seconds. We were worried.",
  "Today is somebody's birthday.",
  "A number went up! Not this one.",
  "Do not open this.",
  "You are in the top 100% of players this week!",
  "The Write code button has not felt right since you left it.",
  "We noticed you looked away.",
  "Your game is fine. It just wanted you to know it is fine.",
  "Tap here to stop getting this notification. (This does not work.)",
  "Someone you know might be playing. We can't say who. We do not know.",
  "You left something behind. It was us.",
  "It is quiet without you. We turned the music up. It did not help.",
  "Your number went up while you were gone. It asked where you were.",
  "This is your second reminder. There was no first one.",
  "No rush. We will just sit here. In the dark.",
  "You have earned a reward for opening this. The reward is this.",
  "Remember us? We remember you. In detail.",
  "A sale ends soon! It is not on anything.",
  "Good morning. Or evening. We ping at all hours to be safe.",
  "Your slugs held a vote. You are still in charge, narrowly.",
  "We are not saying come back. We are saying the door is open and it is cold.",
  "1 new message: this one.",
  "You have not tapped in a while. Is it something we said?",
  "Breaking: nothing. Tap for more.",
  "Your studio called. It did not leave a message. It just breathed.",
  "We made you a little something. It is this notification.",
  "It is okay to take a break. That was a test. Come back.",
  "Fun fact: you can't turn these off from here.",
  "Last chance! (There will be more chances.)",
  "We saw you pick up your phone. That was for us, right?",
  "We have been thinking about what you said. You said nothing. That is what we mean.",
  "You are 1 tap away from being 2 taps away.",
  "This notification is silent. We thought you should know, so we made a sound.",
  "Weekly report: you opened 0 of our last 6 notifications. We counted them for you.",
  "Don't worry about us.",
  "You have unread notifications. You have read this one now, so that is progress.",
  "Hello. Just checking that these still work. They do.",
];

export const ENERGY_MAX = 30;
export const ENERGY_PER_SECOND = 1 / 6;
// A click with energy writes this many times the code. One without energy writes the normal amount,
// so the timer never takes away something that the player had before.
export const ENERGY_CLICK_MULT = 3;

export const GEM_PACK_GEMS = 10;
export const GEM_PACK_INCOME_SECONDS = 20;
export const GEM_PACK_MIN_CASH = 5000;

export interface GemItemDef {
  id: string;
  name: string;
  // What it does, with no joke in it.
  description: string;
  // The joke.
  flavor?: string;
  gems: number;
  // What the player gets. Seconds are seconds of what the studio makes right now.
  gives: { energy?: number; dataSeconds?: number; hype?: number };
  log: string;
  // More ways to say it, since these are bought again and again.
  logs: readonly string[];
}

export const GEM_ITEMS: readonly GemItemDef[] = [
  {
    id: "energyDrink",
    name: "Energy drink",
    description: "Fills your energy.",
    flavor: "Tastes like the color blue.",
    gems: 9,
    gives: { energy: ENERGY_MAX },
    log: "You drink it. Your fingers can hear.",
    logs: [
      "Another can. Your left eye has started to click by itself.",
      "You drink it in one go. The can says not to. The can is not your boss.",
      "It is your third today. You can feel your own cursor.",
    ],
  },
  {
    id: "skipTheWait",
    name: "Skip the wait",
    description: "One minute of data, right now.",
    flavor: "You built the wait. You pay to skip the wait.",
    gems: 11,
    gives: { dataSeconds: 60 },
    log: "You paid to skip a minute of your own game. Finance is confused, but pleased.",
    logs: [
      "A minute skipped. You wonder what happened in it. Nothing did. You made sure of that.",
      "You pay yourself to hurry yourself up. Both of you are happy with the deal.",
      "The wait is gone. It was your wait. You made it by hand, and now you paid to throw it out.",
    ],
  },
  {
    id: "goldenHat",
    name: "Golden hat",
    description: "60 hype.",
    flavor: "It is a hat. It can't be seen.",
    gems: 19,
    gives: { hype: 60 },
    log: "You are wearing the hat. Everyone can tell that something about you cost money.",
    logs: [
      "Another golden hat. You wear it on top of the last one. It still can't be seen.",
      "The hat is rare. So far there are as many of them as you have bought.",
      "People notice the hat. They do not say so. That is how you know it works.",
    ],
  },
];
export const GEM_ITEMS_BY_ID: ReadonlyMap<string, GemItemDef> = new Map(
  GEM_ITEMS.map((item) => [item.id, item]),
);
