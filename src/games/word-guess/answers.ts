/** Everyday words the game can pick as the answer. */
export const ANSWERS = `
about above actor adapt admit adopt adult after again agent agree ahead alarm album alert alike alive allow alone along
alter amber amuse angel anger angle angry ankle apart apple apply apron arena argue arise armor aroma arrow aside asset
audio audit avoid awake award aware awful bacon badge badly baker basic basil basin beach beard beast begin being below
bench berry birth black blade blame blank blast blaze blend bless blind blink block bloom board boast bonus boost booth
brain brake branch brand brave bread break brick bride brief bring broad broom brown brush build bunch burst buyer cabin
cable camel canal candy canoe cargo carry catch cause cedar chain chair chalk charm chart chase cheap check cheek cheer
cheese chess chest chief child chili chill chime choir chord cider cigar civic civil claim clash class clean clear clerk
click cliff climb clock close cloth cloud clown coach coast cocoa color comet comic coral couch cough count court cover
crack craft crane crash crawl cream creek crisp cross crowd crown cruel crumb crush crust cubic curry curve cycle daily
dairy daisy dance debut decay delay dense depth diary digit diner dirty ditch diver dizzy dodge donor doubt dough dozen
draft drain drama dream dress drift drill drink drive drown eager eagle early earth easel eight elbow elder elect elite
empty enemy enjoy enter entry equal error essay event every exact exist extra fable faint fairy faith false fancy feast
fence ferry fetch fever fiber field fifth fifty fight final first flame flash fleet flesh float flock flood floor flour
fluid flute focus force forge forty forum found frame fresh front frost frown fruit funny gauge ghost giant given glass
globe glory glove going grace grade grain grand grant grape graph grass grave great green greet grief grill grind group
grove grown guard guess guest guide guitar habit happy harsh haste haunt heart heavy hedge hello hobby honey honor horse
hotel hound house hover human humor hurry ideal image imply index inner input irony ivory jelly jewel joint joker judge
juice jumbo kayak knife knock known label labor large laser later laugh layer learn least leave lemon level lever light
limit linen liver local lodge logic loose lower loyal lucky lunar lunch magic major maker mango maple march marsh match
maybe mayor medal melon mercy merge merit merry metal meter midst might minor model money month moose moral motor mount
mouse mouth movie music naval nerve never newly night noble noise north novel nurse ocean offer often olive onion opera
orbit order other otter outer owner paint panda panel panic paper party pasta patch pause peace peach pearl pedal penny
phase phone photo piano piece pilot pinch pitch pizza place plain plane plant plate plaza point polar porch pouch pound
power press price pride prime print prize proof proud prune pulse punch pupil puppy purse queen quest quick quiet quilt
quite quota quote radar radio raise ranch range rapid ratio reach react ready realm rebel relax reply rhyme rider ridge
right rinse rival river roast robin robot rocky rough round route royal rugby ruler rural salad salsa sandy sauce scale
scarf scene scent scoop scope score scout scrub sense serve seven shade shake shape share shark sharp sheep sheet shelf
shell shift shine shirt shock shore short shout sight silly since skate skill skirt slate sleep slice slide slope small
smart smell smile smoke snack snail snake solar solid solve sound south space spare spark speak speed spell spend spice
spicy spill spoon sport spray stack staff stage stair stamp stand start state steam steel steep stern stick still stone
stool store storm story stove straw strip study style sugar sunny super swamp sweet swift swing sword table taste teach
teeth thank theme there thick thing think third thorn those three throw thumb tiger tight timer title toast today token
tooth topic torch total touch tough towel tower track trade trail train treat trend trial tribe trick truck truly trunk
trust truth tulip twice twist uncle under union unity until upper upset urban usual vague valid value vapor vault video
villa vinyl visit vital vivid vocal voice waist wagon waste watch water weary weave wedge whale wheat wheel where which
while whisk white whole width windy witch woman world worry worth wound wrist write wrong yacht yeast yield young youth zebra
`
  .trim()
  .split(/\s+/)
  .filter((word) => word.length === 5);
