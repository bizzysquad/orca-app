// GameRoom trivia banks. Original writing, factual trivia only (no song lyrics
// or copied question sets). Topic banks are multiple choice; the special
// formats (Who Am I, Before or After, One Doesn't Belong, Finish the Phrase)
// live in triviaFormats.ts. In every raw entry the right choice is written
// first; the game shuffles choices for play.

import { FORMAT_QUESTIONS } from './triviaFormats.ts'

export type Difficulty = 'e' | 'm' | 'h'
export type TriviaKind = 'choice' | 'clues' | 'pair'

export interface TriviaQuestion {
  id: string
  cat: string
  kind: TriviaKind
  q: string
  choices: string[]
  a: number
  diff: Difficulty
  /** Who Am I: clues from hardest to easiest. */
  clues?: string[]
  /** Shown after answering. */
  why?: string
  /** Through the Eras: which decade it belongs to. */
  era?: string
}

export const TRIVIA_CATEGORIES = [
  { id: 'hiphop', label: 'Hip Hop Knowledge', blurb: 'From the Bronx to the charts.' },
  { id: 'rnb', label: 'R&B Throwbacks', blurb: 'Soul, slow jams and the groups you grew up on.' },
  { id: 'culture', label: 'Culture Check', blurb: 'History, sports and the stuff everybody should know.' },
  { id: 'eras', label: 'Through the Eras', blurb: 'The 80s to the 2020s, one decade at a time.' },
  { id: 'backinday', label: 'Back in the Day', blurb: 'Blockbuster nights, pagers and Saturday cartoons.' },
  { id: 'cinema', label: 'Black Cinema & TV', blurb: 'The films and shows that raised us.' },
  { id: 'internet', label: 'Internet Culture', blurb: 'Memes, apps and how we talk online.' },
  { id: 'whoami', label: 'Who Am I?', blurb: 'Clue by clue. Guess early for more points.' },
  { id: 'beforeafter', label: 'Before or After', blurb: 'Which came first? Trust your timeline.' },
  { id: 'odd', label: 'One Doesn\'t Belong', blurb: 'Four picks, one imposter.' },
  { id: 'phrase', label: 'Finish the Phrase', blurb: 'The sayings every household knows.' },
] as const

export type TriviaCategoryId = (typeof TRIVIA_CATEGORIES)[number]['id']

/** [question, choices (right one first), difficulty] */
type Raw = [string, string[], Difficulty?]

const BANK: Record<string, Raw[]> = {
  hiphop: [
    ['Which New York City borough is widely credited as the birthplace of hip hop?', ['The Bronx', 'Brooklyn', 'Queens', 'Staten Island'], 'e'],
    ['DJ Kool Herc threw his famous 1973 back to school party on which street?', ['Sedgwick Avenue', 'Lenox Avenue', 'Flatbush Avenue', 'Grand Concourse'], 'h'],
    ['Which group released "Rapper\'s Delight" in 1979?', ['The Sugarhill Gang', 'Grandmaster Flash and the Furious Five', 'Run DMC', 'The Cold Crush Brothers']],
    ['Run DMC teamed up with which rock band on a 1986 remake of "Walk This Way"?', ['Aerosmith', 'The Rolling Stones', 'Led Zeppelin', 'Bon Jovi']],
    ['"Illmatic" is the 1994 debut album of which rapper?', ['Nas', 'Jay Z', 'Big Pun', 'Mobb Deep'], 'e'],
    ['Outkast came out of which city?', ['Atlanta', 'Houston', 'Memphis', 'New Orleans'], 'e'],
    ['Jay Z cofounded which record label with Damon Dash and Kareem Burke?', ['Roc A Fella Records', 'Def Jam', 'Bad Boy Records', 'Death Row Records']],
    ['In 2018 Kendrick Lamar became the first rapper to win which award?', ['Pulitzer Prize for Music', 'Kennedy Center Honors', 'Nobel Prize in Literature', 'Polar Music Prize']],
    ['"The Chronic" (1992) was the debut solo album of which producer and rapper?', ['Dr. Dre', 'DJ Quik', 'Ice Cube', 'Eazy E'], 'e'],
    ['Before going solo, Lauryn Hill was a member of which group?', ['Fugees', 'Arrested Development', 'The Roots', 'Digable Planets'], 'e'],
    ['Missy Elliott grew up in which state?', ['Virginia', 'Georgia', 'Maryland', 'North Carolina']],
    ['Wu Tang Clan released "Enter the Wu Tang (36 Chambers)" in which year?', ['1993', '1989', '1996', '1999'], 'h'],
    ['Cash Money Records was founded in which city?', ['New Orleans', 'Miami', 'Houston', 'Memphis']],
    ['Queen Latifah\'s real first name is what?', ['Dana', 'Tina', 'Monica', 'Latonya'], 'h'],
    ['"Ready to Die" (1994) is the debut album of which rapper?', ['The Notorious B.I.G.', 'Big L', 'Craig Mack', 'Mase'], 'e'],
    ['Which Tupac album from 1996 was a double album?', ['All Eyez on Me', 'Me Against the World', '2Pacalypse Now', 'R U Still Down?']],
    ['Rick Rubin cofounded Def Jam Recordings with whom?', ['Russell Simmons', 'Berry Gordy', 'Suge Knight', 'Jermaine Dupri']],
    ['Run DMC came out of which Queens neighborhood?', ['Hollis', 'Jamaica', 'Astoria', 'Flushing'], 'h'],
    ['What is Jay Z\'s real first name?', ['Shawn', 'Sean', 'Jason', 'Jermaine'], 'e'],
    ['Snoop Dogg\'s 1993 debut album is called what?', ['Doggystyle', 'Tha Doggfather', 'No Limit Top Dogg', 'Paid tha Cost to Be da Boss']],
    ['Lil Wayne released "Tha Carter III" in which year?', ['2008', '2005', '2010', '2011'], 'h'],
    ['Kanye West\'s 2004 debut album is called what?', ['The College Dropout', 'Late Registration', 'Graduation', '808s and Heartbreak'], 'e'],
    ['Which Houston DJ created the chopped and screwed sound?', ['DJ Screw', 'Bun B', 'Paul Wall', 'Scarface']],
    ['UGK was Bun B and which partner?', ['Pimp C', 'Juicy J', 'Slim Thug', 'Lil Keke']],
    ['Three 6 Mafia won an Oscar for a song from which film?', ['Hustle and Flow', 'Hustle', 'Get Rich or Die Tryin\'', 'ATL'], 'h'],
    ['Eminem won an Oscar for "Lose Yourself" from which film?', ['8 Mile', 'Cradle 2 the Grave', 'Notorious', 'Paid in Full'], 'e'],
    ['Which rapper founded No Limit Records?', ['Master P', 'Birdman', 'Baby D', 'Juvenile']],
    ['Nicki Minaj was born in which country?', ['Trinidad and Tobago', 'Jamaica', 'Barbados', 'Haiti']],
    ['Drake first became famous acting on which show?', ['Degrassi: The Next Generation', 'Instant Star', 'Saved by the Bell', 'The Famous Jett Jackson'], 'e'],
    ['Lil Kim came up as part of which group?', ['Junior M.A.F.I.A.', 'Dipset', 'G Unit', 'Terror Squad']],
    ['Big Pun\'s 1998 debut made him the first solo Latino rapper to do what?', ['Go platinum', 'Win a Grammy', 'Headline Madison Square Garden', 'Top the Billboard Hot 100'], 'h'],
    ['Cardi B became famous partly through which reality show?', ['Love and Hip Hop: New York', 'Basketball Wives', 'The Real World', 'Bad Girls Club'], 'e'],
    ['Megan Thee Stallion is from which city?', ['Houston', 'Dallas', 'Atlanta', 'Memphis'], 'e'],
    ['Who won the first ever Grammy for Best Rap Performance, in 1989?', ['DJ Jazzy Jeff and the Fresh Prince', 'Run DMC', 'LL Cool J', 'Salt N Pepa'], 'h'],
  ],
  rnb: [
    ['Which singer is known as the Queen of Soul?', ['Aretha Franklin', 'Gladys Knight', 'Diana Ross', 'Patti LaBelle'], 'e'],
    ['Motown Records was founded in which city?', ['Detroit', 'Chicago', 'Philadelphia', 'Memphis'], 'e'],
    ['Who founded Motown Records?', ['Berry Gordy', 'Quincy Jones', 'Clive Davis', 'Smokey Robinson']],
    ['Which group recorded "End of the Road" in 1992?', ['Boyz II Men', 'Jodeci', 'New Edition', 'Shai']],
    ['TLC was T Boz, Left Eye and who?', ['Chilli', 'Pepa', 'Spinderella', 'Dawn'], 'e'],
    ['Mary J. Blige is often called the Queen of what?', ['Hip Hop Soul', 'Neo Soul', 'Quiet Storm', 'New Jack Swing']],
    ['"Songs in A Minor" (2001) is the debut album of which singer?', ['Alicia Keys', 'India Arie', 'Jill Scott', 'Erykah Badu']],
    ['Destiny\'s Child formed in which city?', ['Houston', 'Atlanta', 'Dallas', 'Los Angeles'], 'e'],
    ['Usher\'s 2004 album that includes "Yeah!" is called what?', ['Confessions', 'My Way', '8701', 'Here I Stand']],
    ['Whitney Houston starred with Kevin Costner in which 1992 film?', ['The Bodyguard', 'Waiting to Exhale', 'The Preacher\'s Wife', 'Sparkle'], 'e'],
    ['D\'Angelo released which album in 2000?', ['Voodoo', 'Brown Sugar', 'Black Messiah', 'Mama\'s Gun'], 'h'],
    ['A young Michael Jackson sang lead in which family group?', ['The Jackson 5', 'The Isley Brothers', 'The DeBarges', 'The Sylvers'], 'e'],
    ['"Ctrl" (2017) is the debut studio album of which singer?', ['SZA', 'H.E.R.', 'Jhene Aiko', 'Summer Walker']],
    ['"Purple Rain" (1984) is an album and film by which artist?', ['Prince', 'Rick James', 'Morris Day', 'Lionel Richie'], 'e'],
    ['Which singer is known as the Godfather of Soul?', ['James Brown', 'Otis Redding', 'Sam Cooke', 'Ray Charles'], 'e'],
    ['New Edition formed in which city?', ['Boston', 'Philadelphia', 'Detroit', 'Newark'], 'h'],
    ['Bobby Brown left which group to go solo?', ['New Edition', 'Bell Biv DeVoe', 'Jodeci', 'Guy']],
    ['Aaliyah\'s 1994 debut album was called what?', ['Age Ain\'t Nothing but a Number', 'One in a Million', 'Aaliyah', 'I Care 4 U'], 'h'],
    ['Stax Records was based in which city?', ['Memphis', 'Nashville', 'New Orleans', 'Detroit']],
    ['Kenny Gamble and Leon Huff cofounded which label?', ['Philadelphia International Records', 'Motown', 'Atlantic Records', 'Chess Records'], 'h'],
    ['Beyonce\'s 2003 debut solo album is called what?', ['Dangerously in Love', 'B\'Day', 'I Am... Sasha Fierce', 'Lemonade'], 'e'],
    ['Erykah Badu\'s 1997 debut album is called what?', ['Baduizm', 'Mama\'s Gun', 'Worldwide Underground', 'New Amerykah']],
    ['Which singer released "Rhythm Nation 1814" in 1989?', ['Janet Jackson', 'Paula Abdul', 'Whitney Houston', 'Pebbles'], 'e'],
    ['Which legendary singer was Whitney Houston\'s cousin?', ['Dionne Warwick', 'Aretha Franklin', 'Chaka Khan', 'Gladys Knight'], 'h'],
    ['Boyz II Men came out of which city?', ['Philadelphia', 'Baltimore', 'Detroit', 'Chicago']],
    ['Frankie Beverly fronted which band?', ['Maze', 'Kool and the Gang', 'The Commodores', 'Cameo']],
    ['Lionel Richie first found fame with which group?', ['The Commodores', 'The Temptations', 'The Spinners', 'The O\'Jays'], 'e'],
    ['Who founded Earth, Wind and Fire?', ['Maurice White', 'Philip Bailey', 'Verdine White', 'George Clinton'], 'h'],
    ['Brandy and which singer recorded "The Boy Is Mine" in 1998?', ['Monica', 'Aaliyah', 'Mya', 'Tamia'], 'e'],
    ['Anita Baker\'s 1986 breakout album is called what?', ['Rapture', 'Giving You the Best That I Got', 'Compositions', 'The Songstress'], 'h'],
    ['What is Babyface\'s real name?', ['Kenneth Edmonds', 'Antonio Reid', 'Kevin Edmonds', 'Keith Sweat']],
    ['Babyface cofounded LaFace Records with whom?', ['L.A. Reid', 'Jermaine Dupri', 'Teddy Riley', 'Jimmy Jam']],
    ['What does the group name SWV stand for?', ['Sisters With Voices', 'Soul With Vision', 'Singers With Value', 'Sweet Wild Voices']],
    ['Mariah Carey released her debut album in which year?', ['1990', '1987', '1993', '1995'], 'h'],
  ],
  culture: [
    ['Juneteenth marks the day in 1865 when news of freedom reached enslaved people in which state?', ['Texas', 'Louisiana', 'Mississippi', 'Georgia'], 'e'],
    ['Who refused to give up her bus seat in Montgomery, Alabama in 1955?', ['Rosa Parks', 'Claudette Colvin', 'Fannie Lou Hamer', 'Ella Baker'], 'e'],
    ['Who created Kwanzaa in 1966?', ['Maulana Karenga', 'Malcolm X', 'Marcus Garvey', 'Huey Newton'], 'h'],
    ['Howard University is in which city?', ['Washington, D.C.', 'Atlanta', 'Baltimore', 'Nashville'], 'e'],
    ['Which Harlem Renaissance poet wrote "The Weary Blues"?', ['Langston Hughes', 'Countee Cullen', 'Claude McKay', 'Zora Neale Hurston']],
    ['Madam C. J. Walker built her fortune selling what?', ['Hair care products', 'Insurance', 'Real estate', 'Newspapers']],
    ['Thurgood Marshall was the first Black justice of which court?', ['The U.S. Supreme Court', 'The Court of Appeals', 'The New York Supreme Court', 'The International Court of Justice'], 'e'],
    ['In 1992 Mae Jemison became the first Black woman to do what?', ['Travel to space', 'Win a Nobel Prize', 'Serve as Secretary of State', 'Lead a Fortune 500 company']],
    ['Frederick Douglass published which abolitionist newspaper?', ['The North Star', 'The Liberator', 'The Crisis', 'Freedom\'s Journal'], 'h'],
    ['Which HBCU\'s band is known as the Marching 100?', ['Florida A&M', 'Southern University', 'Jackson State', 'Tennessee State']],
    ['In 1968 Shirley Chisholm became the first Black woman elected to what?', ['The U.S. Congress', 'The U.S. Senate', 'A state governorship', 'The mayor\'s office of New York']],
    ['Black History Month grew out of Negro History Week, started by whom?', ['Carter G. Woodson', 'W. E. B. Du Bois', 'Booker T. Washington', 'Mary McLeod Bethune'], 'h'],
    ['The Divine Nine is a name for what?', ['Historically Black Greek letter organizations', 'The first nine HBCUs', 'Nine Harlem Renaissance writers', 'Nine Negro League teams']],
    ['Which HBCU sits in Greensboro, where the 1960 lunch counter sit ins began?', ['North Carolina A&T', 'Shaw University', 'Winston Salem State', 'North Carolina Central'], 'h'],
    ['Michael Jordan won all six of his NBA titles with which team?', ['Chicago Bulls', 'Washington Wizards', 'Detroit Pistons', 'New York Knicks'], 'e'],
    ['Jackie Robinson broke Major League Baseball\'s color line in 1947 with which team?', ['Brooklyn Dodgers', 'New York Yankees', 'Boston Red Sox', 'St. Louis Cardinals']],
    ['How many Grand Slam singles titles did Serena Williams win?', ['23', '18', '20', '25'], 'h'],
    ['Muhammad Ali was born with what name?', ['Cassius Clay', 'Joe Louis', 'Sonny Liston', 'Floyd Patterson'], 'e'],
    ['In which sport does the word "love" mean a score of zero?', ['Tennis', 'Golf', 'Volleyball', 'Bowling'], 'e'],
    ['Usain Bolt represented which country?', ['Jamaica', 'Trinidad and Tobago', 'Bahamas', 'Barbados'], 'e'],
    ['Which team drafted LeBron James first overall in 2003?', ['Cleveland Cavaliers', 'Miami Heat', 'Los Angeles Lakers', 'Chicago Bulls'], 'e'],
    ['The Super Bowl trophy is named after which coach?', ['Vince Lombardi', 'George Halas', 'Tom Landry', 'Don Shula']],
    ['Simone Biles is a champion in which sport?', ['Gymnastics', 'Track and field', 'Figure skating', 'Diving'], 'e'],
    ['Jerry Rice played college football at which HBCU?', ['Mississippi Valley State', 'Grambling State', 'Jackson State', 'Southern University'], 'h'],
    ['Kobe Bryant played his entire NBA career for which team?', ['Los Angeles Lakers', 'Philadelphia 76ers', 'Charlotte Hornets', 'Los Angeles Clippers'], 'e'],
    ['Tiger Woods won his first Masters in which year?', ['1997', '1994', '2000', '2001'], 'h'],
    ['What is the largest planet in our solar system?', ['Jupiter', 'Saturn', 'Neptune', 'Earth'], 'e'],
    ['What is the capital of Canada?', ['Ottawa', 'Toronto', 'Montreal', 'Vancouver']],
    ['What is the chemical symbol for gold?', ['Au', 'Ag', 'Gd', 'Go']],
    ['What is the longest river in Africa?', ['The Nile', 'The Congo', 'The Niger', 'The Zambezi']],
    ['What is the fastest land animal?', ['Cheetah', 'Lion', 'Pronghorn', 'Horse'], 'e'],
    ['What is the smallest U.S. state by area?', ['Rhode Island', 'Delaware', 'Connecticut', 'New Jersey']],
    ['Raleigh is the capital of which state?', ['North Carolina', 'South Carolina', 'Virginia', 'Tennessee']],
    ['How many minutes are in a day?', ['1,440', '1,240', '1,640', '1,200'], 'h'],
    ['Which language has the most native speakers in the world?', ['Mandarin Chinese', 'English', 'Spanish', 'Hindi']],
  ],
  cinema: [
    ['"Black Panther" (2018) is set in which fictional nation?', ['Wakanda', 'Zamunda', 'Genovia', 'Sokovia'], 'e'],
    ['Who directed "Do the Right Thing" (1989)?', ['Spike Lee', 'John Singleton', 'Robert Townsend', 'Mario Van Peebles'], 'e'],
    ['Who wrote and directed "Get Out" (2017)?', ['Jordan Peele', 'Barry Jenkins', 'Ryan Coogler', 'Ava DuVernay']],
    ['Who was the first Black woman to win the Oscar for Best Actress?', ['Halle Berry', 'Whoopi Goldberg', 'Viola Davis', 'Angela Bassett']],
    ['In "Coming to America" (1988), Prince Akeem comes from which country?', ['Zamunda', 'Wakanda', 'Nakatomi', 'Kumasi'], 'e'],
    ['Who played Ray Charles in the 2004 film "Ray"?', ['Jamie Foxx', 'Don Cheadle', 'Will Smith', 'Terrence Howard'], 'e'],
    ['Who cowrote and starred in "Friday" (1995) with Chris Tucker?', ['Ice Cube', 'Mike Epps', 'Martin Lawrence', 'Bernie Mac'], 'e'],
    ['Who voiced Mufasa in "The Lion King" (1994)?', ['James Earl Jones', 'Morgan Freeman', 'Samuel L. Jackson', 'Danny Glover']],
    ['Who starred with Will Smith in "Bad Boys" (1995)?', ['Martin Lawrence', 'Eddie Murphy', 'Chris Rock', 'Jamie Foxx'], 'e'],
    ['"Love and Basketball" (2000) starred Sanaa Lathan and which actor?', ['Omar Epps', 'Taye Diggs', 'Larenz Tate', 'Morris Chestnut']],
    ['Who directed "Boyz n the Hood" (1991)?', ['John Singleton', 'Spike Lee', 'F. Gary Gray', 'The Hughes Brothers']],
    ['Hattie McDaniel became the first Black performer to win an Oscar for which film?', ['Gone with the Wind', 'Imitation of Life', 'Casablanca', 'Show Boat'], 'h'],
    ['Denzel Washington won the Best Actor Oscar for which film?', ['Training Day', 'Malcolm X', 'Glory', 'Fences']],
    ['"Moonlight" won Best Picture at the Oscars held in which year?', ['2017', '2015', '2016', '2019'], 'h'],
    ['On "The Fresh Prince of Bel Air", Will moves to Bel Air from which city?', ['Philadelphia', 'Baltimore', 'Detroit', 'Chicago'], 'e'],
    ['"Martin" originally aired on which network?', ['Fox', 'NBC', 'UPN', 'ABC']],
    ['"A Different World" was a spin off of which show?', ['The Cosby Show', 'Family Matters', 'Good Times', '227']],
    ['Which sitcom followed the Winslow family and their neighbor Steve Urkel?', ['Family Matters', 'Sister, Sister', 'The Parkers', 'Moesha'], 'e'],
    ['On "Living Single", Queen Latifah played which character?', ['Khadijah James', 'Maxine Shaw', 'Synclaire James', 'Regine Hunter']],
    ['Who created and starred in HBO\'s "Insecure"?', ['Issa Rae', 'Yvonne Orji', 'Tracee Ellis Ross', 'Quinta Brunson'], 'e'],
    ['Who created the FX series "Atlanta"?', ['Donald Glover', 'Lakeith Stanfield', 'Brian Tyree Henry', 'Hiro Murai']],
    ['Which singer starred in the sitcom "Moesha"?', ['Brandy', 'Monica', 'Aaliyah', 'Tatyana Ali'], 'e'],
    ['Who created and hosted "Soul Train"?', ['Don Cornelius', 'Dick Clark', 'Arsenio Hall', 'Rick Dees']],
    ['Who created the sketch show "In Living Color"?', ['Keenen Ivory Wayans', 'Damon Wayans', 'Eddie Murphy', 'Robert Townsend']],
    ['On "Empire", what is the family\'s last name?', ['Lyon', 'Lee', 'Carter', 'Johnson'], 'e'],
    ['Who created and stars in "Abbott Elementary"?', ['Quinta Brunson', 'Sheryl Lee Ralph', 'Issa Rae', 'Lena Waithe'], 'e'],
    ['On "Girlfriends", Tracee Ellis Ross played which character?', ['Joan Clayton', 'Maya Wilkes', 'Toni Childs', 'Lynn Searcy'], 'h'],
    ['On "The Jeffersons", George and Louise moved from Queens to which part of Manhattan?', ['The Upper East Side', 'Harlem', 'The West Village', 'Midtown'], 'h'],
    ['Who played Celie in the 1985 film "The Color Purple"?', ['Whoopi Goldberg', 'Oprah Winfrey', 'Margaret Avery', 'Alfre Woodard']],
    ['"Waiting to Exhale" (1995) was based on a novel by which author?', ['Terry McMillan', 'Toni Morrison', 'Alice Walker', 'Zora Neale Hurston'], 'h'],
    ['Who directed "Malcolm X" (1992)?', ['Spike Lee', 'John Singleton', 'Carl Franklin', 'Bill Duke'], 'e'],
    ['Tyler Perry\'s best known character is who?', ['Madea', 'Aunt Esther', 'Big Momma', 'Sofia'], 'e'],
    ['Who directed "12 Years a Slave" (2013)?', ['Steve McQueen', 'Lee Daniels', 'Antoine Fuqua', 'Barry Jenkins'], 'h'],
    ['Who directed "Selma" (2014)?', ['Ava DuVernay', 'Gina Prince Bythewood', 'Kasi Lemmons', 'Dee Rees']],
    ['Who played T\'Challa in "Black Panther"?', ['Chadwick Boseman', 'Michael B. Jordan', 'Daniel Kaluuya', 'Winston Duke'], 'e'],
  ],
  backinday: [
    ['Which 90s handheld toy had you feed and care for a digital pet?', ['Tamagotchi', 'Furby', 'Game Boy', 'Bop It'], 'e'],
    ['Netflix started out as what kind of business?', ['DVD rental by mail', 'A video store chain', 'A cable channel', 'A movie studio']],
    ['Which dance style, born in the Bronx, features headspins and windmills?', ['Breaking', 'Krumping', 'Voguing', 'Popping']],
    ['Before streaming, which store was the classic Friday night movie rental spot?', ['Blockbuster', 'Circuit City', 'RadioShack', 'Tower Records'], 'e'],
    ['Video stores asked you to do what to a VHS tape before returning it?', ['Rewind it', 'Clean it', 'Label it', 'Box it'], 'e'],
    ['What did people carry so others could send them a number to call back?', ['A pager', 'A walkie talkie', 'A PalmPilot', 'A Discman'], 'e'],
    ['Which company mailed out free trial CDs for dial up internet?', ['AOL', 'Netscape', 'Yahoo', 'CompuServe']],
    ['What did AIM stand for?', ['AOL Instant Messenger', 'Always In Messages', 'America Internet Mail', 'Active Instant Mail']],
    ['Pokemon Red and Blue first came out in North America on which system?', ['Game Boy', 'Nintendo 64', 'Sega Genesis', 'Game Gear']],
    ['Which game came packed in with the Game Boy in North America in 1989?', ['Tetris', 'Super Mario Land', 'Pac Man', 'Pokemon'], 'h'],
    ['What is the name of Sega\'s fast blue mascot?', ['Sonic', 'Spyro', 'Crash', 'Knuckles'], 'e'],
    ['Which Cartoon Network block aired anime like Dragon Ball Z?', ['Toonami', 'Adult Swim', 'SNICK', 'One Saturday Morning']],
    ['Which Nickelodeon game show ended with a messy obstacle course?', ['Double Dare', 'Legends of the Hidden Temple', 'Figure It Out', 'Guts']],
    ['"TRL" counted down music videos on which channel?', ['MTV', 'BET', 'VH1', 'The Box'], 'e'],
    ['"106 and Park" aired on which channel?', ['BET', 'MTV', 'VH1', 'UPN'], 'e'],
    ['Which company made the Walkman?', ['Sony', 'Panasonic', 'Sharp', 'Toshiba']],
    ['Double Dutch is played with what?', ['Two jump ropes', 'One long rope', 'A rubber ball', 'Chalk squares'], 'e'],
    ['Fruit drinks sold in little plastic barrels were sold under which name?', ['Little Hug', 'Capri Sun', 'Sunny D', 'Hi C'], 'h'],
    ['Which board game has you buying Boardwalk and Park Place?', ['Monopoly', 'The Game of Life', 'Clue', 'Sorry!'], 'e'],
    ['Which Motorola flip phone was the must have phone of the mid 2000s?', ['Razr', 'Sidekick', 'StarTAC', 'Droid']],
    ['What did you use to record songs off the radio onto a mixtape?', ['A cassette tape', 'A floppy disk', 'A laserdisc', 'A minidisc'], 'e'],
    ['Studio 54 is most associated with which music era?', ['Disco', 'Grunge', 'Swing', 'New wave'], 'h'],
  ],
  internet: [
    ['How many seconds long was a Vine video?', ['6', '10', '15', '3'], 'e'],
    ['What does GOAT stand for?', ['Greatest of all time', 'Good on any track', 'Got out at ten', 'Game on, all teams'], 'e'],
    ['Before 2017, what was Twitter\'s character limit for a post?', ['140', '160', '200', '280']],
    ['Twitter was renamed what in 2023?', ['X', 'Threads', 'Bluesky', 'Meta'], 'e'],
    ['What does IRL mean?', ['In real life', 'I really laughed', 'In right lane', 'Internet relay link'], 'e'],
    ['What does TL;DR mean?', ['Too long, didn\'t read', 'Talk later, don\'t reply', 'Totally lost, don\'t remember', 'The last daily recap']],
    ['Which app introduced Stories before Instagram did?', ['Snapchat', 'Vine', 'Twitter', 'Tumblr']],
    ['Which live streaming platform, known for gamers, is owned by Amazon?', ['Twitch', 'Kick', 'Mixer', 'YouTube Gaming']],
    ['What does it mean to get ratioed?', ['Replies to your post get more likes than it does', 'Your account gets suspended', 'Your post goes viral', 'You lose followers fast']],
    ['Which app calls its short videos Reels?', ['Instagram', 'TikTok', 'Snapchat', 'YouTube'], 'e'],
    ['What does FOMO stand for?', ['Fear of missing out', 'Free online movie offer', 'Find out more online', 'Fans of my opinion'], 'e'],
    ['Calling someone an NPC online means they are acting like what?', ['A background video game character', 'A celebrity', 'A troll', 'A bot that sells things']],
    ['The first video ever uploaded to YouTube was filmed where?', ['At the zoo', 'At a concert', 'In a dorm room', 'At a basketball game'], 'h'],
    ['In slang, what is a stan?', ['A super devoted fan', 'A hater', 'A fake account', 'A music producer'], 'e'],
    ['Clubhouse blew up in 2021 as what kind of app?', ['Live audio rooms', 'Short videos', 'Dating', 'Photo sharing']],
    ['Which company owns WhatsApp?', ['Meta', 'Google', 'Microsoft', 'Apple']],
    ['Which app has a white ghost in its logo?', ['Snapchat', 'Discord', 'Telegram', 'Kik'], 'e'],
    ['How many guesses does Wordle give you?', ['6', '5', '7', '8']],
    ['If someone says "no cap", they mean what?', ['No lie', 'No hat', 'No limit', 'No thanks'], 'e'],
    ['In slang, if someone "ate", they did what?', ['Did it extremely well', 'Got embarrassed', 'Showed up late', 'Spent too much money'], 'e'],
    ['What is doomscrolling?', ['Scrolling bad news nonstop', 'Deleting old posts', 'Scrolling while driving', 'Reading horror stories']],
    ['In what year did Instagram launch?', ['2010', '2008', '2012', '2014'], 'h'],
    ['In 2018 the app Musical.ly was merged into which app?', ['TikTok', 'Triller', 'Vine', 'Byte'], 'h'],
    ['What does DM stand for?', ['Direct message', 'Daily mention', 'Digital mail', 'Double message'], 'e'],
  ],
}

/** Through the Eras: [era, question, choices (right one first), difficulty] */
const ERAS: [string, string, string[], Difficulty?][] = [
  ['80s', 'Michael Jackson\'s "Thriller" album came out in which year?', ['1982', '1979', '1985', '1987']],
  ['80s', 'The Nintendo Entertainment System launched in North America in which year?', ['1985', '1981', '1989', '1991'], 'h'],
  ['80s', 'The Berlin Wall fell in which year?', ['1989', '1985', '1991', '1993']],
  ['80s', 'Which channel launched in 1981 playing music videos all day?', ['MTV', 'BET', 'VH1', 'HBO'], 'e'],
  ['80s', 'BET first went on the air in which year?', ['1980', '1975', '1985', '1990'], 'h'],
  ['80s', '"The Cosby Show" premiered in which decade?', ['The 1980s', 'The 1970s', 'The 1990s', 'The 1960s'], 'e'],
  ['90s', '"Space Jam" starring Michael Jordan came out in which year?', ['1996', '1993', '1999', '2001']],
  ['90s', 'The Y2K scare was about computers at the start of which year?', ['2000', '1999', '2001', '1990'], 'e'],
  ['90s', 'Which console did Sony launch in the mid 90s?', ['PlayStation', 'Dreamcast', 'Nintendo 64', 'Saturn'], 'e'],
  ['90s', '"The Fresh Prince of Bel Air" premiered in which year?', ['1990', '1987', '1993', '1995']],
  ['90s', 'Google was founded in which year?', ['1998', '1994', '2001', '2004'], 'h'],
  ['00s', 'The first iPhone went on sale in which year?', ['2007', '2005', '2009', '2010'], 'e'],
  ['00s', 'Facebook was founded in which year?', ['2004', '2001', '2006', '2008']],
  ['00s', 'YouTube launched in which year?', ['2005', '2003', '2007', '2009']],
  ['00s', 'Barack Obama was first elected president in which year?', ['2008', '2004', '2006', '2010'], 'e'],
  ['00s', 'Which social network let you rank your Top 8 friends?', ['MySpace', 'Friendster', 'Facebook', 'Bebo'], 'e'],
  ['00s', 'Phones with full keyboards like the BlackBerry and the Sidekick were hot in which decade?', ['2000s', '1980s', '1990s', '2010s']],
  ['10s', 'The ice bucket challenge went viral in which year?', ['2014', '2011', '2016', '2018']],
  ['10s', 'Fortnite Battle Royale launched in which year?', ['2017', '2014', '2019', '2020'], 'h'],
  ['10s', '"Black Panther" hit theaters in which year?', ['2018', '2016', '2019', '2015']],
  ['10s', 'Beyonce\'s visual album "Lemonade" came out in which year?', ['2016', '2013', '2018', '2014'], 'h'],
  ['10s', 'Which short video app shut down in early 2017?', ['Vine', 'Snapchat', 'Periscope', 'Musical.ly']],
  ['20s', 'Which app\'s dance videos exploded during the 2020 lockdowns?', ['TikTok', 'Clubhouse', 'Vine', 'Pinterest'], 'e'],
  ['20s', 'Verzuz battles took off in 2020 on which platform?', ['Instagram Live', 'Twitch', 'Facebook Live', 'YouTube Live']],
  ['20s', 'Kamala Harris became Vice President in which year?', ['2021', '2019', '2020', '2022'], 'e'],
  ['20s', 'Juneteenth became a federal holiday in which year?', ['2021', '2019', '2020', '2023'], 'h'],
  ['20s', 'Who headlined the Super Bowl halftime show in February 2024?', ['Usher', 'Rihanna', 'The Weeknd', 'Kendrick Lamar']],
  ['20s', 'Who headlined the Super Bowl halftime show in February 2025?', ['Kendrick Lamar', 'Usher', 'Drake', 'Jay Z']],
]

const ERA_LABEL: Record<string, string> = { '80s': 'The 80s', '90s': 'The 90s', '00s': 'The 2000s', '10s': 'The 2010s', '20s': 'The 2020s' }
export const eraLabel = (era?: string) => (era ? ERA_LABEL[era] || era : '')

const TOPIC: TriviaQuestion[] = Object.entries(BANK).flatMap(([cat, list]) =>
  list.map(([q, choices, diff], i) => ({ id: `${cat}-${i + 1}`, cat, kind: 'choice' as const, q, choices, a: 0, diff: diff || 'm' })),
)
const ERA_QS: TriviaQuestion[] = ERAS.map(([era, q, choices, diff], i) => ({
  id: `eras-${i + 1}`, cat: 'eras', kind: 'choice', q, choices, a: 0, diff: diff || 'm', era,
}))

export const TRIVIA: TriviaQuestion[] = [...TOPIC, ...ERA_QS, ...FORMAT_QUESTIONS]
