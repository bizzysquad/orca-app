// Word Rush categories. Each answer list is plain facts (no lyrics, no copied
// question banks). "a|b" lists spellings that count as the same answer.

export interface RushCategory {
  id: string
  label: string
  answers: string[]
}

const list = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean)

export const RUSH_CATEGORIES: RushCategory[] = [
  {
    id: 'states', label: 'US states',
    answers: list(`Alabama, Alaska, Arizona, Arkansas, California|Cali, Colorado, Connecticut, Delaware, Florida, Georgia, Hawaii, Idaho, Illinois, Indiana,
      Iowa, Kansas, Kentucky, Louisiana, Maine, Maryland, Massachusetts, Michigan, Minnesota, Mississippi, Missouri, Montana, Nebraska, Nevada,
      New Hampshire, New Jersey|Jersey, New Mexico, New York, North Carolina, North Dakota, Ohio, Oklahoma, Oregon, Pennsylvania, Rhode Island,
      South Carolina, South Dakota, Tennessee, Texas, Utah, Vermont, Virginia, Washington, West Virginia, Wisconsin, Wyoming`),
  },
  {
    id: 'nba', label: 'NBA teams',
    answers: list(`Hawks, Celtics, Nets, Hornets, Bulls, Cavaliers|Cavs, Mavericks|Mavs, Nuggets, Pistons, Warriors, Rockets, Pacers, Clippers, Lakers,
      Grizzlies, Heat, Bucks, Timberwolves|Wolves, Pelicans, Knicks, Thunder, Magic, 76ers|Sixers, Suns, Trail Blazers|Blazers, Kings, Spurs,
      Raptors, Jazz, Wizards`),
  },
  {
    id: 'nfl', label: 'NFL teams',
    answers: list(`Cardinals, Falcons, Ravens, Bills, Panthers, Bears, Bengals, Browns, Cowboys, Broncos, Lions, Packers, Texans, Colts,
      Jaguars|Jags, Chiefs, Raiders, Chargers, Rams, Dolphins, Vikings, Patriots|Pats, Saints, Giants, Jets, Eagles, Steelers,
      49ers|Niners|Forty Niners, Seahawks, Buccaneers|Bucs, Titans, Commanders`),
  },
  {
    id: 'fruits', label: 'Fruits',
    answers: list(`Apple, Banana, Orange, Grape, Strawberry, Blueberry, Raspberry, Blackberry, Cranberry, Cherry, Peach, Pear, Plum, Mango, Pineapple,
      Watermelon, Cantaloupe, Honeydew, Kiwi, Lemon, Lime, Grapefruit, Coconut, Papaya, Guava, Passion Fruit, Pomegranate, Apricot, Nectarine,
      Fig, Date, Lychee, Dragon Fruit, Star Fruit, Tangerine, Clementine, Mandarin, Persimmon, Plantain, Avocado, Tomato, Jackfruit, Durian,
      Gooseberry, Elderberry, Mulberry, Quince, Kumquat, Olive, Raisin, Prune`),
  },
  {
    id: 'veggies', label: 'Vegetables',
    answers: list(`Carrot, Broccoli, Cauliflower, Spinach, Kale, Lettuce, Cabbage, Collard Greens|Collards, Mustard Greens, Turnip Greens, Turnip, Celery,
      Cucumber, Onion, Garlic, Potato, Sweet Potato|Yam, Pepper|Bell Pepper, Jalapeno, Corn, Peas, Green Beans|String Beans, Okra, Zucchini,
      Squash, Pumpkin, Eggplant, Asparagus, Artichoke, Beet, Radish, Leek, Shallot, Brussels Sprouts, Mushroom, Bok Choy, Arugula, Parsnip,
      Rutabaga, Scallion|Green Onion, Edamame, Chickpea, Lima Bean, Black Eyed Peas`),
  },
  {
    id: 'animals', label: 'Animals',
    answers: list(`Dog, Cat, Horse, Cow, Pig, Sheep, Goat, Chicken, Duck, Goose, Turkey, Rabbit|Bunny, Mouse, Rat, Hamster, Squirrel, Deer, Moose, Elk,
      Bear, Wolf, Fox, Coyote, Lion, Tiger, Leopard, Cheetah, Jaguar, Panther, Elephant, Giraffe, Zebra, Hippo|Hippopotamus, Rhino|Rhinoceros,
      Gorilla, Chimpanzee|Chimp, Monkey, Orangutan, Kangaroo, Koala, Panda, Camel, Llama, Alpaca, Donkey, Mule, Bat, Owl, Eagle, Hawk, Falcon,
      Parrot, Penguin, Flamingo, Peacock, Pigeon, Crow, Swan, Ostrich, Shark, Whale, Dolphin, Octopus, Squid, Crab, Lobster, Shrimp, Jellyfish,
      Starfish, Seal, Walrus, Otter, Beaver, Raccoon, Skunk, Possum|Opossum, Porcupine, Hedgehog, Snake, Lizard, Turtle, Tortoise, Frog, Toad,
      Alligator, Crocodile, Iguana, Chameleon, Gecko, Bee, Ant, Butterfly, Spider, Scorpion, Hyena, Buffalo, Bison, Armadillo, Sloth, Lemur`),
  },
  {
    id: 'cars', label: 'Car brands',
    answers: list(`Toyota, Honda, Ford, Chevrolet|Chevy, Dodge, Jeep, Ram, Chrysler, Cadillac, Buick, GMC, Lincoln, Tesla, Nissan, Infiniti, Lexus, Acura,
      Mazda, Subaru, Mitsubishi, Hyundai, Kia, Genesis, BMW, Mercedes|Mercedes Benz|Benz, Audi, Volkswagen|VW, Porsche, Volvo, Jaguar,
      Land Rover|Range Rover, Mini, Fiat, Alfa Romeo, Ferrari, Lamborghini, Maserati, Bentley, Rolls Royce, Aston Martin, McLaren, Bugatti,
      Lotus, Rivian, Lucid, Polestar, Pontiac, Saturn, Hummer, Oldsmobile, Plymouth, Mercury, Scion, Saab`),
  },
  {
    id: 'body', label: 'Body parts',
    answers: list(`Head, Hair, Face, Forehead, Eye, Eyebrow, Eyelash, Ear, Nose, Mouth, Lip, Tongue, Tooth|Teeth, Chin, Cheek, Jaw, Neck, Throat, Shoulder,
      Arm, Elbow, Wrist, Hand, Palm, Finger, Thumb, Knuckle, Nail|Fingernail, Chest, Back, Stomach|Belly, Waist, Hip, Leg, Thigh, Knee, Shin, Calf,
      Ankle, Foot|Feet, Heel, Toe, Heart, Lung, Liver, Kidney, Brain, Skin, Bone, Spine, Rib, Muscle, Armpit, Belly Button|Navel`),
  },
  {
    id: 'kitchen', label: 'Things in a kitchen',
    answers: list(`Fridge|Refrigerator, Freezer, Stove, Oven, Microwave, Toaster, Blender, Dishwasher, Sink, Faucet, Pot, Pan, Skillet, Spatula, Whisk,
      Ladle, Tongs, Knife, Fork, Spoon, Plate, Bowl, Cup, Mug, Glass, Cutting Board, Colander, Strainer, Grater, Peeler, Can Opener, Rolling Pin,
      Measuring Cup, Kettle, Coffee Maker, Air Fryer, Slow Cooker|Crock Pot, Mixer, Oven Mitt, Apron, Dish Soap, Sponge, Paper Towel, Trash Can,
      Cabinet, Drawer, Counter|Countertop, Pantry, Napkin, Salt, Pepper, Spice Rack, Foil|Aluminum Foil, Plastic Wrap, Lunchbox`),
  },
  {
    id: 'sports', label: 'Sports',
    answers: list(`Basketball, Football, Soccer, Baseball, Softball, Hockey, Tennis, Golf, Volleyball, Boxing, Wrestling, Swimming, Track|Track and Field,
      Gymnastics, Bowling, Skiing, Snowboarding, Surfing, Skateboarding, Cycling, Rugby, Cricket, Lacrosse, Badminton, Table Tennis|Ping Pong,
      Fencing, Rowing, Sailing, Archery, Karate, Judo, Taekwondo, MMA, Racing|Auto Racing, Pickleball, Handball, Water Polo, Diving, Figure Skating,
      Curling, Polo, Triathlon, Marathon, Dodgeball, Kickball`),
  },
  {
    id: 'desserts', label: 'Desserts',
    answers: list(`Cake, Cupcake, Cheesecake, Pie, Apple Pie, Sweet Potato Pie, Pecan Pie, Peach Cobbler|Cobbler, Banana Pudding, Pudding, Ice Cream, Sundae,
      Milkshake, Brownie, Cookie, Donut|Doughnut, Cinnamon Roll, Pound Cake, Red Velvet Cake, Carrot Cake, Tiramisu, Flan, Churro, Funnel Cake,
      Fudge, Candy, Chocolate, Popsicle, Sorbet, Gelato, Cannoli, Eclair, Macaron, Muffin, Pancake, Waffle, Crepe, Jello, Smores, Rice Krispie Treat,
      Strawberry Shortcake, Key Lime Pie, Lemon Bar, Baklava, Bread Pudding, Peanut Brittle, Caramel, Cotton Candy`),
  },
  {
    id: 'clothes', label: 'Clothing',
    answers: list(`Shirt, T Shirt|Tee, Hoodie, Sweater, Sweatshirt, Jacket, Coat, Vest, Blazer, Suit, Tie, Bow Tie, Dress, Skirt, Pants, Jeans, Shorts,
      Sweatpants|Joggers, Leggings, Socks, Shoes, Sneakers, Boots, Sandals, Slides, Heels, Loafers, Hat, Cap|Fitted, Beanie, Scarf, Gloves, Belt,
      Underwear, Boxers, Bra, Pajamas, Robe, Jumpsuit, Overalls, Tank Top, Polo, Cardigan, Raincoat, Swimsuit, Bikini, Durag, Bonnet, Headband`),
  },
  {
    id: 'instruments', label: 'Musical instruments',
    answers: list(`Piano, Keyboard, Organ, Guitar, Bass|Bass Guitar, Drums, Violin, Viola, Cello, Double Bass, Harp, Flute, Piccolo, Clarinet, Saxophone|Sax,
      Trumpet, Trombone, Tuba, French Horn, Oboe, Bassoon, Harmonica, Accordion, Banjo, Ukulele, Mandolin, Xylophone, Tambourine, Triangle,
      Cymbal, Bongo, Conga, Steel Drum, Bagpipes, Sitar, Recorder, Kazoo, Cowbell, Synthesizer|Synth, Turntables, Drum Machine, Maracas`),
  },
  {
    id: 'jobs', label: 'Jobs',
    answers: list(`Doctor, Nurse, Teacher, Lawyer, Police Officer|Cop, Firefighter, Chef, Cook, Waiter|Waitress|Server, Bartender, DJ, Barber, Hairstylist|Stylist,
      Nail Tech, Mechanic, Electrician, Plumber, Carpenter, Engineer, Pilot, Flight Attendant, Driver, Truck Driver, Accountant, Banker, Cashier,
      Dentist, Pharmacist, Therapist, Scientist, Artist, Musician, Singer, Actor, Writer, Photographer, Designer, Programmer|Developer, Farmer,
      Pastor, Coach, Athlete, Mail Carrier|Mailman, Janitor, Security Guard, Soldier, Judge, Realtor, Veterinarian|Vet, Librarian, Principal,
      Architect, Paramedic, Dancer, Tailor, Baker, Butcher, Lifeguard, Nanny, Personal Trainer`),
  },
]
