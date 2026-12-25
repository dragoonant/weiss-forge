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
 */
const CHARACTER_LOOKS = [
  // Hololive
  [/Hoshimachi Suisei/i, 'young anime idol singer with glossy azure-blue side-ponytail hair, starry blue eyes, royal sapphire-and-gold celestial concert dress, glowing shooting-star microphone'],
  [/Nanashi Mumei/i, 'warm-hearted anime guardian girl with chestnut-brown hair and feather hair ornaments, amber eyes, beige traveler capelet and dark corset dress under twilight sky'],
  [/Moona Hoshinova/i, 'tall graceful anime singer with long silver-lavender hair and crescent moon hairpin, violet eyes, sleek indigo-and-white starry stage attire'],
  [/Murasaki Shion/i, 'spirited young anime witch girl with silver-white bob hair, golden eyes, playful dark-purple velvet witch outfit with silver moon accents'],
  [/Ninomae Ina/i, 'serene artistic anime priestess girl with long dark-violet hair tipped with warm gold, gentle purple eyes, dark scholarly robe and floating golden runes'],
  [/Yuzuki Choco/i, 'elegant anime nurse demoness with long blonde wavy hair, small curved dark horns, amber eyes, chic crimson-and-white medical coat'],
  [/Anya Melfissa/i, 'poised anime girl with layered apricot-blonde hair, striking golden eyes, intricate ornate crimson-and-gold fantasy dress with gleaming mystic dagger aura'],
  [/Shishiro Botan/i, 'cool athletic anime white-lioness girl with silver-white hair, white lion ears, sharp teal eyes, sleek dark-grey tactical streetwear jacket'],
  [/Airani Iofifteen/i, 'cheerful artistic anime girl with pastel silver-pink hair and painter beret, bright magenta eyes, colorful artist smock and floating luminous paint splashes'],
  [/Takane Lui/i, 'commanding anime strategist woman with sleek rose-pink hair, hawk-like crimson eyes, tailored black-and-gold military dress coat with crimson cape'],
  [/Nakiri Ayame/i, 'energetic anime oni swordswoman with silver-white hair, scarlet horns, bright red eyes, crimson-and-white kimono jacket wielding twin glowing katanas'],

  // Bocchi the Rock!
  [/Hitori Gotoh/i, 'shy anime guitarist girl with long bright bubblegum-pink hair and yellow-and-blue haircubes, teal eyes, pink track jacket holding a glossy black-and-gold electric guitar'],
  [/Nijika Ijichi/i, 'bright cheerful anime drummer girl with golden-blonde side-ponytail hair and triangle hair-ahoge, warm red eyes, casual cream-and-yellow band jacket holding drumsticks'],
  [/Ikuyo Kita/i, 'radiant extroverted anime vocalist-guitarist girl with vibrant crimson-red hair, green eyes, stylish street-fashion blouse holding a cherry-red electric guitar'],
  [/Ryo Yamada/i, 'cool deadpan anime bassist girl with sleek royal-blue asymmetrical bob hair, golden eyes, stylish dark monochrome shirt holding a vintage white electric bass'],

  // Lycoris Recoil
  [/Takina.*Chisato|Chisato.*Takina/i, 'dynamic anime secret-agent duo: blonde bob-haired girl in scarlet pleated uniform with red ribbon beside long straight black-haired girl in midnight-navy pleated uniform, standing back-to-back in warm Tokyo twilight'],
  [/Chisato/i, 'cheerful agile anime girl with bright blonde bob hair and crimson ribbon bow, red eyes, crisp scarlet high-collared pleated uniform in dynamic action stance'],
  [/Takina/i, 'focused poised anime girl with long straight jet-black hair, deep violet-blue eyes, crisp midnight-navy pleated uniform aiming calmly'],
  [/Kurumi/i, 'clever young anime hacker girl with fluffy cream-blonde twin-bun hair, emerald eyes, cozy oversized olive hoodie surrounded by glowing holographic screens'],
  [/Mizuki/i, 'relaxed stylish anime woman with warm chestnut shoulder-length hair, hazel eyes, sleek café apron over casual blouse in a cozy sunlit Japanese café'],

  // Rascal Does Not Dream
  [/Mai Sakurajima/i, 'graceful poised anime heroine with long silky dark-charcoal hair and subtle hairclip, deep cobalt eyes, elegant tailored school blazer by a breezy coastal railway'],
  [/Tomoe Koga/i, 'lively anime girl with warm chestnut medium hair tied on one side, bright hazel eyes, neat cream sweater vest along sunlit Enoshima beach'],
  [/Sakuta Azusagawa/i, 'calm thoughtful anime young man with messy brown hair and steady dark eyes, crisp dark school jacket walking along a coastal twilight boardwalk'],
  [/Rio Futaba/i, 'intelligent serene anime girl with silver-grey hair and round glasses, white laboratory coat over dark school uniform in a sunlit science room'],
  [/Knapsack Kid/i, 'mysterious ethereal young anime girl with long dark hair and wistful blue eyes, white sundress and crimson leather backpack on a shimmering sunlit beach'],

  // Quintessential Quintuplets
  [/Yotsuba Nakano/i, 'energetic cheerful anime girl with short orange-peach hair and iconic bright green ribbon headband, emerald eyes, bright smile in sunlit school courtyard'],
  [/Nino Nakano/i, 'confident stylish anime girl with rose-pink hair and twin black butterfly ribbons, vibrant blue eyes, fashionable cardigan in warm evening light'],
  [/Itsuki Nakano/i, 'earnest dignified anime girl with long salmon-red hair and twin yellow star hairpins, deep blue eyes, neat school blazer'],
  [/Miku Nakano/i, 'gentle reserved anime girl with chestnut-red hair covering one eye and signature blue wireless headphones around her neck, soft blue eyes'],

  // KONOSUBA
  [/Megumin.*Yunyun/i, 'spirited fantasy anime mage duo: dark-haired crimson-eyed girl in pointed black wizard hat and red cloak standing beside long-haired dark-brown rival mage girl in crimson-trimmed tunic'],
  [/Megumin/i, 'dramatic anime arch-wizard girl with dark brown bob hair, bright crimson eyes, oversized pointed black witch hat, flowing scarlet cape, holding a tall wooden magic staff channeling blazing orange-gold explosion magic'],
  [/Yunyun/i, 'earnest crimson-clan anime mage girl with long dark-brown twin-braided hair, crimson eyes, crisp white blouse and red-trimmed vest casting shimmering light magic'],
  [/Aqua/i, 'radiant anime water goddess with long flowing sky-blue hair, sapphire eyes, blue-and-white celestial shawl and golden sash surrounded by sparkling water ribbons'],
  [/Darkness/i, 'noble tall anime crusader woman with long golden blonde ponytail, bright blue eyes, gleaming silver-and-gold plate armor over black tunic wielding a greatsword'],
  [/Wiz/i, 'gentle mysterious anime arch-mage woman with wavy chestnut hair covering one eye, violet robes with gold trim, casting shimmering frost crystal magic'],

  // Frieren: Beyond Journey's End
  [/Frieren.*Himmel/i, 'poignant fantasy anime pair: silver-haired elven mage with twin-tails and white-and-gold traveler coat standing beside heroic blue-haired swordsman in silver cape amid a glowing field of blue flowers'],
  [/Frieren/i, 'serene elven anime mage with long silver-white twin-tails, pointed elf ears, calm jade-green eyes, white-and-gold mage coat with striped scarf holding a crimson-gemmed wooden staff'],
  [/Fern/i, 'composed young anime mage girl with long straight deep-violet hair and silver butterfly hairpin, purple eyes, long black travel coat over white dress wielding a sleek dark wooden staff glowing with violet mana'],
  [/Himmel/i, 'noble heroic anime swordsman with windswept sky-blue hair, warm cerulean eyes, gleaming silver-white paladin armor and flowing blue cape holding an ornate knight sword'],
  [/Eisen/i, 'stalwart bearded dwarf anime warrior with horned silver-iron helmet, thick crimson cloak and heavy iron plate armor gripping a massive battleaxe'],
  [/Heiter/i, 'kindly tall anime cleric with neat olive-green hair, warm green eyes, ornate white-and-gold priest vestments glowing with soft golden healing light'],

  // Oshi no Ko
  [/\bAi\b|Unshakable Center, Ai|Legendary Idol, Ai|Lies Are Love, Ai/i, 'dazzling legendary anime pop idol with long flowing violet-magenta hair, shimmering star-shaped purple eyes, sparkling crimson-and-white idol stage dress under blazing concert spotlights'],
  [/Ruby/i, 'radiant rising anime idol girl with bright golden-blonde side-ponytail hair, luminous star-shaped ruby-red eyes, sparkling idol stage outfit holding a concert microphone'],
  [/Kana Arima/i, 'expressive anime actress and idol girl with glossy crimson bob hair and stylish white beret, bright burgundy eyes, chic theatrical stage dress'],
  [/Aqua/i, 'sharp intense anime young man with sleek blonde hair, piercing star-shaped cyan eyes, crisp dark tailored theater jacket under moody backstage spotlights'],
  [/MEMcho/i, 'bubbly trendy anime idol girl with bright platinum-blonde bob hair, tiny playful dark horn hairband, sparkling amber eyes, vibrant yellow idol outfit'],

  // Chainsaw Man
  [/Chainsaw Man|Denji/i, 'fierce anime devil hunter with spiky messy blonde hair, sharp amber eyes, crisp white collared shirt and black tie surrounded by roaring golden-orange metallic saw sparks and crimson action aura'],
  [/Power/i, 'wild exuberant anime fiend girl with long strawberry-blonde hair, twin bright red curved horns, striking cross-patterned golden eyes, dark blazer over white shirt wielding a crystallized crimson energy blade'],
  [/Makima/i, 'enigmatic composed anime woman with long braided coral-red hair, mesmerizing concentric ringed golden eyes, immaculate white dress shirt, black tie, and long dark trench coat under eerie crimson dusk'],
  [/Pochita/i, 'bright orange round fantasy devil companion hound with a gleaming silver chainsaw crest on its forehead and wagging pull-cord tail glowing with warm amber energy'],

  // Sword Art Online
  [/Asuna.*Kirito|Kirito.*Asuna/i, 'iconic anime dual-swordsman pair: black-haired boy in midnight-black leather trench coat wielding dark sapphire sword beside chestnut-haired heroine in crimson-and-white knight rapier uniform'],
  [/Kirito/i, 'determined anime swordsman with messy jet-black hair, focused dark-grey eyes, sleek midnight-black long coat with silver buckles wielding a luminous night-sky obsidian blade'],
  [/Asuna/i, 'graceful anime knight heroine with long flowing chestnut-orange hair braided at the temples, warm hazel eyes, crisp white-and-crimson knights-of-blood tunic wielding a gleaming silver rapier'],
  [/Alice/i, 'valiant golden anime integrity knight woman with long golden-blonde hair, brilliant blue eyes, gleaming golden-and-sapphire full plate armor wielding a radiant golden sword surrounded by glowing osmanthus petals'],
  [/Sinon/i, 'focused cool anime sharpshooter girl with short teal-cyan hair and twin side clips, ice-blue eyes, sleek white-and-teal futuristic tactical scarf aiming across a twilight skyline'],
  [/Argo/i, 'crafty cheerful anime informant girl with curly amber-brown hair, hooded olive cloak, playful golden eyes and tiny whisker face-paint lines'],

  // Overlord
  [/Ainz/i, 'imposing skeletal overlord supreme mage in majestic obsidian-and-gold royal sorcerer robes with glowing crimson eye-flames and a radiant crimson orb hovering at his chest, commanding dark purple arcane lightning'],
  [/Albedo/i, 'stately raven-haired anime overseer woman with long glossy black hair, curved ivory horns, gleaming golden eyes, flowing pure-white silk gown with spiderweb-lace collar and great dark feathered wings'],
  [/Shalltear/i, 'aristocratic crimson-eyed anime vampire guardian with silver-white twin-ponytail hair, ornate burgundy-and-black Victorian ballgown holding a gleaming crimson lance'],
  [/Mare/i, 'gentle dark-elf anime druid boy with short golden-blonde hair, heterochromatic green and blue eyes, emerald scale cloak and white woodland tunic holding a gnarled nature staff'],
  [/Aura/i, 'energetic dark-elf anime beast-tamer girl with messy blonde twin-tails, heterochromatic eyes, crimson-and-gold vest holding a glowing energy whip'],
  [/Demiurge/i, 'suave calculating anime demon strategist in sharp crimson pinstriped suit, gleaming round glasses, dark swept hair, standing before glowing arcane flames'],
  [/Cocytus/i, 'towering glacial four-armed insectoid anime samurai guardian clad in frosted ice-blue carapace armor wielding an ornate frosty halberd'],

  // Fate/stay night
  [/Saber Alter/i, 'commanding dark-armored anime knight woman with pale golden hair, cold amber eyes, obsidian-black and crimson gothic plate armor wielding a blazing violet-black greatsword'],
  [/Saber/i, 'noble anime knight heroine with braided golden-blonde hair, resolute emerald eyes, gleaming silver-and-royal-blue armored gown raising a radiant golden-light holy sword'],
  [/Rin/i, 'spirited proud anime mage girl with long raven-black twin-tails, sharp teal eyes, iconic crimson turtleneck sweater and pleated black skirt channeling gleaming ruby-and-sapphire mana jewels'],
  [/Shirou/i, 'determined anime magus young man with spiky auburn-orange hair, earnest golden-brown eyes, casual blue-and-white raglan shirt projecting twin luminous obsidian-and-ivory curved blades'],
  [/Sakura/i, 'enigmatic anime heroine with long deep-violet hair and crimson ribbon, soft purple eyes, surrounded by swirling dark crimson-violet shadow ribbons and ethereal moonlit petals'],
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

export function buildSubjectForCard(card) {
  const backdrop = SERIES_BACKDROP[card.series] || 'dramatic anime theater stage';
  const aura = COLOR_AURA[card.color] || 'radiant spotlight glow';
  const themePhrase = SERIES_THEME_PHRASE[card.series] || 'dramatic anime fantasy world';

  if (card.type === 'Climax') {
    const charMatch = CHARACTER_LOOKS.find(([re]) => re.test(card.name));
    const focal = charMatch
      ? charMatch[1]
      : `dramatic emotional anime key visual from a ${themePhrase}`;
    return `${focal}, sweeping widescreen climactic moment inside ${backdrop}, engulfed in ${aura}, floating luminous petals and dramatic motion streaks`;
  }

  if (card.type === 'Event') {
    return `iconic glowing anime magical artifact and dramatic action scene from a ${themePhrase} set in ${backdrop}, shimmering with ${aura}, intricate sparkling energy rings`;
  }

  const found = CHARACTER_LOOKS.find(([re]) => re.test(card.name));
  const charDesc = found
    ? found[1]
    : `expressive anime hero from a ${themePhrase} in dynamic collector pose`;

  const actionFlavor =
    card.level === 3
      ? 'unleashing a breathtaking ultimate finishing aura with swirling luminous energy streams'
      : card.level === 2
      ? 'in a heroic poised battle stance framed by radiant stage spotlights'
      : card.level === 1
      ? 'in a dynamic mid-action forward lunge with crisp motion highlights'
      : 'in an expressive close-up three-quarter portrait with warm cinematic rim light';

  return `${charDesc}, ${actionFlavor}, set against ${backdrop}, accented with ${aura}`;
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
