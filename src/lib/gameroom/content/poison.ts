// Pick Your Poison: two choices, everybody picks one, then the table sees the
// split. Original writing. "After Dark" is the mature deck, gated the same way
// as Table Talk (guest confirms 21+, and hosts can block it for an event).

export interface PoisonCard {
  id: string
  deck: string
  a: string
  b: string
}

export const POISON_DECKS = [
  { id: 'everyday', label: 'Everyday', blurb: 'Small choices, big arguments', mature: false },
  { id: 'food', label: 'Plate Up', blurb: 'Food and drink debates', mature: false },
  { id: 'music', label: 'On the Record', blurb: 'Songs, shows and nights out', mature: false },
  { id: 'wild', label: 'Wild Card', blurb: 'Strange powers and silly problems', mature: false },
  { id: 'love', label: 'Date Night', blurb: 'Love, dating and the group chat', mature: false },
  { id: 'afterdark', label: 'After Dark', blurb: 'Grown folks only', mature: true },
] as const

const RAW: Record<string, [string, string][]> = {
  everyday: [
    ['Always be 10 minutes late', 'Always be 30 minutes early'],
    ['Never use a phone charger again', 'Never use Wi Fi again'],
    ['Have a free car for life', 'Have free rent for five years'],
    ['Work four long days a week', 'Work five short days a week'],
    ['Lose your keys once a week', 'Lose your phone once a month'],
    ['Only wear sneakers forever', 'Only wear dress shoes forever'],
    ['Have the perfect parking spot every time', 'Never wait in a line again'],
    ['Give up social media for a year', 'Give up takeout for a year'],
    ['Know every language', 'Play every instrument'],
    ['Live in the city with no car', 'Live in the country with a great car'],
    ['Always have to say what you are thinking', 'Never be able to speak first'],
    ['Have a personal chef', 'Have a personal driver'],
  ],
  food: [
    ['Wings forever', 'Pizza forever'],
    ['Never eat cheese again', 'Never eat bread again'],
    ['Breakfast for every meal', 'Dinner for every meal'],
    ['Only sweet snacks', 'Only salty snacks'],
    ['Mac and cheese from a box', 'Mac and cheese at the cookout'],
    ['Give up hot sauce', 'Give up ranch'],
    ['Cook every meal yourself', 'Eat out every single meal'],
    ['Pancakes', 'Waffles'],
    ['Lemonade', 'Sweet tea'],
    ['Only eat with chopsticks', 'Only eat with your hands'],
    ['Seafood boil', 'Barbecue plate'],
    ['Never have dessert again', 'Never have a soda again'],
  ],
  music: [
    ['Front row at any concert', 'Backstage pass with no view'],
    ['Only listen to old school forever', 'Only listen to new music forever'],
    ['Be a famous singer', 'Be a famous producer'],
    ['Control the aux at every party', 'Pick every restaurant for a year'],
    ['A day party', 'A night party'],
    ['Lose the ability to dance', 'Lose the ability to sing along'],
    ['One perfect album', 'Ten pretty good albums'],
    ['Always be the DJ', 'Always be on the dance floor'],
    ['Festival in the sun', 'Small club show'],
    ['Karaoke in front of everyone', 'Dance battle in front of everyone'],
    ['Only slow songs at your wedding', 'Only line dances at your wedding'],
    ['Hear your favorite song every hour', 'Never hear it again'],
  ],
  wild: [
    ['Be able to fly', 'Be invisible whenever you want'],
    ['Talk to animals', 'Read minds, with no off switch'],
    ['Teleport but only to places you have been', 'Time travel but only to the past'],
    ['Always know when someone is lying', 'Always get away with lying'],
    ['Have a rewind button for your life', 'Have a pause button for your life'],
    ['Be ten years older', 'Be ten years younger'],
    ['Fight one horse sized duck', 'Fight a hundred duck sized horses'],
    ['Sneeze glitter', 'Cough confetti'],
    ['Have a theme song play when you walk in', 'Have a laugh track after everything you say'],
    ['Live without music', 'Live without movies'],
    ['Be the funniest person in the room', 'Be the smartest person in the room'],
    ['Never feel cold again', 'Never feel tired again'],
  ],
  love: [
    ['Your partner reads your texts', 'Your partner reads your search history'],
    ['A great first date', 'A great first kiss'],
    ['Date someone who cannot cook', 'Date someone who cannot dance'],
    ['Plan every date', 'Never plan a date'],
    ['Meet through friends', 'Meet out at a party'],
    ['A big wedding', 'A small trip just the two of you'],
    ['They are always early', 'They are always late'],
    ['Breakfast in bed', 'Dinner out on the town'],
    ['Matching outfits for the photo', 'Matching tattoos'],
    ['Your ex at your wedding', 'Your boss at your wedding'],
    ['Long phone calls', 'Long text threads'],
    ['Love at first sight', 'Best friends first'],
  ],
  afterdark: [
    ['Kiss on the first date', 'Wait until the third date'],
    ['Your date shows up overdressed', 'Your date shows up underdressed'],
    ['Slide into the DMs', 'Get their number in person'],
    ['A partner who is great with words', 'A partner who is great with actions'],
    ['Jealous partner', 'Partner who never gets jealous'],
    ['Tell your crush tonight', 'Never tell them at all'],
    ['Read your old love letters out loud', 'Show your old dating profile'],
    ['Lights on', 'Lights off'],
    ['Date the bartender', 'Date the DJ'],
    ['Go home with a story', 'Go home early with your dignity'],
  ],
}

export const POISON_CARDS: PoisonCard[] = Object.entries(RAW).flatMap(([deck, list]) =>
  list.map(([a, b], i) => ({ id: `${deck}-${i + 1}`, deck, a, b }))
)
