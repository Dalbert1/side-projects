// Everything the roughnecks yell from the back seat. Keep it rowdy, keep it PG-13.

export const NAMES = ['Dale', 'Bubba', 'Cody', 'Wade', 'Rusty', 'Boone', 'Earl', 'Shane', 'Trey', 'Jessie', 'Tammy', 'Kendra', 'Waylon', 'Clint', 'Darrell', 'Tater', 'Hoss', 'Dusty', 'Ricky', 'Jolene', 'Skeeter', 'Junior', 'Buck', 'Lyle', 'Shelby', 'Travis']
export const JOBS = ['Floorhand', 'Derrickhand', 'Motorman', 'Driller', 'Toolpusher', 'Company Man', 'Mud Logger', 'Roustabout', 'Welder', 'Frac Hand', 'Pumper', 'Chain Hand', 'Water Hauler', 'Wireline Hand', 'Crane Operator', 'Directional Hand']

export const PICKUP = [
  '{bar}, and floor it! I been on a fourteen day hitch!',
  'Get me to {bar} before they run out of cold ones.',
  'Take me to {bar}. My toolpusher ain\'t the boss of me tonight.',
  '{bar}, partner. Two step contest starts in five.',
  'Hey cowboy, {bar}. This paycheck is burnin\' a hole.',
  'My ex is at {bar}. Take me there anyway.',
  'To {bar}! I smell like drilling mud and bad decisions.',
  '{bar}, please. I left my truck out on location.',
  'Just got off tour. {bar}. Don\'t spare the horses.',
  'They got cheap pitchers at {bar}. Let\'s ride!',
  '{bar}! The boys are already three rounds deep!',
  'I need {bar} and I need it yesterday.',
]

export const BARHOP = [
  'This place is dead. Take me to {bar}.',
  'They cut me off. {bar}, quick, before word gets around.',
  'Band\'s on break. Run me over to {bar}.',
]

export const CHATTER = [
  'You ever worked a rig floor? This is worse.',
  'I ain\'t drunk, I\'m still rockin\' from the rig.',
  'This cab smells like a pumpjack.',
  'Twelve hour tours, cowboy. Twelve!',
  'I make more than a doctor and I still can\'t afford my truck.',
  'Is that steer on the hood real? Don\'t answer that.',
  'Faster! My buddy\'s buyin\' the next round!',
  'I been pullin\' pipe since four in the mornin\'.',
  'If the company man calls, I\'m at church.',
  'Elk City got two speeds. Boom and bust. Drive like it\'s boom!',
  'Watch out for the train. That thing don\'t stop for nobody.',
  'Y\'all got any jerky up there?',
  'I\'m gonna buy a boat. In western Oklahoma. Don\'t laugh.',
  'Is it true you used to throw pocket sand at cops?',
  'My hard hat is in my lunch box. Don\'t ask.',
  'Route 66, baby! Get your kicks!',
]

export const NEAR = ['WHOA! Close one!', 'That pickup about kissed us!', 'Yeehaw!', 'Do it again!', 'You\'re crazier than a frac hand on payday!']
export const AIR = ['We\'re flyin\'!', 'I spilled my beer! Worth it!', 'YEEHAW!', 'That was a blowout!', 'Hold onto your hard hat!']
export const DRIFT = ['Sideways! Hell yes!', 'Kick that tail out!', 'Better than the rodeo!']
export const CRASH = ['My beer!', 'Easy, cowboy!', 'Who taught you to drive, a cattle guard?', 'I felt that in my fillings.', 'That\'s comin\' outta your tip!', 'Lord have mercy!']
export const TRAIN = ['THE TRAIN! THE TRAIN!', 'We almost got flattened!', 'That was closer than my last drug test!']
export const SLOW = ['My grandma drives a water truck faster than this.', 'They\'re gonna close, man!', 'Come on, step on it!', 'Are we takin\' the scenic route?']
export const QUEASY = ['I don\'t feel so good...', 'My stomach\'s doin\' the two step.', 'Ugh. Easy on the turns.']
export const PUKE = ['BLAAARGH!', 'Sorry about your back seat...', 'That one\'s on you, cowboy.']
export const DROP_FAST = ['Keep the change, cowboy!', 'Fastest ride in Beckham County!', 'You\'re a legend! A sick, sick legend!']
export const DROP_OK = ['Good enough. Here ya go.', 'Thanks, partner.', 'Not bad for a guy with three teeth.']
export const DROP_SLOW = ['Took you long enough.', 'I sobered up on the way. Thanks a lot.', 'Last call is almost over, slowpoke.']
export const BAIL = ['Forget it, I\'m walkin\'.', 'I\'ll get my cousin to come get me.', 'You drive slower than a workover rig.']
export const MUTTER = ['Need me a fare.', 'Where all the roughnecks at?', 'Pocket sand money ain\'t gonna earn itself.', 'Cab smells like a feed store again.', 'Follow the light beams, cowboy.']

export const pick = (a) => a[Math.floor(Math.random() * a.length)]
