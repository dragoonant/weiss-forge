/**
 * Glossy 2D Anime Collector Illustration Style & 168-Card Visual Subject Catalog for Weiss Forge.
 * Strictly obeys KB Rule 16 (recognisable character appearances) and KB Rule 23 (zero banned style words).
 */

export const AUDITION_STYLES = [
  {
    id: 'ws-glossy-collector',
    name: 'Glossy 2D Anime Collector Splash (Style #5 Lineage)',
    charPrefix:
      'polished vibrant 2D Japanese anime collector key-visual illustration, crisp fine ink linework, luminous cel-shaded highlights, expressive jewel-like anime eyes, dynamic theatrical stage lighting',
    eventPrefix:
      'polished vibrant 2D Japanese anime collector illustration of a dramatic magical item and glowing anime environment, crisp ink linework, radiant cel-shading',
    climaxPrefix:
      'widescreen cinematic 2D Japanese anime film keyframe illustration, sweeping theatrical spotlight drama, crisp fine anime linework, luminous cel-shaded particles and atmospheric bloom',
    suffix:
      'vibrant saturated colors, rich painterly anime background, polished collectible art finish, wordless and untitled, full-bleed edge-to-edge composition',
  },
  {
    id: 'ws-prism-opera',
    name: 'Prismatic Stage Cel',
    charPrefix:
      'high-contrast luminous 2D Japanese anime theater illustration, gleaming prism light shafts, clean sharp lineart, radiant anime portrait',
    eventPrefix:
      'high-contrast luminous 2D Japanese anime illustration of an enchanted artifact in prism light shafts, clean sharp lineart',
    climaxPrefix:
      'high-contrast cinematic 2D Japanese anime climax scene bathed in prism spotlight beams, clean sharp lineart',
    suffix:
      'deep velvet shadows and champagne-gold rim lighting, wordless and untitled, full-bleed',
  },
  {
    id: 'ws-watercolor-novel',
    name: 'Luminous Light-Novel Gouache',
    charPrefix:
      'delicate luminous 2D Japanese light-novel anime illustration, soft layered watercolor and cel shading, delicate ink contours, sparkling eyes',
    eventPrefix:
      'delicate luminous 2D Japanese light-novel illustration of an evocative object and scenery, soft watercolor bloom',
    climaxPrefix:
      'sweeping emotional 2D Japanese light-novel anime scene, glowing dusk sky and soft watercolor bloom',
    suffix:
      'refined anime illustration quality, atmospheric depth, wordless and untitled, full-bleed',
  },
  {
    id: 'ws-cinema-ufotable',
    name: 'High-Budget Anime Film Still',
    charPrefix:
      'high-budget theatrical 2D Japanese anime film character portrait, intense volumetric rim light, flying elemental sparks, razor-sharp anime cel shading',
    eventPrefix:
      'high-budget theatrical 2D Japanese anime film still of a dramatic relic amid volumetric light beams',
    climaxPrefix:
      'high-budget theatrical 2D Japanese anime film climax wide shot, explosive cinematic lighting and motion streaks',
    suffix:
      'theatrical anime production value, dramatic contrast, wordless and untitled, full-bleed',
  },
];

export const DEFAULT_STYLE_ID = 'ws-glossy-collector';

/**
 * Character visual identity descriptors (Rule 16: recognisable subjects with zero trademark/text words).
 * Each entry is [seriesCode, regex, description] so cross-series names (like Aqua / Darkness) never collide.
 */
const CHARACTER_LOOKS = [
  // Hololive
  ['HOL', /Hoshimachi Suisei/i, 'young anime idol singer with glossy azure-blue side-ponytail hair, starry blue eyes, royal sapphire-and-gold celestial concert dress, glowing shooting-star microphone'],
  ['HOL', /Nanashi Mumei/i, 'warm-hearted anime guardian girl with chestnut-brown hair and feather hair ornaments, amber eyes, beige traveler capelet and dark corset dress under twilight sky'],
  ['HOL', /Moona Hoshinova/i, 'tall graceful anime singer with long silver-lavender hair and crescent moon hairpin, violet eyes, sleek indigo-and-white starry stage attire'],
  ['HOL', /Murasaki Shion/i, 'spirited young anime witch girl with silver-white bob hair, golden eyes, playful dark-purple velvet witch outfit with silver moon accents'],
  ['HOL', /Ninomae Ina/i, 'serene artistic anime priestess girl with long dark-violet hair tipped with warm gold, gentle purple eyes, dark scholarly robe and floating golden runes'],
  ['HOL', /Yuzuki Choco/i, 'elegant anime nurse demoness with long blonde wavy hair, small curved dark horns, amber eyes, chic crimson-and-white medical coat'],
  ['HOL', /Anya Melfissa/i, 'poised anime girl with layered apricot-blonde hair, striking golden eyes, intricate ornate crimson-and-gold fantasy dress with gleaming mystic dagger aura'],
  ['HOL', /Shishiro Botan/i, 'cool athletic anime white-lioness girl with silver-white hair, white lion ears, sharp teal eyes, sleek dark-grey tactical streetwear jacket'],
  ['HOL', /Airani Iofifteen/i, 'cheerful artistic anime girl with pastel silver-pink hair and painter beret, bright magenta eyes, colorful artist smock and floating luminous paint splashes'],
  ['HOL', /Takane Lui/i, 'commanding anime strategist woman with sleek rose-pink hair, hawk-like crimson eyes, tailored black-and-gold military dress coat with crimson cape'],
  ['HOL', /Nakiri Ayame/i, 'energetic anime oni swordswoman with silver-white hair, scarlet horns, bright red eyes, crimson-and-white kimono jacket wielding twin glowing katanas'],

  // Bocchi the Rock!
  ['BTR', /Hitori Gotoh/i, 'shy anime guitarist girl with long bright bubblegum-pink hair and yellow-and-blue haircubes, teal eyes, pink track jacket holding a glossy black-and-gold electric guitar'],
  ['BTR', /Nijika Ijichi/i, 'bright cheerful anime drummer girl with golden-blonde side-ponytail hair and triangle hair-ahoge, warm red eyes, casual cream-and-yellow band jacket holding drumsticks'],
  ['BTR', /Ikuyo Kita/i, 'radiant extroverted anime vocalist-guitarist girl with vibrant crimson-red hair, green eyes, stylish street-fashion blouse holding a cherry-red electric guitar'],
  ['BTR', /Ryo Yamada/i, 'cool deadpan anime bassist girl with sleek royal-blue asymmetrical bob hair, golden eyes, stylish dark monochrome shirt holding a vintage white electric bass'],

  // Lycoris Recoil
  ['LRC', /Takina.*Chisato|Chisato.*Takina/i, 'dynamic anime secret-agent duo: blonde bob-haired girl in scarlet pleated uniform with red ribbon beside long straight black-haired girl in midnight-navy pleated uniform, standing back-to-back in warm Tokyo twilight'],
  ['LRC', /Chisato/i, 'cheerful agile anime girl with bright blonde bob hair and crimson ribbon bow, red eyes, crisp scarlet high-collared pleated uniform in dynamic action stance'],
  ['LRC', /Takina/i, 'focused poised anime girl with long straight jet-black hair, deep violet-blue eyes, crisp midnight-navy pleated uniform aiming calmly'],
  ['LRC', /Kurumi/i, 'clever young anime hacker girl with fluffy cream-blonde twin-bun hair, emerald eyes, cozy oversized olive hoodie surrounded by glowing holographic screens'],
  ['LRC', /Mizuki/i, 'relaxed stylish anime woman with warm chestnut shoulder-length hair, hazel eyes, sleek café apron over casual blouse in a cozy sunlit Japanese café'],

  // Rascal Does Not Dream
  ['SBY', /Mai Sakurajima/i, 'graceful poised anime heroine with long silky dark-charcoal hair and subtle hairclip, deep cobalt eyes, elegant tailored school blazer by a breezy coastal railway'],
  ['SBY', /Tomoe Koga/i, 'lively anime girl with warm chestnut medium hair tied on one side, bright hazel eyes, neat cream sweater vest along sunlit Enoshima beach'],
  ['SBY', /Sakuta Azusagawa/i, 'calm thoughtful anime young man with messy brown hair and steady dark eyes, crisp dark school jacket walking along a coastal twilight boardwalk'],
  ['SBY', /Rio Futaba/i, 'intelligent serene anime girl with silver-grey hair and round glasses, white laboratory coat over dark school uniform in a sunlit science room'],
  ['SBY', /Knapsack Kid/i, 'mysterious ethereal young anime girl with long dark hair and wistful blue eyes, white sundress and crimson leather backpack on a shimmering sunlit beach'],

  // Quintessential Quintuplets
  ['5HY', /Yotsuba Nakano/i, 'energetic cheerful anime girl with short orange-peach hair and iconic bright green ribbon headband, emerald eyes, bright smile in sunlit school courtyard'],
  ['5HY', /Nino Nakano/i, 'confident stylish anime girl with rose-pink hair and twin black butterfly ribbons, vibrant blue eyes, fashionable cardigan in warm evening light'],
  ['5HY', /Itsuki Nakano/i, 'earnest dignified anime girl with long salmon-red hair and twin yellow star hairpins, deep blue eyes, neat school blazer'],
  ['5HY', /Miku Nakano/i, 'gentle reserved anime girl with chestnut-red hair covering one eye and signature blue wireless headphones around her neck, soft blue eyes'],

  // KONOSUBA
  ['KS', /Megumin.*Yunyun/i, 'spirited fantasy anime mage duo: dark-haired crimson-eyed girl in pointed black wizard hat and red cloak standing beside long-haired dark-brown rival mage girl in crimson-trimmed tunic'],
  ['KS', /Megumin/i, 'dramatic anime arch-wizard girl with dark brown bob hair, bright crimson eyes, oversized pointed black witch hat, flowing scarlet cape, holding a tall wooden magic staff channeling blazing orange-gold explosion magic'],
  ['KS', /Yunyun/i, 'earnest crimson-clan anime mage girl with long dark-brown twin-braided hair, crimson eyes, crisp white blouse and red-trimmed vest casting shimmering light magic'],
  ['KS', /Aqua/i, 'radiant anime water goddess with long flowing sky-blue hair, sapphire eyes, blue-and-white celestial shawl and golden sash surrounded by sparkling water ribbons'],
  ['KS', /Darkness/i, 'noble tall anime crusader woman with long golden blonde ponytail, bright blue eyes, gleaming silver-and-gold plate armor over black tunic wielding a greatsword'],
  ['KS', /Wiz/i, 'gentle mysterious anime arch-mage woman with wavy chestnut hair covering one eye, violet robes with gold trim, casting shimmering frost crystal magic'],

  // Frieren: Beyond Journey's End
  ['SFN', /Frieren.*Himmel/i, 'poignant fantasy anime pair: silver-haired elven mage with twin-tails and white-and-gold traveler coat standing beside heroic blue-haired swordsman in silver cape amid a glowing field of blue flowers'],
  ['SFN', /Frieren/i, 'serene elven anime mage with long silver-white twin-tails, pointed elf ears, calm jade-green eyes, white-and-gold mage coat with striped scarf holding a crimson-gemmed wooden staff'],
  ['SFN', /Fern/i, 'composed young anime mage girl with long straight deep-violet hair and silver butterfly hairpin, purple eyes, long black travel coat over white dress wielding a sleek dark wooden staff glowing with violet mana'],
  ['SFN', /Himmel/i, 'noble heroic anime swordsman with windswept sky-blue hair, warm cerulean eyes, gleaming silver-white paladin armor and flowing blue cape holding an ornate knight sword'],
  ['SFN', /Eisen/i, 'stalwart bearded dwarf anime warrior with horned silver-iron helmet, thick crimson cloak and heavy iron plate armor gripping a massive battleaxe'],
  ['SFN', /Heiter/i, 'kindly tall anime cleric with neat olive-green hair, warm green eyes, ornate white-and-gold priest vestments glowing with soft golden healing light'],

  // Oshi no Ko
  ['OSK', /\bAi\b|Unshakable Center, Ai|Legendary Idol, Ai|Lies Are Love, Ai/i, 'dazzling legendary anime pop idol with long flowing violet-magenta hair, shimmering star-shaped purple eyes, sparkling crimson-and-white idol stage dress under blazing concert spotlights'],
  ['OSK', /Ruby/i, 'radiant rising anime idol girl with bright golden-blonde side-ponytail hair, luminous star-shaped ruby-red eyes, sparkling idol stage outfit holding a concert microphone'],
  ['OSK', /Kana Arima/i, 'expressive anime actress and idol girl with glossy crimson bob hair and stylish white beret, bright burgundy eyes, chic theatrical stage dress'],
  ['OSK', /Aqua/i, 'sharp intense anime young man with sleek blonde hair, piercing star-shaped cyan eyes, crisp dark tailored theater jacket under moody backstage spotlights'],
  ['OSK', /MEMcho/i, 'bubbly trendy anime idol girl with bright platinum-blonde bob hair, tiny playful dark horn hairband, sparkling amber eyes, vibrant yellow idol outfit'],

  // Chainsaw Man
  ['CSM', /Chainsaw Man|Denji/i, 'fierce anime devil hunter with spiky messy blonde hair, sharp amber eyes, crisp white collared shirt and black tie surrounded by roaring golden-orange metallic saw sparks and crimson action aura'],
  ['CSM', /Power/i, 'wild exuberant anime fiend girl with long strawberry-blonde hair, twin bright red curved horns, striking cross-patterned golden eyes, dark blazer over white shirt wielding a crystallized crimson energy blade'],
  ['CSM', /Makima/i, 'enigmatic composed anime woman with long braided coral-red hair, mesmerizing concentric ringed golden eyes, immaculate white dress shirt, black tie, and long dark trench coat under eerie crimson dusk'],
  ['CSM', /Pochita/i, 'bright orange round fantasy devil companion hound with a gleaming silver chainsaw crest on its forehead and wagging pull-cord tail glowing with warm amber energy'],

  // Sword Art Online
  ['SAO', /Asuna.*Kirito|Kirito.*Asuna/i, 'iconic anime dual-swordsman pair: black-haired boy in midnight-black leather trench coat wielding dark sapphire sword beside chestnut-haired heroine in crimson-and-white knight rapier uniform'],
  ['SAO', /Kirito/i, 'determined anime swordsman with messy jet-black hair, focused dark-grey eyes, sleek midnight-black long coat with silver buckles wielding a luminous night-sky obsidian blade'],
  ['SAO', /Asuna/i, 'graceful anime knight heroine with long flowing chestnut-orange hair braided at the temples, warm hazel eyes, crisp white-and-crimson knights-of-blood tunic wielding a gleaming silver rapier'],
  ['SAO', /Alice/i, 'valiant golden anime integrity knight woman with long golden-blonde hair, brilliant blue eyes, gleaming golden-and-sapphire full plate armor wielding a radiant golden sword surrounded by glowing osmanthus petals'],
  ['SAO', /Sinon/i, 'focused cool anime sharpshooter girl with short teal-cyan hair and twin side clips, ice-blue eyes, sleek white-and-teal futuristic tactical scarf aiming across a twilight skyline'],
  ['SAO', /Argo/i, 'crafty cheerful anime informant girl with curly amber-brown hair, hooded olive cloak, playful golden eyes and tiny whisker face-paint lines'],

  // Overlord
  ['OVL', /Ainz/i, 'imposing skeletal overlord supreme mage in majestic obsidian-and-gold royal sorcerer robes with glowing crimson eye-flames and a radiant crimson orb hovering at his chest, commanding dark purple arcane lightning'],
  ['OVL', /Albedo/i, 'stately raven-haired anime overseer woman with long glossy black hair, curved ivory horns, gleaming golden eyes, flowing pure-white silk gown with spiderweb-lace collar and great dark feathered wings'],
  ['OVL', /Shalltear/i, 'aristocratic crimson-eyed anime vampire guardian with silver-white twin-ponytail hair, ornate burgundy-and-black Victorian ballgown holding a gleaming crimson lance'],
  ['OVL', /Mare/i, 'gentle dark-elf anime druid boy with short golden-blonde hair, heterochromatic green and blue eyes, emerald scale cloak and white woodland tunic holding a gnarled nature staff'],
  ['OVL', /Aura/i, 'energetic dark-elf anime beast-tamer girl with messy blonde twin-tails, heterochromatic eyes, crimson-and-gold vest holding a glowing energy whip'],
  ['OVL', /Demiurge/i, 'suave calculating anime demon strategist in sharp crimson pinstriped suit, gleaming round glasses, dark swept hair, standing before glowing arcane flames'],
  ['OVL', /Cocytus/i, 'towering glacial four-armed insectoid anime samurai guardian clad in frosted ice-blue carapace armor wielding an ornate frosty halberd'],

  // Fate/stay night
  ['FS', /Saber Alter/i, 'commanding dark-armored anime knight woman with pale golden hair, cold amber eyes, obsidian-black and crimson gothic plate armor wielding a blazing violet-black greatsword'],
  ['FS', /Saber/i, 'noble anime knight heroine with braided golden-blonde hair, resolute emerald eyes, gleaming silver-and-royal-blue armored gown raising a radiant golden-light holy sword'],
  ['FS', /Rin/i, 'spirited proud anime mage girl with long raven-black twin-tails, sharp teal eyes, iconic crimson turtleneck sweater and pleated black skirt channeling gleaming ruby-and-sapphire mana jewels'],
  ['FS', /Shirou/i, 'determined anime magus young man with spiky auburn-orange hair, earnest golden-brown eyes, casual blue-and-white raglan shirt projecting twin luminous obsidian-and-ivory curved blades'],
  ['FS', /Sakura/i, 'enigmatic anime heroine with long deep-violet hair and crimson ribbon, soft purple eyes, surrounded by swirling dark crimson-violet shadow ribbons and ethereal moonlit petals'],
];

const SERIES_BACKDROP = {
  HOL: 'glittering starry indigo idol concert theater with radiant spotlight beams',
  BTR: 'cozy glowing Shimokitazawa live-house music stage with warm amber amps and neon stage lights',
  LRC: 'warm atmospheric Tokyo twilight cityscape blending crimson sunset and cobalt dusk',
  SBY: 'breezy sunlit Enoshima coastal railway overlooking sparkling turquoise ocean waves',
  '5HY': 'golden-hour sunlit school rooftop and cherry blossom courtyard',
  KS: 'vibrant fantasy guild town square beneath swirling arcane crimson and sapphire magic',
  SFN: 'serene moonlit medieval fantasy meadow filled with glowing blue-moon flowers and aurora skies',
  OSK: 'dazzling neon-lit idol theater stage with shimmering starlight confetti and velvet curtains',
  CSM: 'gritty crimson-and-amber twilight Tokyo alleyway crackling with explosive spark trails',
  SAO: 'floating crystalline fantasy castle skyline bathed in radiant azure twilight clouds',
  OVL: 'grand obsidian throne hall with towering violet arcane pillars and golden torches',
  FS: 'dramatic moonlit Fuyuki city bridge swirling with golden holy light and violet shadow energy',
};

const COLOR_AURA = {
  YELLOW: 'champagne-gold and sunlit amber luminous aura',
  GREEN: 'emerald-jade and shimmering wind energy aura',
  RED: 'vivid crimson-scarlet and glowing ember aura',
  BLUE: 'celestial sapphire-cyan and crystalline light aura',
};

const SERIES_THEME_PHRASE = {
  HOL: 'celestial idol concert anime world',
  BTR: 'indie rock live-house band anime world',
  LRC: 'tactical Tokyo secret-agent anime world',
  SBY: 'sunlit coastal adolescence anime drama',
  '5HY': 'romantic cherry-blossom high-school anime drama',
  KS: 'vibrant fantasy adventurer comedy anime world',
  SFN: 'serene medieval fantasy elven mage journey',
  OSK: 'glittering Japanese pop-idol theater anime world',
  CSM: 'gritty urban devil-hunter action anime world',
  SAO: 'floating crystalline fantasy sword-art anime world',
  OVL: 'dark majestic gothic fantasy overlord realm',
  FS: 'moonlit urban holy-grail mage battle anime world',
};

const CARD_SCENE_OVERRIDES = {
  // Events (7)
  'BTR/W107-E095a': 'bright bubblegum-pink-haired shy anime guitarist girl comically crouching beside a glowing vintage smartphone and starry concert flyer inside a cozy warm wooden music room, sparkling pastel comic energy',
  'SBY/W114-E073a': 'warm sunlit collection of cherished instant polaroid seaside photographs, seashells, and a gleaming train ticket resting on a wooden Enoshima coastal railing overlooking sparkling turquoise ocean waves',
  '5HY/W101-E047': 'bright cherry-blossom petals swirling across a sunlit Japanese high-school entrance gate with a neatly tied school ribbon and open notebook fluttering in golden spring breeze',
  'SFN/S108-E104': 'serene silver-haired elven anime mage and violet-haired apprentice mage soaring gracefully above sunlit rolling green valleys and silver clouds on glowing luminous mana streams',
  'SAO/S100-E021': 'majestic hundred-floor floating crystalline fantasy fortress island towering through golden-hour clouds with gleaming spires, waterfalls cascading into the azure sky, and soaring light rings',
  'OVL/S99-E047': 'colossal ethereal shadow-violet arcane ritual circle rising over misty obsidian plains as towering majestic dark spectral rams materialize amid swirling purple lightning and crimson moonlight',
  'FS/S77-E071': 'dramatic moonlit shrine courtyard engulfed in swirling crimson-violet ethereal shadow ribbons and luminous glowing blue summoning runes fracturing the midnight mist',

  // Climaxes (24 — widescreen cinematic moments)
  'HOL/W104-E144': 'warm-hearted chestnut-haired anime guardian girl with feather ornaments standing on a grassy hilltop bathed in luminous sunset gold and indigo twilight, gazing at glowing constellations',
  'HOL/W104-E145': 'azure-blue-haired anime idol singer reaching toward a blazing shooting comet across a starry indigo concert stadium packed with glowing sapphire penlights and crystalline stardust',
  'BTR/W107-E097': 'bubblegum-pink-haired anime guitarist girl unleashing an electrifying guitar solo on a glowing live-house stage, blazing crimson-gold spotlight beams and soaring musical light streaks',
  'BTR/W107-E034': 'four anime rock band girls playing together under blazing neon and amber stage spotlights in a packed live-house venue, emotional sweeping guitar sparks and radiant energy waves',
  'LRC/W105-E062': 'blonde bob-haired girl in crimson uniform and long black-haired girl in navy uniform smiling warmly in a sunlit traditional Japanese café with matcha parfaits and warm wooden screens',
  'LRC/W105-E029': 'blonde bob-haired secret agent and long black-haired partner leaping back-to-back across twilight Tokyo rooftops amid golden sparks and sweeping crimson-and-cobalt sunset clouds',
  'SBY/W114-E074': 'graceful long dark-haired anime heroine turning sharply with sparkling cobalt eyes on a windswept Enoshima train platform as golden coastal sunlight gleams across the sea',
  'SBY/W114-E046': 'mysterious dark-haired young anime girl in white sundress and crimson leather backpack standing barefoot along a glowing sunset tide line reflecting golden-pink clouds',
  '5HY/W101-E074': 'rose-pink-haired stylish anime girl with black butterfly ribbons leaning forward playfully in warm sunset classroom light, sparkling golden dust motes and fluttering curtains',
  '5HY/W101-E048': 'cheerful short orange-haired anime girl with bright green ribbon headband smiling radiantly beneath a shower of sunlit cherry-blossom petals on a breezy school rooftop',
  'KS/W76-E026': 'tall blonde armored crusader woman and crimson-eyed witch girl bracing dramatically on a grassy fantasy ridge facing a hilarious golden dust cloud on the horizon, vibrant magic sparks',
  'KS/W76-E098': 'sky-blue-haired water goddess and dark-haired crimson wizard girl staring dramatically at a shimmering arcane explosion fading over a medieval fantasy guild square at sunset',
  'SFN/S108-E110': 'silver-haired elven mage with twin-tails and sky-blue-haired swordsman gazing across a glowing sunrise horizon from a grassy cliffside filled with luminous blue-moon flowers',
  'SFN/S108-E111': 'composed violet-haired young anime mage girl raising her dark wooden staff as radiant violet-and-gold magical rays streak across a serene moonlit cathedral sky',
  'OSK/S107-E031': 'crimson bob-haired anime actress in white beret delivering a dazzling tearful spotlight performance on a velvet theater stage amid glowing golden bokeh lights',
  'OSK/S107-TE12': 'legendary violet-haired anime pop idol with glowing star-shaped eyes striking an iconic center-stage pose amid explosive prismatic concert spotlights, floating stardust, and cheering lightsticks',
  'CSM/S96-E026': 'wild strawberry-blonde horned fiend girl and spiky blonde devil hunter grinning in a sunlit cozy Tokyo apartment window surrounded by warm amber city dusk and floating sparks',
  'CSM/S96-TE09': 'enigmatic coral-red braided woman in long trench coat silhouetted against a colossal glowing crimson twilight skyline with intense golden ringed eyes and drifting ember petals',
  'SAO/S100-E024': 'black-coated dual swordsman and white-and-crimson rapier knight standing side-by-side atop a crystalline sky bridge overlooking a gleaming floating fantasy citadel at sunset',
  'SAO/S100-E099': 'determined jet-black-haired swordsman swinging a glowing obsidian night-sky blade releasing a sweeping crescent wave of azure-and-violet starlight across a twilight castle spire',
  'OVL/S99-E049': 'majestic skeletal sorcerer overlord in obsidian-and-gold robes raising both hands to summon a colossal swirling violet-and-crimson celestial magic circle over dark storm clouds',
  'OVL/S99-E073': 'stately raven-haired horned woman in white silk gown with sweeping black feathered wings standing dramatically amid floating violet flames and moonlit gothic spires',
  'FS/S77-E014': 'noble golden-haired armored knight heroine raising her holy sword high as a colossal pillar of blinding golden-champagne light erupts skyward across a moonlit city river',
  'FS/S77-E016': 'mysterious glowing violet-gold curved mystic dagger slicing through shimmering emerald-and-gold arcane rune chains inside a dramatic moonlit temple hall',

  // Distinct outfit / situation overrides for repeat characters
  'KS/W76-E004': 'noble tall blonde anime woman with bright blue eyes wearing an elegant navy-and-gold floral traditional summer yukata with golden hair ornament at a lantern-lit evening festival',
  'BTR/W107-E083': 'radiant crimson-red-haired anime girl with green eyes wearing a frilly classic black-and-white Japanese café maid uniform holding a silver tray with cheerful sparkling smile',
  'BTR/W107-E006': 'cheerful golden-blonde side-ponytail anime girl wearing a breezy white summer sundress and straw hat beside sparkling ocean waves under bright summer clouds',
  '5HY/W101-E033': 'energetic short orange-haired anime girl with green ribbon headband wearing a stylish festive white-and-emerald stage costume posing cheerfully beneath warm spotlights',
  '5HY/W101-E032': 'energetic short orange-haired anime girl with green ribbon headband wearing a crisp café apron and striped shirt cheerfully serving coffee in a sunlit bakery',
  '5HY/W101-E030': 'energetic short orange-haired anime girl with green ribbon headband wearing a sporty track-and-field jersey leaping joyfully across a sunlit school athletic field',
};

const POSE_VARIATIONS = [
  'three-quarter glance back, windswept hair',
  'heroic low-angle upward spotlight pose',
  'graceful mid-step with fluttering garments',
  'waist-up pose reaching hand into sparks',
  'poised side-profile with glowing rim light',
  'dynamic diagonal action composition',
  'candid close-up framed in warm bokeh',
  'commanding symmetrical collector showcase pose',
];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buildSubjectForCard(card) {
  const backdrop = SERIES_BACKDROP[card.series] || 'dramatic anime theater stage';
  const aura = COLOR_AURA[card.color] || 'radiant spotlight glow';
  const themePhrase = SERIES_THEME_PHRASE[card.series] || 'dramatic anime fantasy world';

  if (CARD_SCENE_OVERRIDES[card.id]) {
    const base = CARD_SCENE_OVERRIDES[card.id];
    if (card.type === 'Climax') {
      return `${base}, sweeping widescreen climactic moment, accented with ${aura}`;
    }
    return `${base}, accented with ${aura}`;
  }

  if (card.type === 'Climax') {
    const charMatch = CHARACTER_LOOKS.find(([series, re]) => series === card.series && re.test(card.name));
    const focal = charMatch
      ? charMatch[2]
      : `dramatic emotional anime key visual from a ${themePhrase}`;
    return `${focal}, sweeping widescreen climactic moment inside ${backdrop}, engulfed in ${aura}, floating luminous petals and dramatic motion streaks`;
  }

  if (card.type === 'Event') {
    return `iconic glowing anime magical artifact and dramatic action scene from a ${themePhrase} set in ${backdrop}, shimmering with ${aura}, intricate sparkling energy rings`;
  }

  const found = CHARACTER_LOOKS.find(([series, re]) => series === card.series && re.test(card.name));
  const charDesc = found
    ? found[2]
    : `expressive anime hero from a ${themePhrase} in dynamic collector pose`;

  const pose = POSE_VARIATIONS[hashString(card.id) % POSE_VARIATIONS.length];
  const levelEnergy =
    card.level === 3
      ? 'unleashing a breathtaking ultimate finishing aura with swirling luminous energy streams'
      : card.level === 2
      ? 'framed by radiant stage spotlights and surging magic embers'
      : card.level === 1
      ? 'with vivid crisp action highlights and glowing sparks'
      : 'with warm cinematic rim light and luminous atmosphere';

  return `${charDesc}, ${pose}, ${levelEnergy}, set against ${backdrop}, accented with ${aura}`;
}

export function buildFullPrompt(card, styleId = DEFAULT_STYLE_ID) {
  const style = AUDITION_STYLES.find(s => s.id === styleId) || AUDITION_STYLES[0];
  const prefix =
    card.type === 'Climax'
      ? style.climaxPrefix
      : card.type === 'Event'
      ? style.eventPrefix
      : style.charPrefix;
  const subject = buildSubjectForCard(card);
  return `${prefix}, ${subject}, ${style.suffix}`;
}
