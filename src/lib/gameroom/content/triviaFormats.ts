// Special trivia formats. Original writing: factual clues, common sayings
// (no song lyrics, no catchphrases from shows). The right choice is written
// first; the game shuffles choices for play (Before or After keeps its order).

import type { Difficulty, TriviaQuestion } from './trivia.ts'

/** Who Am I: [answer, decoys, clues from hardest to easiest, difficulty] */
const WHO: [string, string[], string[], Difficulty?][] = [
  ['Harriet Tubman', ['Sojourner Truth', 'Ida B. Wells', 'Mary McLeod Bethune'], [
    'I was born enslaved in Maryland.', 'I escaped to freedom in 1849.', 'I went back again and again to guide others north.', 'People called me Moses of the Underground Railroad.']],
  ['Michael Jordan', ['Scottie Pippen', 'Magic Johnson', 'Kobe Bryant'], [
    'I played college ball at North Carolina.', 'I took a break to play minor league baseball.', 'I won six NBA titles in Chicago.', 'My shoes carry the Jumpman logo.'], 'e'],
  ['Oprah Winfrey', ['Gayle King', 'Whoopi Goldberg', 'Tyra Banks'], [
    'I was born in rural Mississippi.', 'I acted in the 1985 film "The Color Purple".', 'My talk show ran out of Chicago for 25 years.', 'I launched my own network, OWN.'], 'e'],
  ['Barack Obama', ['Cory Booker', 'Deval Patrick', 'Eric Holder'], [
    'I was born in Hawaii.', 'I taught constitutional law in Chicago.', 'I served as a U.S. senator from Illinois.', 'I was the 44th president of the United States.'], 'e'],
  ['Beyonce', ['Kelly Rowland', 'Solange', 'Ciara'], [
    'I grew up in Houston.', 'I started out in a famous girl group.', 'My first solo album was "Dangerously in Love".', 'My fans call themselves the BeyHive.'], 'e'],
  ['Tupac Shakur', ['The Notorious B.I.G.', 'Nas', 'DMX'], [
    'I studied at the Baltimore School for the Arts.', 'My mother, Afeni, was a Black Panther.', 'I starred in "Juice" and "Poetic Justice".', 'My 1996 double album was "All Eyez on Me".']],
  ['Serena Williams', ['Venus Williams', 'Coco Gauff', 'Naomi Osaka'], [
    'I learned the game on public courts in Compton.', 'I won Olympic doubles gold with my sister.', 'I won 23 Grand Slam singles titles.', 'My big sister is Venus.']],
  ['Martin Luther King Jr.', ['Malcolm X', 'John Lewis', 'Medgar Evers'], [
    'I was born in Atlanta in 1929.', 'I graduated from Morehouse College.', 'I helped lead the Montgomery bus boycott.', 'I gave the "I Have a Dream" speech in 1963.'], 'e'],
  ['Rihanna', ['Nicki Minaj', 'Cardi B', 'Doja Cat'], [
    'I grew up in Barbados.', 'I founded the brand Fenty Beauty.', 'I headlined the Super Bowl halftime show in 2023.', 'My fans are called the Navy.']],
  ['Will Smith', ['Martin Lawrence', 'Jamie Foxx', 'Eddie Murphy'], [
    'I grew up in West Philadelphia.', 'I won the first rap Grammy with DJ Jazzy Jeff.', 'I starred in "Men in Black".', 'I played the Fresh Prince of Bel Air.'], 'e'],
  ['Maya Angelou', ['Toni Morrison', 'Zora Neale Hurston', 'Alice Walker'], [
    'I was born in St. Louis.', 'I once worked as a streetcar conductor in San Francisco.', 'I read a poem at the 1993 presidential inauguration.', 'I wrote "I Know Why the Caged Bird Sings".'], 'h'],
  ['Kendrick Lamar', ['J. Cole', 'Schoolboy Q', 'The Game'], [
    'I grew up in Compton.', 'I won a Pulitzer Prize for an album.', 'I headlined the Super Bowl halftime show in 2025.', 'One of my albums is "good kid, m.A.A.d city".']],
  ['Denzel Washington', ['Samuel L. Jackson', 'Morgan Freeman', 'Laurence Fishburne'], [
    'I grew up in Mount Vernon, New York.', 'I won my first Oscar for the Civil War film "Glory".', 'I played Malcolm X for Spike Lee.', 'I won Best Actor for "Training Day".']],
  ['Muhammad Ali', ['Joe Frazier', 'George Foreman', 'Sugar Ray Leonard'], [
    'I was born in Louisville, Kentucky.', 'I won Olympic gold in 1960.', 'I fought the Rumble in the Jungle.', 'I was born Cassius Clay.'], 'e'],
  ['Missy Elliott', ['Lil Kim', 'Eve', 'Da Brat'], [
    'I grew up in Portsmouth, Virginia.', 'I made many of my hits with producer Timbaland.', 'I was the first woman rapper in the Rock and Roll Hall of Fame.', 'My debut album was "Supa Dupa Fly".'], 'h'],
  ['Simone Biles', ['Gabby Douglas', 'Dominique Dawes', 'Sha\'Carri Richardson'], [
    'I was raised in Spring, Texas.', 'Several gymnastics skills are named after me.', 'I won four golds at the 2016 Olympics.', 'Many call me the greatest gymnast of all time.']],
  ['Prince', ['Rick James', 'Morris Day', 'Michael Jackson'], [
    'I came from Minneapolis.', 'I played nearly every instrument on my early albums.', 'For years I went by a symbol instead of my name.', 'I starred in "Purple Rain".']],
  ['Issa Rae', ['Quinta Brunson', 'Lena Waithe', 'Yvonne Orji'], [
    'I studied at Stanford.', 'I started out with the web series "Awkward Black Girl".', 'I created and starred in HBO\'s "Insecure".', 'I played Issa Dee on TV.']],
]

/** Before or After: [question, answer is "Before", why, difficulty] */
const BA: [string, boolean, string, Difficulty?][] = [
  ['Did the first iPhone come out before or after YouTube launched?', false, 'YouTube launched in 2005. The iPhone arrived in 2007.', 'e'],
  ['Did Michael Jackson\'s "Thriller" album come out before or after MTV launched?', false, 'MTV launched in 1981. "Thriller" came out in 1982.'],
  ['Was Facebook founded before or after MySpace launched?', false, 'MySpace launched in 2003. Facebook followed in 2004.'],
  ['Was Barack Obama first elected before or after Twitter launched?', false, 'Twitter launched in 2006. Obama was elected in 2008.'],
  ['Did Jackie Robinson play his first MLB game before or after the Brown v. Board of Education ruling?', true, 'Robinson debuted in 1947. Brown v. Board came in 1954.'],
  ['Was Rosa Parks arrested before or after the Brown v. Board of Education ruling?', false, 'Brown v. Board came in 1954. Parks was arrested in December 1955.', 'h'],
  ['Was DJ Kool Herc\'s famous Sedgwick Avenue party before or after the first moon landing?', false, 'The moon landing was 1969. The party was 1973.'],
  ['Did "Rapper\'s Delight" come out before or after "Soul Train" went national?', false, '"Soul Train" went national in 1971. "Rapper\'s Delight" came in 1979.'],
  ['Did Instagram launch before or after Snapchat?', true, 'Instagram launched in 2010. Snapchat followed in 2011.'],
  ['Did "The Fresh Prince of Bel Air" premiere before or after "Martin"?', true, '"Fresh Prince" premiered in 1990. "Martin" started in 1992.', 'e'],
  ['Did "Living Single" premiere before or after "Friends"?', true, '"Living Single" started in 1993, a year before "Friends" in 1994.'],
  ['Did "Space Jam" come out before or after Michael Jordan\'s first retirement?', false, 'Jordan first retired in 1993. "Space Jam" came out in 1996.', 'e'],
  ['Did Netflix start streaming before or after YouTube launched?', false, 'YouTube launched in 2005. Netflix started streaming in 2007.'],
  ['Was Google founded before or after Amazon?', false, 'Amazon was founded in 1994. Google came in 1998.', 'h'],
  ['Did "Black Panther" hit theaters before or after "Get Out"?', false, '"Get Out" came out in 2017. "Black Panther" followed in 2018.'],
  ['Did the first PlayStation launch before or after the Nintendo 64?', true, 'The PlayStation launched in 1994 in Japan and 1995 in the U.S. The Nintendo 64 came in 1996.', 'h'],
  ['Did Juneteenth become a federal holiday before or after Kamala Harris became Vice President?', false, 'Harris took office in January 2021. Juneteenth became a federal holiday that June.', 'h'],
  ['Was the Voting Rights Act signed before or after the Civil Rights Act?', false, 'The Civil Rights Act was signed in 1964. The Voting Rights Act followed in 1965.', 'h'],
  ['Did Tiger Woods win his first Masters before or after Serena Williams won her first Grand Slam?', true, 'Tiger won the Masters in 1997. Serena won the U.S. Open in 1999.', 'h'],
  ['Was LeBron James drafted before or after Kobe Bryant won his first title?', false, 'Kobe won his first title in 2000. LeBron was drafted in 2003.'],
  ['Did Usher\'s "Confessions" come out before or after the first iPhone?', true, '"Confessions" came out in 2004. The iPhone arrived in 2007.'],
  ['Was Motown founded before or after Stax Records?', false, 'Stax started in 1957. Motown followed in 1959.', 'h'],
  ['Did Fortnite Battle Royale launch before or after Minecraft\'s full release?', false, 'Minecraft fully released in 2011. Fortnite Battle Royale came in 2017.'],
  ['Was Kwanzaa first celebrated before or after the "I Have a Dream" speech?', false, 'The speech was in 1963. Kwanzaa was first celebrated in 1966.'],
  ['Did Pokemon Red and Blue reach the U.S. before or after the Tamagotchi?', false, 'Tamagotchi reached the U.S. in 1997. Pokemon Red and Blue followed in 1998.', 'h'],
]

/** One Doesn't Belong: [question, odd one out, the other three, why, difficulty] */
const ODD: [string, string, string[], string, Difficulty?][] = [
  ['Which group is not from the South?', 'Wu Tang Clan', ['Outkast', 'UGK', 'Goodie Mob'], 'Wu Tang Clan is from Staten Island. The others are Southern groups.'],
  ['Which school is not an HBCU?', 'Duke', ['Spelman', 'Morehouse', 'Howard'], 'Spelman, Morehouse and Howard are historically Black colleges.', 'e'],
  ['Which one is not part of the Divine Nine?', 'Sigma Chi', ['Alpha Phi Alpha', 'Delta Sigma Theta', 'Omega Psi Phi'], 'The Divine Nine are historically Black Greek letter organizations. Sigma Chi is not one of them.'],
  ['Which show did not center on a Black cast?', 'Friends', ['Martin', 'Living Single', 'Moesha'], 'Martin, Living Single and Moesha all centered on Black casts.', 'e'],
  ['Which one is not a planet anymore?', 'Pluto', ['Jupiter', 'Saturn', 'Neptune'], 'Pluto was reclassified as a dwarf planet in 2006.', 'e'],
  ['Which team is not an NBA team?', 'Dallas Cowboys', ['Chicago Bulls', 'Detroit Pistons', 'Los Angeles Lakers'], 'The Cowboys play in the NFL.', 'e'],
  ['Which singer was never one of The Supremes?', 'Gladys Knight', ['Diana Ross', 'Mary Wilson', 'Florence Ballard'], 'Gladys Knight led Gladys Knight and the Pips.', 'h'],
  ['Who was not in TLC?', 'Pepa', ['T Boz', 'Left Eye', 'Chilli'], 'Pepa is half of Salt N Pepa.'],
  ['Who was never in Destiny\'s Child?', 'Ciara', ['Beyonce', 'Kelly Rowland', 'Michelle Williams'], 'Ciara has always been a solo artist.', 'e'],
  ['Which one is not a social app?', 'Excel', ['Snapchat', 'Instagram', 'TikTok'], 'Excel is a spreadsheet program.', 'e'],
  ['Which one is not a video game system?', 'Walkman', ['Game Boy', 'PlayStation', 'Xbox'], 'The Walkman was a portable music player.', 'e'],
  ['Who was not a member of N.W.A?', 'Snoop Dogg', ['Ice Cube', 'Dr. Dre', 'Eazy E'], 'Snoop came up later, with Dr. Dre on Death Row.'],
  ['Which city is not in North Carolina?', 'Atlanta', ['Raleigh', 'Charlotte', 'Durham'], 'Atlanta is in Georgia.', 'e'],
  ['Which actor has not won the Oscar for Best Actor?', 'Morgan Freeman', ['Denzel Washington', 'Jamie Foxx', 'Forest Whitaker'], 'Morgan Freeman won Best Supporting Actor. The others won Best Actor.', 'h'],
  ['Which one is not a card game?', 'Dominoes', ['Spades', 'Bid Whist', 'Tonk'], 'Dominoes is played with tiles, not cards.', 'e'],
  ['Who is not known as a film director?', 'Quincy Jones', ['Spike Lee', 'John Singleton', 'Ava DuVernay'], 'Quincy Jones is a music legend who produced films but did not direct them.'],
  ['Which site or app is still running today?', 'YouTube', ['Vine', 'Google+', 'AIM'], 'Vine, Google+ and AIM were all shut down.'],
  ['Which place is not a New York City borough?', 'Newark', ['The Bronx', 'Brooklyn', 'Queens'], 'Newark is in New Jersey.', 'e'],
  ['Which artist is not from Houston?', 'Ludacris', ['Beyonce', 'Megan Thee Stallion', 'Travis Scott'], 'Ludacris made his name in Atlanta.'],
  ['Which one is not a Motown act?', 'Earth, Wind and Fire', ['The Temptations', 'The Supremes', 'The Jackson 5'], 'Earth, Wind and Fire recorded for Columbia, not Motown.', 'h'],
  ['Which one is not a dance?', 'The Razr', ['The Wop', 'The Running Man', 'The Cabbage Patch'], 'The Razr was a Motorola flip phone.'],
]

/** Finish the Phrase: [start (with ___), ending, decoys, difficulty] */
const PHRASE: [string, string, string[], Difficulty?][] = [
  ['Don\'t count your chickens before they ___', 'hatch', ['lay', 'cross the road', 'grow'], 'e'],
  ['A closed mouth don\'t get ___', 'fed', ['heard', 'kissed', 'paid']],
  ['What goes around ___', 'comes around', ['stays around', 'goes down', 'keeps going'], 'e'],
  ['You can lead a horse to water, but you can\'t ___', 'make it drink', ['make it swim', 'make it stay', 'make it think'], 'e'],
  ['Every shut eye ain\'t ___', 'sleep', ['closed', 'tired', 'resting']],
  ['Every goodbye ain\'t ___', 'gone', ['forever', 'sad', 'the end'], 'h'],
  ['If it ain\'t broke, don\'t ___', 'fix it', ['touch it', 'sell it', 'buy it'], 'e'],
  ['Don\'t put all your eggs in ___', 'one basket', ['one pan', 'one carton', 'the fridge'], 'e'],
  ['The early bird gets ___', 'the worm', ['the seed', 'the nest', 'the best seat'], 'e'],
  ['Actions speak louder than ___', 'words', ['music', 'thoughts', 'promises'], 'e'],
  ['Game recognize ___', 'game', ['talent', 'the truth', 'a player']],
  ['Fake it till you ___', 'make it', ['break it', 'shake it', 'take it'], 'e'],
  ['Keep your friends close and your enemies ___', 'closer', ['far away', 'guessing', 'watching']],
  ['Hard head makes a soft ___', 'behind', ['heart', 'pillow', 'landing'], 'h'],
  ['Better late than ___', 'never', ['sorry', 'early', 'absent'], 'e'],
  ['Stay out of grown folks\' ___', 'business', ['kitchen', 'conversation', 'car']],
  ['Don\'t make me turn this car ___', 'around', ['off', 'over', 'left'], 'e'],
  ['We got food at ___', 'home', ['Grandma\'s', 'church', 'the house next door'], 'e'],
  ['Close the door. Were you raised in a ___', 'barn', ['tent', 'cave', 'field']],
  ['Money doesn\'t grow on ___', 'trees', ['vines', 'bushes', 'farms'], 'e'],
  ['Where there\'s smoke, there\'s ___', 'fire', ['a grill', 'a cookout', 'trouble']],
  ['Don\'t bite the hand that ___', 'feeds you', ['holds you', 'helps you', 'pays you']],
  ['Talk is ___', 'cheap', ['free', 'easy', 'loud'], 'e'],
  ['Water under the ___', 'bridge', ['boat', 'door', 'table']],
  ['Cut from the same ___', 'cloth', ['wood', 'stone', 'paper']],
  ['Don\'t throw stones if you live in a ___', 'glass house', ['brick house', 'big house', 'tiny house']],
  ['The squeaky wheel gets ___', 'the grease', ['replaced', 'the attention', 'fixed first'], 'h'],
  ['You made your bed, now ___', 'lie in it', ['make it again', 'sleep tight', 'clean it up']],
]

export const FORMAT_QUESTIONS: TriviaQuestion[] = [
  ...WHO.map(([answer, decoys, clues, diff], i) => ({
    id: `whoami-${i + 1}`, cat: 'whoami', kind: 'clues' as const, q: 'Who am I?', choices: [answer, ...decoys], a: 0, diff: diff || 'm', clues,
  })),
  ...BA.map(([q, before, why, diff], i) => ({
    id: `beforeafter-${i + 1}`, cat: 'beforeafter', kind: 'pair' as const, q, choices: ['Before', 'After'], a: before ? 0 : 1, diff: diff || 'm', why,
  })),
  ...ODD.map(([q, odd, rest, why, diff], i) => ({
    id: `odd-${i + 1}`, cat: 'odd', kind: 'choice' as const, q, choices: [odd, ...rest], a: 0, diff: diff || 'm', why,
  })),
  ...PHRASE.map(([q, end, decoys, diff], i) => ({
    id: `phrase-${i + 1}`, cat: 'phrase', kind: 'choice' as const, q: `Finish the phrase: "${q}"`, choices: [end, ...decoys], a: 0, diff: diff || 'm',
  })),
]
