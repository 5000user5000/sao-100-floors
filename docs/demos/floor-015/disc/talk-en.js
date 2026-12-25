// ai_assisted: true · human_reviewed: false
// Floor 15 outer-disc and Brinehold town small-talk tables (English, pure data, no Three.js).
// Exact 1:1 structural parity with disc/talk.js (14 roles x 10, 53 places x 4, 45 situational lines).
// Zero CJK characters. Setting: Spring 2023 joint DKB/ALS raid, no magic/bows, 45/20/5 tide bells.

/** 14 roles x 10 lines (140 lines) */
export const ROLE_LINES_EN = Object.freeze({
  guard: [
    'Salt grit got under my helmet strap; turning my head feels like sanding oak.',
    'Anyone who still heads down to the basin after the first bell gets their boot size written down.',
    'Spear shafts take two coats of oil a day—skip one and rust shows up by morning.',
    'When DKB and ALS argue at the checkpoint, our only job is keeping the barricade upright.',
    'Do not ask me what lives inside the Labyrinth Tower; I have never walked past mid-bridge.',
    'The tide does not read guild crests. Waist-deep brine feels the same cold on everyone.',
    'Night watch in thick fog is the worst—three paces out, lantern light hits a white wall.',
    'Swap your cleat soles before they wear smooth; the cliff road rarely grants a second try.',
    'Some swear the third bell runs half a minute late. I prefer leaving two minutes early.',
    'Patrols go out in pairs mostly so nobody stands alone staring too long at the surf.'
  ],
  merchant: [
    'Touch the goods if you like, just wipe the brine off your palms before you salt my linen.',
    'This lot was hauled up at dead low tide—those extra Col are for my knees.',
    'The brass weight was stamped this morning. Doubt it and test it with your own scabbard.',
    'Wind loud enough to make the awning clap, and I am still open. Call that dedication.',
    'Skip the stall next door; their rust oil is thin enough to dress cabbage.',
    'Before every frontline push, smoked fillets vanish down to the last tailfin.',
    'Buy now while the white flag flies; the moment red goes up, I pack up for hot soup.',
    'No credit at this counter unless you bring a signed raid-guild quartermaster chit.',
    'Fog is bad for stock—once the cable cage halts, every dry ration in port jumps a tenth.',
    'Point at what you want; stand here staring too long and I will think you are copying my display.'
  ],
  farmer: [
    'Farming by the sea means bargaining with the wind first and racing the sheep for greens second.',
    'Those stone walls do not keep thieves out—they take the salt wind so the oats do not have to.',
    'Never walk the furrows in heavy morning dew unless you want white salt crust on your cuffs.',
    'Short oat stalks this spring, heavy heads though—enough porridge to carry us through.',
    'Pine makes the best hoe handle; even when your grip slips, it smells clean.',
    'Soil on this slope is thin as flatbread; after every downpour we haul dirt back uphill.',
    'Frontline grain orders came early this year—must be fresh faces at the north camp.',
    'Sheep read weather better than I do; the minute they hug the low wall, I put away the rake.',
    'Half this plot was broken basalt when my grandfather cleared it. Only a quarter left now.',
    'Plant cabbages on the lee side, or the leaves grow tougher than dried kelp.'
  ],
  porter: [
    'Carry a yoke long enough and both shoulders grow matching calluses so the load stays level.',
    'Salt sacks are not the worst weight—try rain-soaked canvas rolls waiting for the cableway.',
    'I never count the whole staircase, only the steps to the next flat stone to rest on.',
    'Cart axle needs grease; half the street hears me coming before I turn the corner.',
    'East rim to west rim costs two tenths more—not for distance, for the crosswind.',
    'Owners always say "set it down gently," as if a crate of basalt knows how to land soft.',
    'One more haul before the red flag goes up and I have earned two bowls of fish soup.',
    'Tie cargo with a slip-hitch so if a wheel skids, you can jump clear in time.',
    'No secrets in hauling—one look at the rut depth tells you who bought four crates of oil.',
    'Never look back on the cliff boards; the plank under your toe matters more than the view.'
  ],
  elder: [
    'When I was young, the tide stain on the refuge niche never reached a grown man’s knee.',
    'Young folk walk too fast now—they are gone before the bell’s echo even finishes.',
    'My left knee beats the brass tide gauge; it knocks before the weather turns.',
    'The first builders up here picked every spot where the wind could not lift a roof slate.',
    'Old tools look plain, sure, but the grip has already learned the shape of your palm.',
    'Two kinds of fog fill this canyon: the kind that lifts, and the kind that swallows voices.',
    'I have outlasted three lighthouse keepers, and all three swore the crystal lens grew harder to polish.',
    'Do not laugh at those rotten pilings; they remember last winter’s storm surge better than we do.',
    'Leave a bed of embers in the stove at night so you do not argue with flint at dawn.',
    'Live long enough and you learn the sea only lends things—it never gives them.'
  ],
  matron: [
    'Sheets hung in the yard pick up a coat of sea salt before they even finish drying.',
    'Leave an iron skillet unoiled for three days here and the handle sprouts orange spots.',
    'Market fillets smell richer today—Ingeborg must have switched to fresh alder wood.',
    'If the children are not home by the first bell, I march straight to the fountain and haul them back.',
    'Starch your hemp thread on a dry day, or the coat seams slacken in the first sea squall.',
    'Heard the two raid guilds spent half of yesterday arguing over how to line up their tents.',
    'A pinch of coarse salt makes fish soup sing, just never use the bitter stuff from the deep pit.',
    'The neighbor’s ewe chewed half my fence slats again; one day I will chase her with a broom.',
    'Once fog rolls in, even the front steps turn slick as greased fish skin.',
    'Shop early for greens—by noon the sea breeze leaves every cabbage limp.'
  ],
  fisher: [
    'A tear in the net is nothing; finding it while hauling the catch is the real trouble.',
    'Fish panic right before dead ebb and swim straight into the mesh on their way back out.',
    'Scrape barnacles off the hull every fortnight, or rowing feels like dragging a millstone.',
    'Today’s east wind pushed the schools into the reef cracks—takes patience to hook one.',
    'Fish smell never washes off my hands; saves time proving who actually goes out on the water.',
    'When gulls skim low over the chop, silverbacks are running right underneath.',
    'Do not stuff fresh catch straight into a pack—unsalted, it softens before you reach town.',
    'Canyon currents bend around the pilings; veterans read the water color, rookies pray.',
    'My bait basket is brined so well even the hermit crabs on the jetty try to climb in.',
    'Reel in by the bell—no fish is fat enough to trade your life for.'
  ],
  walk: [
    'Watch the green moss on this bend; last week I nearly hugged the lamp post.',
    'Just came over from Brinehold too? The cable cage swung hard enough to wake my breakfast.',
    'Salt wind ate half the paint off the signpost, though the arrow still points straight.',
    'That hill ahead looks short until your calves start filing complaints.',
    'Only stepped out for a flask of rust oil and somehow wandered all the way to the outer rim.',
    'Sidewind catches my cloak and slaps it across my face every ten paces.',
    'Heard the north camp is packed lately, though these boots have no business near the front.',
    'Keep one hand near the stone wall when fog drops and you will not step off the rim.',
    'There is a pebble in my left boot, and I refuse to dump it until the next bench.',
    'When sun breaks through on this floor, the flagstones gleam like spilled coarse salt.'
  ],
  buyer: [
    'Three laps around these stalls and I still cannot decide whose oil to trust.',
    'This flask smells sharper than the rest—probably less water cut into it.',
    'Ignore the first price a vendor shouts; stand still a minute and it softens on its own.',
    'Only tagged along while a friend bought cleat boots, and now I am eyeing smoked fillets.',
    'Frontline stalls charge a bit extra, sure, but who has time to trek back to port for supplies?',
    'Bought cheap damp salt once; by evening it set hard enough to use as a paperweight.',
    'Biggest crowd is at this counter—either honest goods or the loudest gossip in port.',
    'Always tug a leather strap for snap; limp cordage will not survive one wet fog.',
    'Only enough Col in my purse for two items; the third can wait till next tide.',
    'Person beside me just cleared four flasks of oil—must be gearing up for the Labyrinth.'
  ],
  crowd: [
    'Live on the cliff long enough and you cannot sleep without the surf humming underneath.',
    'Sky looks polite enough right now; hope it holds off the thick fog till supper.',
    'As long as the bell tower keeps honest time, this port stays steady.',
    'When those frontline blades march past, you can almost feel the paving stones hum.',
    'We re-slated our roof last autumn; gale wind can howl all night and not a drop gets in.',
    'Alley lantern wick ran too short last night and painted a black streak up the stone.',
    'You can always tell a south wind by how sharp the outer-harbor salt smells.',
    'Everyone argues about when the Boss will fall, yet nobody lets their day’s work slip.',
    'Getting a coat fully dry on a single line counts as a fine day on this floor.',
    'Latch the shutters tight at dusk, or the sea wind whistles straight through the frame.'
  ],
  kid: [
    'When I count to the seventh wave, that flat reef disappears completely!',
    'Grown-ups say run on the first bell, except I can outrun the bell!',
    'Look at this salt crystal—shines like rock candy in the sun, tastes awful though.',
    'When I grow up I will run the cable cage and watch everybody shrink to ants.',
    'Stacked six pebbles tall and the wind knocked them over—wind is cheating.',
    'Those raid-guild fighters carry huge swords; do they never snag them on doorframes?',
    'I never fish coins out of the fountain—what if I break somebody’s wish?',
    'A gull stole my bread crust a minute ago and laughed at me from the eaves.',
    'I can do all three bells: dong, dong-dong, and the hurry-up one!',
    'Do not tell my mom I came to the rim—I am still two whole steps from the rail!'
  ],
  cook: [
    'That pot of fish soup has been simmering two hours—even the bones gave up and melted in.',
    'Keep an eye on the hearth; one sea gust down the chimney and the flame throws a tantrum.',
    'Walking the canyon on an empty stomach is asking for trouble; stone stairs will not catch you.',
    'I drop a pinch of toasted salt into the oat porridge—warms your gut straight away.',
    'Fresh from the ladle is scalding hot; gulp it for the bell and I am not refunding your tongue.',
    'This copper ladle has served me six years; the handle shines like a coin.',
    'Frontliners all look the same coming in—no words, just one finger pointed at the soup pot.',
    'The herbs in this broth come from the highland farm, never touched by salt spray.',
    'Lift the pot lid once and every porter on the street slows half a pace.',
    'A full belly swings a cleaner blade—better advice than any guidebook.'
  ],
  salter: [
    'You stepped on my salt. Never mind, it was already on the ground.',
    'Keep your rake teeth even, or the salt crust crumbles into worthless snow.',
    'Dead ebb lasts four hours; slow hands pack up before their boots even dry.',
    'White crust looks pretty at noon, till the glare leaves you blinking spots for an hour.',
    'You can tell a veteran salter by the ankles—cuffs stiff as dried boards.',
    'The dike center is hollow; walk the packed rim or you will sink a boot into brine.',
    'If I finish three pans without hearing a bell, I look straight up at the signaler anyway.',
    'Sharp-edged crystals fetch top Col at the outer harbor; rounded ones drank too much mist.',
    'Brine hitting a cracked knuckle wakes you faster than any bitter tea.',
    'Always carry your wooden rake up to the stone niche; leave it below and the tide owns it.'
  ],
  townsfolk: [
    'These Brinehold steps turn slick in fog; stepping out each morning feels like a dare.',
    'Whenever the cable tower flies white, the whole port walks a beat faster.',
    'Just watched two raid squads sync their watches in the square down to the second.',
    'The smithy hammer rings dawn to dusk—after a while, silence would feel stranger.',
    'Hold your hat on the upper rim, or a gull gets a brand-new nest by noon.',
    'I still glance at the water line every morning even when I never leave town.',
    'Market lanterns shine bright after dark; from the east rim they look like dropped embers.',
    'No secrets keep in Brinehold—brag in the tavern tonight and the whole pier knows by dawn.',
    'Give the bridge statue room on windy days; gusts whip sideways right through the stonework.',
    'If the tower bell ever stopped ringing, half this town would forget when to eat.'
  ]
});

/** 53 outer places x 4 local-only lines (212 lines) */
export const PLACE_LINES_EN = Object.freeze({
  market: [
    'The white paint line on the third mooring post was last year’s peak tide—this year topped it.',
    'Audrey spot-checks two stalls every dawn with her own brass weight, and never the same two twice.',
    'The flagstone in the west corner sits over a hollow drain; carts thump over it like a drum.',
    'Never judge coarse salt from the top of the sack—dig down and check if the edges stayed sharp.'
  ],
  plaza: [
    'The fountain feeds from the highland cistern, so its water stays sweet no matter how high the brine climbs.',
    'Four cobbled roads meet at this ring; in pea-soup fog, people steer by the splash of the basin.',
    'Little Pip counts the new coins at dusk every evening, though he never pockets another soul’s wish.',
    'The east stone bench holds the afternoon sun longest; folks quietly race for it in cold weather.'
  ],
  saltworks: [
    'The lowest two pans crystalize fastest and drown first when the tide turns.',
    'Freya’s brass whistle cuts sharper than the tower bell—once she blows it, nobody goes back for a rake.',
    'The north refuge niche got a fresh hemp ladder last month; climbs clean without splinters now.',
    'Just as the pan drains, the brine blushes faint pink—old hands call that a prime crust coming.'
  ],
  cave: [
    'The thickest crystal pillar overhead brightens on a rising tide half a quarter-hour ahead of the bell.',
    'Rone refuses to burn fish oil in his lamps; says the soot turns the crystal walls dull yellow.',
    'Stand at the second bend and the cavern carries whispers clear from fifteen paces away.',
    'Frontline parties stopping here for supplies like to notch the exit pillar before heading north.'
  ],
  whitefold: [
    'Sea mist stiffens fleece out here; after shearing, every bundle soaks half a day in fresh water.',
    'Greta swears when the flock presses against the north wall, weather turns within thirty minutes.',
    'The south pasture wall uses no mortar—just dry-fitted stone locked tight against ten years of gales.',
    'Caravans from Floor 8 put coin down for spring wool before the shears even come out.'
  ],
  oatrow: [
    'Every haystack on Oatrow wears an old fishing net, or one squall strips half the harvest.',
    'Hanno’s oats grow a hand shorter than inland grain, built to bend under sideways cliff wind.',
    'Under the east boundary stone sits a sealed clay jar of dry seed—safe from sea damp.',
    'At dusk sparrows dive into the stalks in clouds, using the scarecrow’s hat as a lookout post.'
  ],
  ebbchapel: [
    'The chapel bell strikes only once at dead low tide, low enough to sound like it rose from the sea.',
    'Alois cleans around the carved names on the lamp bases so the lettering never wears shallow.',
    'Through the rear window on a clear morning you can trace the silhouettes of South Sea Gate’s statues.',
    'In thick fog the chapel eaves burn one extra lantern to steer lost salters back uphill.'
  ],
  charcoal: [
    'White smoke from Bruno’s kiln means damp wood; blue smoke is the sign to seal the draft.',
    'Klaus will only forge with charcoal from this yard—says other kilns spit sparks under the bellows.',
    'The leeward stone wall stays glossy black year-round and smells faintly of pine resin.',
    'Every batch smolders three full days; crack the kiln early and you only harvest white ash.'
  ],
  oldsluice: [
    'The old sluice gears bite north—older than Brinehold’s own charter records.',
    'Wolf measured the notch where the wheel jammed: eighteen meters to the hair.',
    'Nobody touches the rusted lever beside the gate; no one knows what channel it still opens below.',
    'At ebb tide the masonry seams weep ice-cold water saltier than the canyon surf.'
  ],
  windrow: [
    'The mill blades sweep shadows across the flagstones every few seconds—makes newcomers duck every time.',
    'Emily hires a mason each spring to re-cut the millstone grooves before the flour turns coarse.',
    'Old fishers glance up at this mill before launching; spinning too slow or too fast both mean stay ashore.',
    'Empty flour sacks stacked under the porch double as windbreak cushions for passing travelers.'
  ],
  bellstones: [
    'The shortest standing stone holds the deepest note; press your palm to it and feel the sea shiver.',
    'Egil insists the ring predicts the rising tide four full minutes ahead of the harbor bell.',
    'On foggy nights the stones hum on their own, like a wet finger circling a brass rim.',
    'Grass around the outer circle stays clipped short by the wind spinning off the monoliths.'
  ],
  northpass: [
    'The north beacon basket takes fresh hardwood charcoal every four hours—pine needles first in damp air.',
    'From the parapet rail you can see the Labyrinth spire, with a field of hidden reefs between.',
    'Sigg logs every outbound squad’s headcount and checks them off one by one on the way back.',
    'Inside the arch, raid teams carve their departure dates; the earliest ones are already wind-worn.'
  ],
  shepherd: [
    'Old Ewan keeps only two rules on the peak: fire stays lit, door stays unlocked for anyone lost.',
    'Up this high, morning clouds drift right beneath the front doorstep.',
    'When valley updrafts catch the slope, sheep bells carry two full kilometers down to the fold.',
    'Dried mountain herbs hang under the eaves—Ewan steeps them for frostbitten toes.'
  ],
  basaltpit: [
    'Basalt here splits into six-sided columns on its own; Kaspar says quarrymen only help them relocate.',
    'The treadwheel crane needs four men stepping in rhythm—one miss and the stone swings overhead.',
    'Three thousand columns from this pit built South Sea Gate, and Kaspar still remembers the tally.',
    'After rain the quarry floor pools like black glass, mirroring sky and timber cranes alike.'
  ],
  ropewalk: [
    'One full hemp hawser stretches two hundred paces; sneeze mid-twist and the whole strand starts over.',
    'The hemp core inside the cableway’s main line is spun right here before Marta wraps the steel.',
    'Hot tar hangs in the air year-round—new apprentices taste it in their soup all first week.',
    'Rosa saves the stoutest rope ends for nearby farms; beats new twine for lashing haystacks.'
  ],
  fenstilt: [
    'Every doorsill in Fenstilt bears yearly high-water notches, spaced wider every spring.',
    'When fog buries the boardwalk, Torben tells folks to follow the marsh ducks—they never step off.',
    'House stilts get spliced taller every few years; the oldest timber stubs sit drowned below.',
    'Fine salt foam drifts across the fen, leaving silver ribbons behind every passing skiff.'
  ],
  reedhut: [
    'Cut reeds before they flower—once the plume opens, the stalks turn brittle for thatching.',
    'Sylvie weaves reed baskets tight enough to hold water; port shoppers buy them for live fish.',
    'A roof leak here takes a quarter-hour to mend: wedge a dry reed bundle in and walk away.',
    'Wind through the reed beds sounds so much like rain that travelers pull their hoods up for nothing.'
  ],
  quenchyard: [
    'The smithy hearth sits cold most days, yet the outdoor quench tank never freezes in winter.',
    'Hilde still skims salt off the pool every dawn over the unclaimed blade soaking underneath.',
    'Sunken iron from this yard rings like a bell when struck—any smith knows the temper by ear.',
    'Rows of half-drawn iron bars hang along the wall, each wrapped neat in oiled cloth.'
  ],
  orchard: [
    'Apples off this rim carry a hint of brine; Matilda says plain sweet fruit gets boring after two bites.',
    'That thick stone windbreak stops eight parts of the salt gale, sheltering the richest heather along its foot.',
    'Orchard cider stays sealed until first frost; tap the barrel a day early and the bite is wrong.',
    'Harvest has to finish before the coastal flocks head south, or gulls claim every red crown.'
  ],
  apiary: [
    'Every woven straw hive faces southeast to dodge the salty mist rolling off the west cliff.',
    'Eve’s heather honey pours dark as amber; outsiders keep mistaking it for burnt sugar syrup.',
    'Step softly past the hives—bees have no patience for hurried boots smelling of seawater.',
    'Right before skies clear, scout bees circle the ridge twice before the rest lift out.'
  ],
  swbeacon: [
    'Small as Brandt’s lamp is, line it up with the great lighthouse and ships ride straight down the channel.',
    'On fog nights Brandt rings the handbell till dawn leaves his shoulder numb.',
    'Tide pools beneath the headland trap whole shells whenever the swell drops fast.',
    'Lantern glass gets wiped with fresh water every dusk before salt rime eats half the beam.'
  ],
  herring: [
    'Herring Bay smokes strictly with alder wood—Ingeborg says pine turns the flesh bitter.',
    'One hundred twenty fish per rack; Ingeborg spots a missing gap without ever counting.',
    'Stranger still, there is not a single cat in the bay, yet fillets keep vanishing off the lines.',
    'Downwind you catch the smokehouse scent two hundred paces out; porters always slow down here.'
  ],
  tidegraves: [
    'Every headstone in Tidegraves faces the upper stone niche, as if pointing the way to high ground.',
    'Olga polishes the nameless markers right beside the named ones, burning lamp oil sent from the chapel.',
    'The south row of stone lanterns never blows out thanks to wind baffles an old smith hammered inside.',
    'Rising surf sounds deeper up here, like the whole hillside exhaling with the tide.'
  ],
  rivetpost: [
    'Rivet Post’s blast plates use DKB iron and ALS rivets—hammered together they finally hold back the claws.',
    'Dieter says if you hear clicking after dark, check your boots before the sky—tide crabs climb the rail.',
    'Supply carts roll in every third day; when fog delays them, it is smoked fillet and hot water.',
    'Rows of bent rivets nailed into the timber rail count off each guard’s overdue shift.'
  ],
  southgate: [
    'The iron portcullis takes ninety seconds to drop, so Gerhard makes the watch worry ninety seconds early.',
    'Wind erased the plaque on the left gate statue long ago; nobody remembers whose face it wore.',
    'Open-sea surf thuds heavier through this archway than inside the canyon—shakes right through your heels.',
    'Gate chains take thick rust grease every fifth day, or a single salt grain locks the links.'
  ],
  selight: [
    'The great lighthouse lens was ground from one block of salt crystal, thinning a ring narrower every year.',
    'Two hundred sixteen steps from base to lantern room—Elsa climbs them twice every single day.',
    'Aimed north on a clear night, the beam brushes the stone bridge beneath the Labyrinth Tower.',
    'Gale winds double at the gallery rail; anyone hauling oil up ties their tool pouch to their belt.'
  ],
  pinevale: [
    'Pinevale’s timber chapel holds together without a single iron nail, mortise and tenon against every gale.',
    'Rasmus says the same pine builds ship masts and cradles—one sends folk out, one waits them home.',
    'Resin scent hangs so thick at the village gate that winter coats come off the line smelling of forest.',
    'The brook running through the pines feeds the sawmill downhill, cold enough to chill apples in July.'
  ],
  sawmill: [
    'Stream speed drives the saw blades directly; Nils’s crew just keeps the logs running straight.',
    'Felled trunks float down from the ridge into the boom pond twice as fast as a cart could haul them.',
    'Fine sawdust coats the shed floor—add morning dew and it out-slicks wet moss.',
    'Nils sets aside straight offcut planks for Salters’ Row whenever storm wind lifts an eave.'
  ],
  hunters: [
    'Everyone at Hunters’ Camp knows a cable-wing osprey is diving when the sky goes dead quiet for two beats.',
    'Vera ties shed flight feathers to poles—they read a crosswind shift sooner than any cloth pennant.',
    'Hides on the camp racks get tanned three full times; skip one and salt mist turns them rank.',
    'Those targets by the fire are for throwing-spears and stones—nobody strings a bow on this floor.'
  ],
  saltinn: [
    'Donkeys sleep downstairs, travelers upstairs—Bettina swears donkeys never snore, so downstairs is quieter.',
    'South Sea Gate sits a day and a half down the road; caravans grease their axles here before rolling out.',
    'Bettina sneaks a pinch of amber salt into the house stew—regulars know by the first spoonful.',
    'Merchant badges nailed into the doorpost go back years, the oldest turned green with sea air.'
  ],
  terracefarm: [
    'Twenty-one stone terraces stacked over two generations, and Joren says the mountain still wins.',
    'Irrigation water branches off the sawmill brook; in dry weeks each plot takes turns by the wooden gate notch.',
    'Never weed the grass out of the retaining cracks—pull the roots and rain washes the wall down.',
    'Look back from the top terrace and the hillside reads like green stairs laid into the canyon.'
  ],
  barrow: [
    'Sunrise strikes the barrow stone door only one morning a year; Finn keeps the mark notched on the jamb.',
    'The first pioneers on Floor 15 rest inside—they chose the one ridge that sees the whole canyon.',
    'Finn feeds the watchfire every dusk, not for the living, he says, but so those inside can see the path.',
    'Wind across the summit blows so steady every blade of grass leans east at the same angle.'
  ],
  gullcliff: [
    'When the seabirds lift off the cliff together, you have forty-five minutes before the surge hits.',
    'Bia warns every visitor away from the eggs—nesting gulls hold grudges for half a mile of trail.',
    'All that white crust along the ledge is not salt; stand downwind a moment and you will figure it out.',
    'When dawn mist clears, no lookout on the east rim reads the bay tide line cleaner than this ledge.'
  ],
  eastmill: [
    'Gustav keeps wheat stones and salt stones strictly apart—mix them once and the flour is ruined.',
    'Half the east rim’s bakeries depend on this hopper; when the sails stop, Salt Inn cuts its pies in half.',
    'Calm windless days are Gustav’s favorite—he bolts the door, naps on the porch, and answers nobody.',
    'Fine white dust around the chute prints shoe tracks all the way down to the village bridge.'
  ],
  pineshrine: [
    'The shrine wind chime answers only the west wind; east and south gales leave it stone silent.',
    'Fresh pine boughs replace the archway wreath every spring, and the old needles light the barrow fire.',
    'Julia sweeps fallen leaves yet leaves every patch of moss intact—calls it the shrine’s calendar.',
    'Afternoon light through the pine needles quiets the courtyard till you can hear cones drop.'
  ],
  cliffwalk: [
    'Inspector Max checks three things before anyone heads north: clasps, knots, and boot soles.',
    'On the cliff walkway, boards that creak are honest; the silent plank is the one to skip.',
    'Veterans never glance down into the chasm—keep your eyes on the far wall and your stride stays true.',
    'Wet weather shrinks the handrail rope tight, so Max eases half a turn off the winch after every squall.'
  ],
  saltmine: [
    'Never chip the glowing crystal clusters inside the mine; break one loose and the light dies in thirty seconds.',
    'The ore track runs dead straight—Greta Holm jokes it is the mountain that bends around it.',
    'Miners watch their oil-lamp flames for bad air; the moment the tip turns blue, everybody backs out.',
    'Fresh-cut salt blocks stacked by the portal stay cool enough that miners sit on them at noon.'
  ],
  vanguard: [
    'Blue tents belong to DKB, green tents to ALS, and the long table between them is neutral ground.',
    'Leo spends half his shift merging two wildly different guild attack maps into a single sheet.',
    'The battering ram in the corner still lacks an iron axle—smiths have measured it three times already.',
    'After dusk the camp smells of pine rust-oil and sizzling smoked fillets around every brazier.'
  ],
  lakewatch: [
    'Labyrinth Lake shifts nine minutes and fifteen seconds ahead of the canyon—a number paid for in lives.',
    'Joseph’s ledger is on volume seven; volume one’s high-water mark sits way below today’s.',
    'Even on windless days fine ripples sometimes cross the lake—watchers send runners the instant they see them.',
    'Three different hourglasses line the sill, checking the lag between lake rise and canyon surge.'
  ],
  labferry: [
    'Charon only charges for the trip out; anyone who makes it back to the pier rides home free.',
    'Deep gouges along the ferry keel were not made by rocks, though Charon never says what brushed it.',
    'The last boat casts off before the second bell—miss it by a stride and even your pack stays ashore.',
    'A faded blue rag tied to the piling marks the cutoff; once water licks it, the oars stay stowed.'
  ],
  eastfold: [
    'Whenever the cableway flies red, Eastfold’s packhorses work till dusk without a breather.',
    'Marten’s black sheep have foul tempers, yet their wool weaves the stoutest windproof coats.',
    'That round stone tower was built for pirates back in the old tales—if pirates ever existed here.',
    'At dawn the watering trough faces straight across the gorge, framing the cable cage gliding overhead.'
  ],
  beaconhill: [
    'Light the basket on Beacon Hill and Anchorstone Station slams its floodgates within three minutes.',
    'Sophie’s hardest chore is not watching the bay—it is keeping kindling bone-dry in coastal fog.',
    'From this crest both North Pass and East Rim beacons stay in sight, answering each other spark for spark.',
    'Stone under the brazier is scorched so black even winter frost refuses to settle on it.'
  ],
  tidegauge: [
    'The brass gauge gains a fresh notch every year—Viktor cut three full marks last year alone.',
    'The wooden board above water is for boats; the submerged scale underneath is what Viktor actually reads.',
    'Heinz sends a runner from Brinehold every day to sync watches—not even a second off gets forgiven.',
    'Yellowed tide charts paper the shed walls, each year’s peak creeping closer to the top margin.'
  ],
  westlookout: [
    'The cable cage gives a little dip halfway across the gorge—Hans says that is the main wire taking a breath.',
    'Try cramming an overweight crate aboard and Hans points you straight at Marta to argue it out.',
    'Once the red flag rises on the tower, squad leaders wait behind the rail like everybody else.',
    'Fifty turns of the winch call for fresh grease; skip one and the steel cable shrieks across the whole port.'
  ],
  southfarm: [
    'South Cliff Farm is the only plot on the floor harvesting cabbage in winter, tucked behind its lee wall.',
    'Annika built her garden fence half a plank taller strictly to foil the sheep’s cabbage raids.',
    'Well water here comes up sweet with zero brine—caravans detour off the salt road just to fill canteens.',
    'When warm south air lifts up the cliff at dusk, pale moths drift low across the cabbages.'
  ],
  cloudfarm: [
    'Fog nets strung across Cloudfoot catch two full barrels of fresh water before breakfast.',
    'Hilda shakes the mesh clean before sunrise so trapped salt grains never chew through the hemp.',
    'Up here weather climbs from below—clear blue overhead while a white sea of fog fills the canyon.',
    'Tea brewed from fog water tastes faintly sweet; travelers remember this ridge by the kettle.'
  ],
  driftcamp: [
    'Every roof in Driftwood Camp is an overturned hull—flip it back over and it still floats.',
    'Jonah says the sea never labels what it returns; whatever lands on the shingle belongs to the tide’s mood.',
    'Carved faces nailed along the central driftwood pole were each washed ashore in a different year.',
    'At dead ebb half an iron anchor pokes through the gravel—no storm surge has budged it yet.'
  ],
  saltersrow: [
    'Count the fresh salt sacks outside each doorway and you know which family eats meat tonight.',
    'Kids here swing a short wooden rake before they grow tall enough to see over the salt dike.',
    'Doro’s ledger tracks thirty-seven households; lose half an ounce on a sack and she spots it at a glance.',
    'That pale band along the alley stone is not whitewash—just years of salt sacks leaning dry.'
  ],
  rimfold: [
    'Lena tells every sheep apart by its bell; the instant one goes quiet, she heads for the cliff edge.',
    'Sheep file single-line across the narrow ledge—more disciplined than most adventurers passing through.',
    'The sweetest grass grows right in the rim crevice, which keeps the shepherd sprinting twice a day.',
    'Gale wind makes the timber fence hum low, like somebody bowing a bass fiddle behind the barn.'
  ],
  windgap: [
    'Wind Gap’s mill canvas shreds three times a year; the worn cloth goes straight to patch frontline tents.',
    'Gusts bend sharply inside the notch and flip a traveler’s cloak right over their ears.',
    'Smell scorched timber on the breeze and you know Oskar jammed the brake beam down in a hurry.',
    'The mill base locks straight into solid basalt—only the roof slates rattle when the gale hits.'
  ],
  cragshrine: [
    'Travelers leaving the canyon always glance back at port from this shrine; Jacob remembers every face.',
    'The timber guardrail outside is brand new—locals politely never ask where the old rail went.',
    'That little bronze bell looks modest until the canyon walls throw its echo ten times wider.',
    'Travelers’ copper coins wedged into the stair cracks glint whenever afternoon sun hits the cliff.'
  ],
  eastrim: [
    'Kaitlyn works with two flags only: white sends salters down to the pans, red pulls everyone uphill.',
    'Salters in the basin never check the sky or their watches—they just glance up at her pennant.',
    'Holding a signal pole in full gale feels like tug-of-war with the gorge; her arms ache like timber.',
    'Three carved sockets in the lookout stone hold spare poles so a sudden gust cannot steal them.'
  ],
  ambermine: [
    'Honey-colored salt from this pit trades gram for gram with silver, though nobody knows why it glows amber.',
    'Dominic tells miners never to crack a bubbled crystal—the air trapped inside is older than Brinehold.',
    'Only two people cross the pit bridge at once; the third waits at the rail until the timbers stop groaning.',
    'When low sun angles down the shaft, the whole rock face shines like poured warm honey.'
  ]
});

/** 45 situational lines (exact 1:1 key and count parity with disc/talk.js) */
export const SITUATIONAL_LINES_EN = Object.freeze({
  high_tide: [
    'Brine is climbing the lower steps—heading into the basin now is asking to shake hands with a wave.',
    'Hear that heavy thud off the cliff? Full tide deepens every echo in the canyon.',
    'High water is licking the refuge ledge; glad we hauled the dry rations and rakes up early.'
  ],
  low_tide: [
    'Tide is at dead ebb—salt pans and ferries are running flat out without time for a sip of water.',
    'Best hours for traveling are right now at ebb; once the first bell rings, stay off the floor.',
    'Exposed reefs smell sharp as an opened pickle barrel once the water pulls back.'
  ],
  fog: [
    'Fog this thick hides a neighbor’s hat ten paces away.',
    'In whiteout mist, trust the fountain, the chimes, and the bells—they lie less than eyes.',
    'Worst kind of mist: ten steps out and your cheek and sword hilt are slick with salt beads.'
  ],
  rain: [
    'Sea rain falls sideways here; open an umbrella and you just handed the wind a sail.',
    'Wet flagstones turn treacherous—take corners slow unless you want to land on your seat.',
    'Rainy days pack the charcoal yard and the smithy; everyone finds an excuse to stand near a fire.'
  ],
  night: [
    'Canyon air turns sharp after dark; stick to the lanes where the oil lamps are lit.',
    'Surf carries twice as loud at night—you can even hear the South Gate chains clink from here.',
    'Anyone roaming the outer rim after nightfall is either a raid runner or lost without a lantern.'
  ],
  pre_boss: [
    'Noise from the north Labyrinth Tower has been growing all week; both guilds sound ready to push.',
    'Rust oil and smoked fillets are flying off the stalls—folks are gearing up for that big brute.',
    'Tides have been surging earlier than last year; old fishers wonder if the thing in the gate tower woke up.'
  ],
  post_boss: [
    'Heard the monster in the gate tower finally went down! Even the morning bell sounded lighter.',
    'Word is the Floor 16 gate opens soon, though I am used to the salt wind right here.',
    'With the Boss beaten, folk finally sit down to eat their fish fillets instead of cramming them in packs.'
  ],
  flag_f015_chapel_truth: [
    'Heard Ebb Chapel finally snuffed one of its long-burning lamps, and Alois smiled for the first time all year.'
  ],
  flag_f015_chapel_silence: [
    'All three chapel lamps still burn steady, and Driftwood Camp sent up a coil of fine rope not long ago.'
  ],
  flag_f015_lamb_home: [
    'That stray lamb made it back to Rimfold wearing its mother’s old bell—rings deep across the wind.'
  ],
  flag_f015_lamb_mountain: [
    'Word is Old Ewan’s cabin on the peak gained a lamb, and a bright little bell by the hearth.'
  ],
  flag_f015_blade_forged: [
    'Quenchyard’s forge glowed all night—heard that long-waiting blade finally marched to the front.'
  ],
  flag_f015_blade_waiting: [
    'Hilde hung the blade blank back on the wall with "Wait" etched into it, and kept the hearth lit.'
  ],
  flag_f015_osprey_share: [
    'Herring Bay leaves seven fish on the outer rack for the osprey now, and not a gull dares swoop in.'
  ],
  flag_f015_racks_covered: [
    'Ingeborg roofed the drying racks with reed mats—not one fish missing since, and the smoke holds richer.'
  ],
  flag_f015_map_bridge: [
    'Vanguard Camp set the main push on the stone bridge with ferries on backup; both captains stopped shouting.'
  ],
  flag_f015_map_ferry: [
    'Vanguard Camp chose the steady ferry crossing with scouts on the bridge—not a single name lost off the roster.'
  ],
  flag_f015_map_both: [
    'Once Leo copied the full tide chart onto the battle map, DKB and ALS shared supper in the same tent.'
  ],
  flag_f015_weights_public: [
    'Every stall in the outer harbor hangs Audrey’s brass stamp now—nobody tries shaving weights anymore.'
  ],
  flag_f015_weights_private: [
    'Thirty-seven families in Salters’ Row found unsigned salt-coin pouches at their doors—everyone knew why.'
  ],
  flag_f015_outer_bellstones_done: [
    'Tide Gauge actually wrote the Bell Stones into the official chart; Egil has walked with his chin up all week.'
  ],
  flag_f015_outer_sailcloth_done: [
    'Wind Gap Mill spins clean on fresh canvas now, and Vanguard’s leaky tent got patched with the old cloth.'
  ],
  flag_f015_outer_three_letters_done: [
    'Heard the sentry at Rivet Post got a hot pie back from Salt Inn—stands straighter than his spear now.'
  ],
  flag_f015_outer_ninety_seconds_done: [
    'South Sea Gate’s portcullis is back to ninety seconds flat; Gerhard finally pocketed his hourglass.'
  ],
  flag_f015_outer_amber_lens_done: [
    'The day Elsa tested those three salt crystals at the lighthouse, she swore we are all walking on an ancient seabed.'
  ],
  flag_f015_outer_beacon_chain_done: [
    'When all three beacons lit in sequence, Anchorstone Station slammed its doors faster than the manual allows.'
  ],
  flag_f015_outer_heather_honey_done: [
    'Eve moved her hives behind the orchard wall, and Matilda says the apple blossoms never set so even.'
  ],
  flag_f015_outer_doorsill_marks_done: [
    'After checking the doorsill notches, every household in Fenstilt started cutting timber to raise their stilts.'
  ],
  flag_f015_outer_third_bell_done: [
    'Salters cleared all three pans and pulled out clean on the first bell—Freya did not yell at a single soul.'
  ],
  flag_f015_outer_fountain_coins_done: [
    'After Little Pip fished out his bitten coin, Audrey actually closed her stall early and walked home with him.'
  ],
  flag_f015_outer_first_settlers_done: [
    'The clay jars at Barrow, Pine Shrine, and Crag Shrine hold wheat, salt, and water again; Old Finn looked at peace.'
  ]
});

/** Shopkeeper chatter: 5 stall types + default x 6 situations x 3 lines (zero CJK) */
export const SHOP_CHATTER_EN = Object.freeze({
  stall_general: {
    greet: [
      'Rust oil, smoked fillets, salted bait—check the board and point.',
      'Stock up before the crosswind picks up again.',
      'Shelves restock once a day; tell me what you need.'
    ],
    buy: [
      'Double-wrapped in oiled cloth so the spray stays out.',
      'Good rations save your legs on the outer rim.',
      'Paid in full—watch the tide bells out there.'
    ],
    sell: [
      'Fair condition; four-tenths harbor rate as posted.',
      'Just what my crate was short on—count your Col.',
      'Bought and logged. Bring clean goods back anytime.'
    ],
    broke: [
      'Short a few Col there—come back after a job or two.',
      'Already priced close to cost; cannot shave a single coin.',
      'No tabs at this counter. Bring the Col and I will hold one.'
    ],
    sold_out: [
      'Cleared out for today—next haul rolls in tomorrow morning.',
      'Empty crate right there; not a spare left.',
      'Half a step too late. Try early at low tide tomorrow.'
    ],
    no_buy: [
      'Cannot take that—either you have none to hand over or my buyback purse is dry.',
      'Nothing to trade there, or I do not deal in that line.',
      'No deal on that one; try the main guild depot in town.'
    ]
  },
  stall_fish: {
    greet: [
      'Fresh-smoked fillets still smell of alder wood; fresh catch I buy, never sell.',
      'Bait baskets cured in coarse brine—best thing for a shoreline cast.',
      'Buying rations or selling fresh fish off the line? Set it on the plank.'
    ],
    buy: [
      'Fattest cut on the rack—pairs fine with hot water on the road.',
      'Lid is latched tight so the gulls keep off it.',
      'Packed neat. Full belly handles sea wind better.'
    ],
    sell: [
      'Eyes still clear on that catch—I will take it!',
      'Prime fish; goes straight into the smokehouse out back.',
      'Weighed and paid. Rinse the brine off your hands.'
    ],
    broke: [
      'Not enough Col—these are not minnows scooped by hand.',
      'A few coins short. Go land two fresh fish and sell them to me first.',
      'Short on coin? Smelling the smokehouse is free until you have the Col.'
    ],
    sold_out: [
      'Rack is picked clean today; next smoke batch comes off at dawn.',
      'A porter just walked off with the last one. Come early tomorrow.',
      'All sold out—want fish tonight, cast off the jetty yourself.'
    ],
    no_buy: [
      'I only buy fresh fish and goods matching my board—or my purse ran dry today.',
      'No stock in your pack, or that pushes past my daily buyback limit.',
      'Cannot move that at a fish stall; try the general vendor.'
    ]
  },
  stall_ore: {
    greet: [
      'Weathered steel ore and salt-shell shards—tap them and hear the ring.',
      'Fresh off the mine screen; good for forging blades or patching mail.',
      'Check the grain before buying, and never mix glowing crystal with raw ore.'
    ],
    buy: [
      'Dense chunk there—Klaus will love working that on his anvil.',
      'Tucked in heavy burlap; mind the sharp edges.',
      'Sharp eye. Cleanest vein in today’s cart.'
    ],
    sell: [
      'Decent grade—taking it at four-tenths rate.',
      'Just what the ore cart needed; here is your Col.',
      'Weighed true. Bring more clean rock whenever you dig it.'
    ],
    broke: [
      'Short on Col—ore does not sell by river-stone rates.',
      'Gather the full price first; this stuff is too heavy to haul twice.',
      'Low on coin? Grab a pickaxe and hit the tide hollow yourself.'
    ],
    sold_out: [
      'Bin hit bottom today—fresh mine cart arrives tomorrow morning.',
      'Raid squad bought the whole lot. Check back tomorrow.',
      'Not a shard left; even the dust got swept.'
    ],
    no_buy: [
      'Cannot buy that—either your pack is empty or my daily coin budget is spent.',
      'I deal in ore and shell shards only; anything else sits unsold.',
      'Paid out my full 1,500 Col limit for today—come back tomorrow.'
    ]
  },
  stall_rope: {
    greet: [
      'Fen leather, taut tendons, and cleat boots—the gear that saves ankles on cliff planks.',
      'Tug the hide and test the snap; cheap cordage is a bad gamble.',
      'Need leather, sinew, or cleats? Everything is laid out.'
    ],
    buy: [
      'Dense cleats on those soles—wet flagstones will not throw you now.',
      'Hide is already oiled against sea mist; ready to stitch.',
      'All yours. Pull your knots tight before crossing the cliff walk.'
    ],
    sell: [
      'Clean tanning on that hide—I will take it.',
      'Good spring in that tendon; great for cablework. Here is your Col.',
      'Count it out. Bring more hides whenever you hunt.'
    ],
    broke: [
      'Short a bit of Col—those cleat boots take hours of hand stitching.',
      'Not enough coin; even the cableway crew fights over this stock.',
      'Save up the rest and swing back—good gear is worth waiting for.'
    ],
    sold_out: [
      'Sold every strap today; fresh stock comes in tomorrow.',
      'Last pair walked off on somebody else’s feet. Try tomorrow dawn.',
      'Empty pegs—Ropewalk is still twisting the next batch.'
    ],
    no_buy: [
      'No deal—either you do not carry it or my buyback budget ran out today.',
      'Cannot take that off your hands, or my daily cap is hit.',
      'Out of spare Col for buybacks today; check in tomorrow.'
    ]
  },
  stall_raid: {
    greet: [
      'Frontline prices cost a few Col extra—you are paying not to trek back to port.',
      'Rust oil, fillets, bronze gear core—everything you need before the Labyrinth.',
      'The bell will not wait while you browse; call out what you want.'
    ],
    buy: [
      'Stow it tight and oil your blade before stepping inside.',
      'Keep that gear core safe—rare to get one out to the front.',
      'Come back in one piece so you can buy from me again.'
    ],
    sell: [
      'Frontline eats supplies fast; I will buy it at four-tenths.',
      'Lighter pack means faster footing—count your Col.',
      'Logged and paid. Drop off extra loot anytime.'
    ],
    broke: [
      'Short on Col—frontline depot does not cut corners.',
      'Sell off some extra materials first, then grab your oil.',
      'No coin, no crate. Run a contract and come right back.'
    ],
    sold_out: [
      'The squad ahead of you cleaned me out; supply cart rolls in tomorrow.',
      'Empty crates—even the reserve box is gone.',
      'Out for today. Catch me early before shift change tomorrow.'
    ],
    no_buy: [
      'Frontline buyback purse is spent for today, or you have none to sell.',
      'Cannot take that right now—fresh coin arrives with tomorrow’s cart.',
      'No use for that at the front; try the main port merchants.'
    ]
  },
  default: {
    greet: [
      'Look over the counter and point to what you need.',
      'Just checked stock—everything on the plank is fresh.',
      'Buying or selling, prices are right there on the board.'
    ],
    buy: [
      'Keep a firm grip and watch the tide out there.',
      'Much obliged—stop by whenever you run low.',
      'Wrapped and paid in full.'
    ],
    sell: [
      'Solid condition—here is your Col.',
      'I will take that off your hands, thanks.',
      'Weighed and settled. Bring more next trip.'
    ],
    broke: [
      'A bit short on Col there—come back when your purse is heavier.',
      'Missing a few coins. Maybe sell some materials first?',
      'No credit today—swing back once you have the Col.'
    ],
    sold_out: [
      'All sold out for today—fresh stock arrives tomorrow.',
      'Bin is empty; try again first thing tomorrow.',
      'Last one just went out the door.'
    ],
    no_buy: [
      'Cannot take that right now—either none on hand or buyback limit hit.',
      'No deal on that item, or my purse is empty for the day.',
      'Cannot settle that trade today; check back tomorrow.'
    ]
  }
});
