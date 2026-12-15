// Table Talk cards. Original writing. "After Dark" is the mature deck: it is
// off unless the guest turns it on, and hosts can block it for an event.

export interface TalkCard {
  id: string
  deck: string
  text: string
}

export const TALK_DECKS = [
  { id: 'starters', label: 'Starters', blurb: 'Easy openers for new faces', mature: false },
  { id: 'laughs', label: 'Laughs', blurb: 'Funny, silly, a little petty', mature: false },
  { id: 'music', label: 'On the Record', blurb: 'Songs, artists and nights out', mature: false },
  { id: 'deep', label: 'Real Talk', blurb: 'Deeper questions for the crew', mature: false },
  { id: 'couples', label: 'Date Night', blurb: 'For couples and almost couples', mature: false },
  { id: 'afterdark', label: 'After Dark', blurb: 'Grown folks only', mature: true },
] as const

const RAW: Record<string, string[]> = {
  starters: [
    'What is the best thing that happened to you this week?',
    'What is your go to order when you go out?',
    'If you could live in any city for one year, where would you go?',
    'What is a skill you have that would surprise people?',
    'What was your first job, and would you do it again?',
    'What is the best trip you have ever taken?',
    'Who here would you call first in an emergency, and why?',
    'What is something you are looking forward to this year?',
    'What show are you watching right now?',
    'Early bird or night owl, and be honest?',
    'What is the best advice you ever got?',
    'If you had a free Saturday with no plans, what would you do?',
    'What is your hometown known for?',
    'What is a food you could eat every single day?',
  ],
  laughs: [
    'What is the most embarrassing thing you did in school?',
    'What is the worst haircut you ever had?',
    'What is a hill you will die on that does not matter at all?',
    'Who at this table would survive the longest in a scary movie?',
    'What is the pettiest reason you ever stopped talking to someone?',
    'What is the funniest thing you ever believed as a kid?',
    'If your life had a theme song, what would it be?',
    'What is the worst fashion trend you took part in?',
    'Which celebrity would you trust to babysit?',
    'What is the most useless thing you own and refuse to throw away?',
    'What would your autobiography be called?',
    'Who here is most likely to go viral, and for what?',
    'What is the weirdest food combo you secretly love?',
    'What is the biggest lie you told to get out of plans?',
  ],
  music: [
    'What song gets you on the dance floor every single time?',
    'What was the first album you ever bought or downloaded?',
    'Which artist would you pay any amount to see live?',
    'What song takes you straight back to high school?',
    'What is a song you know every word to and are not proud of?',
    'If you could request one song from the DJ right now, what is it?',
    'Who is the most underrated artist of all time?',
    'Old school or new school, and defend your answer?',
    'What song do you play when you need to get your mind right?',
    'What is the best concert you have ever been to?',
    'Which artist would you want to make your wedding playlist?',
    'What is your karaoke song?',
    'What album has no skips for you?',
    'If you could have been in any group, which one?',
  ],
  deep: [
    'What is something you changed your mind about in the last few years?',
    'Who has had the biggest impact on the person you are today?',
    'What does a perfect day look like for you right now?',
    'What is something you are proud of that you do not talk about much?',
    'What would you tell your younger self?',
    'What is a goal you have not told many people about?',
    'What does success mean to you?',
    'What is one thing you wish people understood about you?',
    'What tradition do you want to keep going in your family?',
    'When do you feel most like yourself?',
    'What is a lesson you had to learn the hard way?',
    'Who do you need to call more often?',
    'What are you most grateful for right now?',
    'What would you do if you knew you could not fail?',
  ],
  couples: [
    'What was your first impression of your partner?',
    'What is your favorite memory together so far?',
    'What is one thing your partner does that always makes you smile?',
    'What would your dream date night look like?',
    'Who said I love you first, and how did it happen?',
    'What song reminds you of your partner?',
    'What is something new you want to try together?',
    'What is the best gift you have ever gotten from your partner?',
    'Where do you see yourselves in five years?',
    'What is one habit of theirs you secretly love?',
    'If you two had a reality show, what would it be called?',
    'What is the sweetest thing your partner has done for you?',
  ],
  afterdark: [
    'What is the boldest move you ever made on a crush?',
    'What is your biggest turn on that is not physical?',
    'What is the most spontaneous thing you have done for love?',
    'What is the worst date you have ever been on?',
    'What is your best pick up line, and has it ever worked?',
    'What song sets the mood for you?',
    'Have you ever had a crush on a friend\'s ex? No names needed.',
    'What is the most romantic place you have ever been?',
    'What is the first thing you notice when someone walks in the room?',
    'What is a red flag that you have ignored before?',
    'What is the longest you have gone without texting someone back on purpose?',
    'Would you rather have a love that is calm or a love that is wild?',
  ],
}

export const TALK_CARDS: TalkCard[] = Object.entries(RAW).flatMap(([deck, list]) =>
  list.map((text, i) => ({ id: `${deck}-${i + 1}`, deck, text })),
)
