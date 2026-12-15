// Cap or Facts statements. Original writing. `fact` is true when the
// statement is Facts; `why` is the one line shown after the answer.

export interface CapFactsItem {
  id: string
  s: string
  fact: boolean
  why: string
}

type Raw = [string, boolean, string]

const RAW: Raw[] = [
  ['Sealed honey can stay edible for thousands of years.', true, 'Archaeologists have found honey in ancient Egyptian tombs that was still edible.'],
  ['You can see the Great Wall of China from space with the naked eye.', false, 'It is long but very narrow. Astronauts say you cannot pick it out unaided.'],
  ['An octopus has three hearts.', true, 'Two pump blood through the gills and one pumps it to the rest of the body.'],
  ['Bananas are berries.', true, 'Botanically, a banana counts as a berry.'],
  ['Strawberries are berries.', false, 'Botanically they are not. Their seeds sit on the outside.'],
  ['A group of flamingos is called a flamboyance.', true, 'Yes, that is the actual name.'],
  ['Lightning never strikes the same place twice.', false, 'Tall buildings get hit over and over. The Empire State Building takes about 20 strikes a year.'],
  ['Goldfish only have a three second memory.', false, 'Studies show goldfish can remember things for months.'],
  ['Venus is the hottest planet in our solar system.', true, 'Its thick atmosphere traps heat, so it is hotter than Mercury.'],
  ['Humans only use 10 percent of their brains.', false, 'Brain scans show activity all over the brain.'],
  ['Sharks have been around longer than trees.', true, 'Sharks go back about 450 million years. Trees showed up around 385 million years ago.'],
  ['The Eiffel Tower gets a little taller in summer.', true, 'The iron expands in the heat and can grow about 15 centimeters.'],
  ['Bulls charge because the color red makes them angry.', false, 'Bulls do not see red well. They react to the movement of the cape.'],
  ['The first Grammy for a rap performance was handed out in 1989.', true, 'DJ Jazzy Jeff and The Fresh Prince won it for "Parents Just Don\'t Understand".'],
  ['Dolly Parton wrote and first recorded "I Will Always Love You".', true, 'She released it in 1974, years before Whitney Houston\'s version.'],
  ['Prince\'s real first name was Prince.', true, 'He was born Prince Rogers Nelson.'],
  ['Snoop Dogg\'s debut album is "Doggystyle".', true, 'It came out in 1993 on Death Row Records.'],
  ['Tupac and The Notorious B.I.G. were in the same group.', false, 'They were solo artists on rival labels.'],
  ['The NBA added the three point line in 1979.', true, 'It started with the 1979 to 1980 season.'],
  ['A marathon is about 26.2 miles.', true, 'The official distance is 42.195 kilometers.'],
  ['Mount Everest is the tallest mountain on Earth measured from base to peak.', false, 'Mauna Kea in Hawaii is taller from base to peak. Everest has the highest summit above sea level.'],
  ['Spiders are insects.', false, 'Spiders are arachnids. They have eight legs, insects have six.'],
  ['Coffee beans are seeds.', true, 'They are the seeds of the coffee cherry.'],
  ['Peanuts are nuts.', false, 'Peanuts are legumes, like beans and peas.'],
  ['Fingernails grow faster than toenails.', true, 'Fingernails grow roughly two to three times faster.'],
  ['The Statue of Liberty was a gift from France.', true, 'It was dedicated in 1886.'],
  ['Water boils at a lower temperature high in the mountains.', true, 'Lower air pressure means water boils sooner.'],
  ['Ostriches bury their heads in the sand when scared.', false, 'They lower their heads to tend their nests, which can look that way from far off.'],
  ['Juneteenth became a federal holiday in 2021.', true, 'It was signed into law in June 2021.'],
  ['Alaska is the largest U.S. state by area.', true, 'It is more than twice the size of Texas.'],
  ['Glass is a very slow moving liquid.', false, 'Glass is a solid. Old windows are uneven because of how they were made.'],
  ['Dogs only see in black and white.', false, 'Dogs see color, mostly blues and yellows.'],
  ['Chameleons change color mainly to blend in.', false, 'They mostly change color to signal mood and control body temperature.'],
  ['The first Super Bowl was played in 1967.', true, 'The Green Bay Packers beat the Kansas City Chiefs.'],
  ['Bats are blind.', false, 'Bats can see. Many also use echolocation to hunt in the dark.'],
  ['Toilets flush the other way in the Southern Hemisphere because of Earth\'s spin.', false, 'The bowl\'s shape decides the swirl. The effect of Earth\'s spin is far too small.'],
  ['Antarctica is a desert.', true, 'It gets very little precipitation, so it counts as the largest desert on Earth.'],
  ['Pluto is still officially a planet.', false, 'It was reclassified as a dwarf planet in 2006.'],
  ['Tomatoes are a fruit.', true, 'Botanically they are fruit, even though we cook them like vegetables.'],
  ['Vinyl records outsold CDs in the United States in 2022.', true, 'It was the first time since 1987 that vinyl outsold CDs by units.'],
  ['"Soul Train" first aired nationally in the 1970s.', true, 'It went national in 1971.'],
  ['Lauryn Hill won the Grammy for Album of the Year.', true, 'She won for "The Miseducation of Lauryn Hill" in 1999.'],
  ['The Harlem Globetrotters were founded in Harlem.', false, 'They started in Chicago in the 1920s.'],
  ['Kendrick Lamar is from Compton, California.', true, 'Compton shows up all through his music.'],
  ['A day on Venus is longer than its year.', true, 'Venus spins so slowly that one rotation takes longer than one trip around the Sun.'],
  ['Eating carrots gives you night vision.', false, 'Carrots are good for your eyes, but the night vision story was World War II propaganda.'],
  ['Michael Jackson\'s "Thriller" is often called the best selling album of all time.', true, 'Estimates put its sales over 70 million copies worldwide.'],
  ['The fortune cookie was invented in China.', false, 'Fortune cookies as we know them were popularized in California.'],
]

export const CAP_FACTS: CapFactsItem[] = RAW.map(([s, fact, why], i) => ({ id: `cf-${i + 1}`, s, fact, why }))
