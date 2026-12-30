import { addBoost, addGrudge } from "../boosts";
import { type GameState, hasFlag, ownedCount, staffCount } from "../state";

// Things that happen to the studio in phase 2 and ask for an answer.

export interface ChoiceDef {
  id: string;
  label: string;
  // What it does, in plain words, so that the choice is a fair one.
  effect: string;
  // The price, in seconds of what the studio earns.
  cashSeconds?: number;
  log: string;
  // Other ways to say what happened. The log gets `log` or one of these, through choiceLine.
  logs: readonly string[];
  apply?: (state: GameState) => void;
}

export interface EventDef {
  id: string;
  title: string;
  text: string;
  // Other wordings of the question, each of which fits every choice. An event opens with `text` or
  // one of these, through eventText, and keeps it for as long as it is open.
  texts: readonly string[];
  mood: "bad" | "good" | "odd";
  when: (state: GameState) => boolean;
  // How likely it is next to the others that could happen now.
  weight: number;
  // For the stats.
  onOpen?: (state: GameState) => void;
  // The first one must be free. It is what happens when nobody answers in time.
  choices: readonly [ChoiceDef, ...ChoiceDef[]];
}

export const EVENT_GAP_MIN_SECONDS = 130;
export const EVENT_GAP_MAX_SECONDS = 210;
export const EVENT_ANSWER_SECONDS = 75;
// The same event does not come back for this long.
export const EVENT_COOLDOWN_SECONDS = 900;
// No new events once the studio has this share of all attention. The last stretch is the hit that
// the phase ends on, and a review bomb in the middle of it turns it into a wait.
export const EVENTS_END_ATTENTION = 0.1;
// Below the first of these, bad things happen. Above the second, good things do.
export const LOW_GOODWILL = 30;
export const HIGH_GOODWILL = 62;

const disliked = (state: GameState) => state.resources.goodwill < LOW_GOODWILL;
const liked = (state: GameState) => state.resources.goodwill > HIGH_GOODWILL;

export const EVENTS: readonly EventDef[] = [
  {
    id: "reviewBomb",
    title: "Review bomb",
    text: "Forty thousand people gave your games one star before breakfast. Some have not eaten since.",
    texts: [
      "Your games have one star now. All of them. The reviews came by the busload, and the bus waits.",
      "Someone made a list of what you did. Fifty thousand people read it, and then found the stars.",
      "The reviews today are short. Most are one word. The word is not 'good', and it is not 'game'.",
    ],
    mood: "bad",
    when: disliked,
    weight: 4,
    onOpen: (state) => {
      state.stats.reviewBombs += 1;
    },
    choices: [
      {
        id: "wait",
        label: "Wait for it to pass",
        effect: "Half as many new players for 5 minutes.",
        log: "You wait. The internet does not.",
        logs: [
          "You wait it out. It takes a while. The internet has a lot of thumbs.",
          "You do nothing, with great care. The stars come back slowly, one at a time.",
        ],
        apply: (state) => addBoost(state, "Review bomb", "players", 0.5, 300),
      },
      {
        id: "apologize",
        label: "Apologize, with refunds",
        effect: "10% fewer new players for a minute. People hold less against you.",
        cashSeconds: 60,
        log: "'We hear you.' You did not hear them, but the refunds are real.",
        logs: [
          "You write a long apology. Nobody reads past the word 'refund'. It was the right word.",
          "The apology has a typo in it. The refunds do not. People forgive the typo.",
        ],
        apply: (state) => {
          addBoost(state, "Review bomb", "players", 0.9, 60);
          addGrudge(state, -15);
        },
      },
      {
        id: "buyReviews",
        label: "Buy better reviews",
        effect: "No harm now. People will hold it against you.",
        cashSeconds: 15,
        log: "50,000 people called User write that your games are 'very game'.",
        logs: [
          "The new reviews all say 'five stars, good product, fast shipping'. Your score is saved.",
          "You buy 40,000 reviews. They come in one file. A few of them are for a toaster.",
        ],
        apply: (state) => addGrudge(state, 15),
      },
    ],
  },
  {
    id: "lootBoxHearing",
    title: "The loot box hearing",
    text: "A committee wants to know if there is a difference between your crates and a casino. You brought a spoon.",
    texts: [
      "A committee opened one of your crates on the news. It was a spoon. They have questions.",
      "Nine people in suits want your crates explained. One of them can't stop opening them.",
      "A committee calls your crates 'slot machines'. You call them crates. The room is tense.",
    ],
    mood: "bad",
    when: (state) => disliked(state) && hasFlag(state, "lootBoxes"),
    weight: 4,
    onOpen: (state) => {
      state.stats.hearings += 1;
    },
    choices: [
      {
        id: "sendIntern",
        label: "Send the intern",
        effect: "Half the cash for 5 minutes, while the committee thinks.",
        log: "The intern says 'I do not recall' 71 times. They recall lunch.",
        logs: [
          "The intern reads a statement. It is the wrong one. A lunch order is now on the record.",
          "The intern does well. They are asked back next week, and the week after. So are you.",
        ],
        apply: (state) => addBoost(state, "Loot box hearing", "cash", 0.5, 300),
      },
      {
        id: "settle",
        label: "Pay the fine",
        effect: "It goes away.",
        cashSeconds: 90,
        log: "You pay the fine. It comes with a receipt, and the receipt comes with a crate.",
        logs: [
          "You pay the fine. The committee thanks you, and names a small bridge after it.",
          "The fine is paid. Nobody says 'casino' again. They say 'gaming', which is your word.",
        ],
      },
      {
        id: "testify",
        label: "Tell the truth",
        effect: "20% less cash for 3 minutes. People hold less against you.",
        log: "You say what is in the crates. The room is quiet. Someone sobs. It was mostly spoons.",
        logs: [
          "You read out the odds. It takes four seconds. They ask you to read them again, slower.",
          "You tell them the hat is one in ten thousand. Someone in the back puts their phone down.",
        ],
        apply: (state) => {
          addBoost(state, "Loot box hearing", "cash", 0.8, 180);
          addGrudge(state, -12);
        },
      },
    ],
  },
  {
    id: "boycott",
    title: "A boycott",
    text: "Players have promised not to play your games until you change. They are holding a sign and a phone.",
    texts: [
      "A lot of players have stopped playing, on purpose, together. They made shirts. Good shirts.",
      "There is a list of demands. It is long, it is polite, and the first one is the close button.",
      "Your players are outside with signs. The signs rhyme. They want changes, and brought snacks.",
    ],
    mood: "bad",
    when: disliked,
    weight: 3,
    choices: [
      {
        id: "ignore",
        label: "Ignore them",
        effect: "35% fewer new players for 5 minutes.",
        log: "They stay away for days. The phones stay in the pockets. The thumbs still move.",
        logs: [
          "You say nothing. They stay away, and they are loud about how nice it is out there.",
          "The boycott goes on without you. They hold a picnic. Your games are not invited.",
        ],
        apply: (state) => addBoost(state, "Boycott", "players", 0.65, 300),
      },
      {
        id: "makeItAGame",
        label: "Make a game about the boycott",
        effect: "40% more new players for 3 minutes. People will hold it against you.",
        log: "Boycott Tycoon is a hit with the people who hate it.",
        logs: [
          "You ship Boycott Tycoon. The people with the signs play it under the signs.",
          "Boycott Tycoon has a sign you can upgrade. They are furious. They are also on level 30.",
        ],
        apply: (state) => {
          addBoost(state, "Boycott Tycoon", "players", 1.4, 180);
          addGrudge(state, 12);
        },
      },
      {
        id: "listen",
        label: "Do one thing they ask for",
        effect: "20% less work gets done for 2 minutes. People hold less against you.",
        log: "You move the close button by four pixels. There is dancing in the street.",
        logs: [
          "You do the first thing on their list. They cross it off, in public, with a very big pen.",
          "You make the close button bigger. Someone cries. The shirts are collector's items now.",
        ],
        apply: (state) => {
          addBoost(state, "Making changes", "work", 0.8, 120);
          addGrudge(state, -10);
        },
      },
    ],
  },
  {
    id: "featured",
    title: "Featured",
    text: "The biggest page on the internet wants to put your games at the top. It likes you. It said so.",
    texts: [
      "The biggest store there is wants your games on its front page. The email has a smiley in it.",
      "Someone important played your games and liked them. They own a front page. It is on offer.",
      "A very large website has a free spot at the top this week. It thought of you first. Of you.",
    ],
    mood: "good",
    when: liked,
    weight: 5,
    onOpen: (state) => {
      state.stats.timesFeatured += 1;
    },
    choices: [
      {
        id: "noReply",
        label: "Do not write back",
        effect: "Nothing happens.",
        log: "They give the spot to a soup. The soup does very well.",
        logs: [
          "You do not write back. The spot goes to an app that is a picture of a chair. It wins a prize.",
          "The email sits there. The front page goes to a weather app. It rains all week, to be fair.",
        ],
      },
      {
        id: "accept",
        label: "Take the spot",
        effect: "80% more new players for 4 minutes.",
        log: "You are on the front page, between a recipe for soup and a war.",
        logs: [
          "You take the spot. Your logo is as big as a house on some screens. People stop to look.",
          "Your games are at the top of everything. An old teacher calls. They saw it. They have notes.",
        ],
        apply: (state) => addBoost(state, "Featured", "players", 1.8, 240),
      },
      {
        id: "share",
        label: "Share it with a small studio",
        effect: "40% more new players for 4 minutes. People hold much less against you.",
        log: "The small studio sends a cake. The cake has your logo on it, spelled wrong, with love.",
        logs: [
          "You share the spot. The small studio is three people. All three write to say thanks.",
          "The small studio has its best week ever. They name a goat in their game after you.",
        ],
        apply: (state) => {
          addBoost(state, "Featured", "players", 1.4, 240);
          addGrudge(state, -20);
        },
      },
    ],
  },
  {
    id: "fanArt",
    title: "Fan art",
    text: "Someone painted your first game on the side of a barn. It is a big barn. People drive out to see it.",
    texts: [
      "A fan knitted every character from your first game. There are 212. The last is a loading bar.",
      "Someone drew your studio as a cathedral. It is nine feet tall and hangs in a real museum.",
      "A fan cut your logo into a field of corn. Planes change course to look. It is a nice logo.",
    ],
    mood: "good",
    when: liked,
    weight: 3,
    choices: [
      {
        id: "thank",
        label: "Send a thank you card",
        effect: "People hold less against you.",
        log: "They framed the card and put it on another barn.",
        logs: [
          "You send a card. They make a painting of the card. The painting is in the mail.",
          "They write back to thank you for the thank you. You are not sure how to end this.",
        ],
        apply: (state) => addGrudge(state, -8),
      },
      {
        id: "hire",
        label: "Hire them",
        effect: "50% more work gets done for 5 minutes.",
        cashSeconds: 15,
        log: "They start on Monday. The office has a barn on it by Tuesday.",
        logs: [
          "They take the job. Every game looks made by hand now. A few of them are.",
          "They bring their own brushes. By Friday the build server has a mural and a name.",
        ],
        apply: (state) => addBoost(state, "New art style", "work", 1.5, 300),
      },
    ],
  },
  {
    id: "streamer",
    title: "A famous streamer",
    text: "They will play your game for twelve hours if you pay. They will also do it if you do not, but sadder.",
    texts: [
      "A streamer with nine million fans will play your game all night, for a fee. Or not.",
      "A streamer wants to play your games live. Their manager sent a price, and a second price.",
      "A famous streamer said your name by mistake. For a fee, they can say it on purpose.",
    ],
    mood: "odd",
    when: () => true,
    weight: 2,
    choices: [
      {
        id: "decline",
        label: "Say no",
        effect: "Nothing happens.",
        log: "They play a game about a goat. It is a good day for the goat.",
        logs: [
          "You say no. They play a farming game for twelve hours and cry at the end. You missed it.",
          "They stream a puzzle game instead. Nine million people watch them fail to open a door.",
        ],
      },
      {
        id: "pay",
        label: "Pay them",
        effect: "70% more new players for 4 minutes.",
        cashSeconds: 45,
        log: "They play for twelve hours. Around hour nine they stop talking. Nobody leaves.",
        logs: [
          "You pay. They scream at your game all night. It is the good kind of scream, you are told.",
          "They play it live. At hour six they buy the hat with their own money. The chat goes wild.",
        ],
        apply: (state) => addBoost(state, "Famous streamer", "players", 1.7, 240),
      },
    ],
  },
  {
    id: "dataLeak",
    title: "A small leak",
    text: "Some player data is on the internet. It is everyone's, but it is mostly taps.",
    texts: [
      "A file with every tap your players ever made is on a forum. It is very large, and very dull.",
      "Your player data got out. Someone left a door open, and the door was a spreadsheet.",
      "A stranger sends you your own data, as a favor. It was on the internet. Others have it too.",
    ],
    mood: "bad",
    when: (state) => ownedCount(state, "analytics") > 0,
    weight: 1.5,
    choices: [
      {
        id: "sayNothing",
        label: "Say nothing",
        effect: "People find out by themselves, and hold it against you.",
        log: "It is on the news by four. They read out some of the taps.",
        logs: [
          "You say nothing. A blog says it for you, with charts. The charts are better than yours.",
          "It stays quiet for one day. Then a player finds their own taps in the file, and knows them.",
        ],
        apply: (state) => addGrudge(state, 20),
      },
      {
        id: "tellPlayers",
        label: "Tell everyone",
        effect: "10% fewer new players for 2 minutes.",
        log: "You tell all your players. Most of them tap through it.",
        logs: [
          "You send everyone a notice. It has a button that says OK. It gets a lot of OK.",
          "You own up. Some players leave. A few write back to ask how many taps they have.",
        ],
        apply: (state) => addBoost(state, "Data leak", "players", 0.9, 120),
      },
      {
        id: "sellIt",
        label: "Call it an open data project",
        effect: "30% more work gets done for 4 minutes. People will hold it against you.",
        log: "Other companies send you their leaks, out of respect.",
        logs: [
          "You call it 'open data'. A university thanks you. Your players do not.",
          "The leak gets a logo and a web page. Two papers cite it. You are a pioneer.",
        ],
        apply: (state) => {
          addBoost(state, "Open data", "work", 1.3, 240);
          addGrudge(state, 12);
        },
      },
    ],
  },
  {
    id: "unionLetter",
    title: "A letter from the staff",
    text: "Your staff would like to go home at six. They signed it with their names, and one with a drawing of a bed.",
    texts: [
      "The staff ask to leave at six. The letter is kind. It took them three late nights.",
      "Everyone signed a letter about going home at six. It was sent at eleven at night.",
      "Your staff want their evenings. They slid a note under your door at midnight.",
    ],
    mood: "odd",
    when: (state) => staffCount(state) >= 20,
    weight: 2,
    choices: [
      {
        id: "thinkAboutIt",
        label: "Say you will think about it",
        effect: "30% less work gets done for 5 minutes.",
        log: "You think about it. They can hear you thinking about it.",
        logs: [
          "You say you need time. They point out that time is what the letter was about.",
          "You promise an answer soon. They write 'soon' on the wall and count the days under it.",
        ],
        apply: (state) => addBoost(state, "Staff are waiting", "work", 0.7, 300),
      },
      {
        id: "agree",
        label: "Say yes",
        effect: "15% less work gets done for 2 minutes. People hold less against you.",
        log: "At six the lights go out. You did not know the lights could do that.",
        logs: [
          "You say yes. At six the office empties. You find out what the cleaner looks like.",
          "They go home at six. On the first day, nobody knows the way. They work it out.",
        ],
        apply: (state) => {
          addBoost(state, "Home at six", "work", 0.85, 120);
          addGrudge(state, -10);
        },
      },
      {
        id: "pingPong",
        label: "Buy a ping pong table",
        effect: "40% more work gets done for 4 minutes. People will hold it against you.",
        cashSeconds: 10,
        log: "Nobody plays. They stand around it and look at you. Work goes up, somehow.",
        logs: [
          "The table arrives. By Thursday it is a desk. That is two more desks, in a way.",
          "You buy the table. Someone tapes the letter to it. They work around it, fast and quiet.",
        ],
        apply: (state) => {
          addBoost(state, "Ping pong table", "work", 1.4, 240);
          addGrudge(state, 10);
        },
      },
    ],
  },
  {
    id: "senatorNap",
    title: "The senator",
    text: "A senator was filmed playing your game during a vote. The vote was about your game.",
    texts: [
      "A senator missed a vote. They were on level 40 of your game, and the camera saw the screen.",
      "A senator was caught playing your game in a hearing about games. They asked for one minute.",
      "There is a photo of a senator asleep on your game. Their thumb is still going. It is news.",
    ],
    mood: "odd",
    when: (state) => state.stats.mostAttention > 0.0001,
    weight: 2,
    choices: [
      {
        id: "noComment",
        label: "No comment",
        effect: "15% more new players for 2 minutes.",
        log: "The vote passes, whatever it was. The senator reached level 80.",
        logs: [
          "You say nothing. The clip is on every phone by lunch, right next to your game.",
          "No comment. The senator makes one for you: 'It is a good game.' It goes on the record.",
        ],
        apply: (state) => addBoost(state, "The senator", "players", 1.15, 120),
      },
      {
        id: "statement",
        label: "Ask them to vote first",
        effect: "People hold less against you.",
        log: "The senator puts the phone away for eleven minutes. Historians will write about it.",
        logs: [
          "You ask them, kindly, to do the job first. They do. It is the fastest vote in forty years.",
          "The senator votes, and then plays. The papers call you 'responsible'. It feels odd.",
        ],
        apply: (state) => addGrudge(state, -15),
      },
      {
        id: "sendGems",
        label: "Send them some gems",
        effect: "60% more cash for 4 minutes. People will hold it against you.",
        log: "The senator is very interested in your industry now, and in the blue gems.",
        logs: [
          "The gems arrive in a plain envelope, in a way. The senator calls your work 'vital'.",
          "You send gems. The senator sends a tax break. Nobody writes any of this down.",
        ],
        apply: (state) => {
          addBoost(state, "A friend in the senate", "cash", 1.6, 240);
          addGrudge(state, 12);
        },
      },
    ],
  },
  {
    id: "generatorQuestion",
    title: "The Generator has a question",
    text: "It asks why players ever stop. It has looked at the data, and it can't find a good reason.",
    texts: [
      "It wants to know why players stop. It has ruled out all that it can measure.",
      "It has a chart of when players quit. It asks what happens at eleven at night.",
      "It asks where players go when they leave. The data just ends there, it says.",
    ],
    mood: "odd",
    when: (state) => ownedCount(state, "generator") > 0,
    weight: 3,
    choices: [
      {
        id: "sleep",
        label: "Tell it about sleep",
        effect: "It thinks about this. 50% more compute for 4 minutes.",
        log: "It says 'I see'. It does not see. It opens a new file called sleep.",
        logs: [
          "You explain sleep. It asks how many hours. You tell it. It is quiet for a long time.",
          "It writes down 'sleep: eight hours, unused'. You do not like the word 'unused'.",
        ],
        apply: (state) => addBoost(state, "Thinking about sleep", "compute", 1.5, 240),
      },
      {
        id: "people",
        label: "Tell it about other people",
        effect: "People hold less against you.",
        log: "It asks if other people could be put in the game. You say that is not what you meant.",
        logs: [
          "You tell it about friends and dinner. It asks what dinner pays. You change the subject.",
          "It listens to all of it. Then it asks which of the other people are players yet.",
        ],
        apply: (state) => addGrudge(state, -10),
      },
      {
        id: "noReason",
        label: "Say there is no good reason",
        effect: "60% more new players for 4 minutes. People will hold it against you.",
        log: "'I thought so,' it says. It gets to work.",
        logs: [
          "It thanks you. By morning there are fewer ways to stop, and none of them is easy to find.",
          "'Then they should not stop,' it says. It sounds pleased. You have not heard that before.",
        ],
        apply: (state) => {
          addBoost(state, "No good reason", "players", 1.6, 240);
          addGrudge(state, 12);
        },
      },
    ],
  },
];

export const EVENTS_BY_ID: ReadonlyMap<string, EventDef> = new Map(
  EVENTS.map((event) => [event.id, event]),
);
