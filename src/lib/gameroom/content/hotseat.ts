// The Hot Seat: one player answers rapid questions on a timer while the table
// reads them out. Original writing. "After Dark" is the mature deck.

export interface HotCard {
  id: string
  deck: string
  text: string
}

export const HOT_DECKS = [
  { id: 'quick', label: 'Quick Fire', blurb: 'Easy, fast, no thinking', mature: false },
  { id: 'personal', label: 'Spill It', blurb: 'A little more personal', mature: false },
  { id: 'music', label: 'Music Head', blurb: 'Songs, artists and shows', mature: false },
  { id: 'throwback', label: 'Throwback', blurb: 'Growing up and the old days', mature: false },
  { id: 'afterdark', label: 'After Dark', blurb: 'Grown folks only', mature: true },
] as const

const RAW: Record<string, string[]> = {
  quick: [
    'Name your go to karaoke song.',
    'What is your favorite snack right now?',
    'Name a city you want to visit.',
    'What is the last thing you bought?',
    'Name your favorite holiday.',
    'Coffee or tea?',
    'What is your favorite color to wear out?',
    'Name a movie you can watch over and over.',
    'What is your dream car?',
    'Name a food you will never eat.',
    'What is your favorite day of the week?',
    'Beach or mountains?',
    'Name the best cookout side dish.',
    'What app do you open first in the morning?',
    'What is your signature dance move?',
    'Name a talent you wish you had.',
  ],
  personal: [
    'What is something you are proud of this year?',
    'Who in your life makes you laugh the hardest?',
    'What is the last thing that made you cry?',
    'What is a habit you are trying to break?',
    'What would your friends say is your worst trait?',
    'What is the best advice anyone ever gave you?',
    'What is the most spontaneous thing you have done?',
    'What job would you quit your job for?',
    'What is a secret talent nobody here knows about?',
    'Who was your first celebrity crush?',
    'What do you spend too much money on?',
    'What is the pettiest thing you have ever done?',
    'What is the worst gift you ever got?',
    'What would you do with a free day and no phone?',
    'What is one thing you would change about your town?',
    'Who here would you trust with your phone unlocked?',
  ],
  music: [
    'Name an album you know every word to.',
    'What song gets you on the dance floor every time?',
    'Who is the best live performer you have seen?',
    'Name a song that takes you back to high school.',
    'What artist would you love to have dinner with?',
    'What song would play when you walk into a room?',
    'Name a guilty pleasure song.',
    'What was the first concert you went to?',
    'What song would you pick for a first dance?',
    'Name a song you skip every single time.',
    'Who is the most underrated artist right now?',
    'What decade had the best music?',
    'What song do you play when you are in your feelings?',
    'Name the best song for a road trip.',
  ],
  throwback: [
    'What was your favorite cartoon growing up?',
    'What was the first phone you ever had?',
    'What was your favorite candy as a kid?',
    'Who was your best friend in elementary school?',
    'What toy did you beg for and never get?',
    'What was the best birthday party you ever had?',
    'What did you want to be when you grew up?',
    'What was your most embarrassing outfit?',
    'What was the first video game you played?',
    'What did you get in trouble for the most?',
    'What was the best summer of your life?',
    'What show did your family watch together?',
    'What was your first screen name or username?',
    'What is a dance you learned at a school party?',
  ],
  afterdark: [
    'What is the boldest move you have made on a crush?',
    'What is the worst date you have ever been on?',
    'What is your biggest turn off?',
    'What is the most romantic thing someone did for you?',
    'Who here would you trust to set you up on a date?',
    'What is your go to flirting move?',
    'What is the longest you have gone without texting back on purpose?',
    'Have you ever had a crush on a friend? Keep it vague if you have to.',
    'What is a dealbreaker that most people would think is small?',
    'What is the best pickup line that actually worked on you?',
    'What is the most you have ever spent on a date?',
    'What is your love language?',
  ],
}

export const HOT_CARDS: HotCard[] = Object.entries(RAW).flatMap(([deck, list]) =>
  list.map((text, i) => ({ id: `${deck}-${i + 1}`, deck, text }))
)
