# 原创卡片插画

使用内置 imagegen 生成 8 张插画图集，前 6 张为四行四列，每格一幅。前 92 格对应卡片密码，第 93 到 96 格用于通用插画。第 7、8 张各有两格，依次为冥王结界波、海龟坏兽加美希尔、灰流丽和次元障壁。程序按卡片密码查找 [映射表](../src/cover-map.js)，不依赖卡片在图鉴中的顺序。本地同密码的 JPG 优先展示，缺图时加载对应图集。未配置专属图的卡按种族、属性和类型选取通用图。图集加载失败后显示图标。

## 图集和生成提示词

前六张生成时用以下共同提示词开头，再接相应的四行场景描述。

```text
Create ONE edge-to-edge SQUARE sprite atlas for a fantasy battle game. 4 columns and 4 rows of exactly 16 equally-sized square illustrations tiled with absolutely no gaps. Align seams exactly at 25%, 50% and 75% both ways. No borders, no text, no numbers, no UI, no typography, no logo, no card frames, no corner icons, no watermarks. Each panel is an independent full-bleed premium Japanese fantasy TCG artwork, inked anime graphic novel action painting, dramatic vibrant backlit sky or cosmic magic background, rich shadows, finely articulated material, clear large silhouettes, polished highlights and dynamic foreshortening. Subject in middle 75% of each tile, readable as a 200 px thumbnail, no characters extending into adjacent tiles. Original designs only, do not copy existing characters or illustrations. Varied poses and contrasting colors. Exactly these subjects in row-major order, reading left to right:
```

### [图集 1](../covers/atlas-1.png)

```text
Top row: a thief's lockpicks and seven golden tools on a folded indigo cloak | emerald energy jamming a spiked jaw trap | eight cyan hexagonal barrier shields in a spell circle | radiant white-bearded sky oracle passing judgement from golden clouds.
Second row: a spear of divine lightning smiting a purple tower | arcane purple energy siphoned into a blue flask | two opposing beams shattering a spell scroll | pile of gold coins and a sly horned merchant's hand proffering a ruby in a dark palace.
Third row: majestic pearl white crystal serpent dragon with electric sapphire eyes roaring, coiling and winged above blue glacier | sleek aerodynamic ivory jet-armored cobalt-eyed wyvern flying towards viewer leaving cyan engine trails above clouds | iridescent blue dragon waking as a magic silver harp floats and radiates waves | mighty radiant silver dragon diving through a golden thunderstorm.
Bottom row: ornate concentric dark purple summoning mandala of arcane geometry | a golden ghostly falcon guardian protecting a mage | two violet translucent twin spellcaster souls united by light | adult master sorcerer and apprentice in indigo and gold robes combining magic under crescent moon.
```

### [图集 2](../covers/atlas-2.png)

```text
Top row: explosive magenta spell blast cast by two robed sorcerers | violet illusion magician multiplying in ethereal smoke | celestial spellcaster sanctuary with a luminous blue gate | black-scaled meteor dragon with crimson eye and stars in its wings soaring through space.
Second row: dark iron dragon with layered gunmetal plating and glowing red horns | obsidian jagged dragon breathing scarlet flames | searing black crimson fireball hurtling through burning air | black dragon-armored masked knight with molten red energy sword.
Third row: adult winged huntress fully clad in silver armor with vermilion plumage | three adult winged huntress sisters in sapphire emerald and red armor in formation | three mirrored silhouettes of a flying falcon in a rainbow kaleidoscope | a mountain aerie of winged hunters at sunset.
Bottom row: miniature adorable silver cyber-serpent with a glowing blue heart core | mechanical arms repair a mecha in a neon foundry | a segmented silver mechanical dragon emerging from a holographic green machine | two identical brass robots being magically duplicated with yellow lightning.
```

### [图集 3](../covers/atlas-3.png)

```text
Top row: dark sinister purple industrial factory mass-producing horned automata | huge golden gauntlet unleashing solar flare | colossal ancient sand titan in pharaoh's golden armor with broken chains in sunbeams | valkyrie in crimson and blue magnetic horseshoe armor, steel wings.
Second row: blue and red magnet poles generating swirling electric force field | heavy armored yellow industrial gear carrier assault mech | lost desert necropolis at violet sunset with golden pyramids | jackal priest holding ghostly spirits above his palms.
Third row: cracked lapis stone tablet of ancient Egypt lit by pale turquoise engraved geometry | sacred golden altar with blue smoke curling to a crown | streamlined masked armored silver cosmic hero with blue energy core leaping through space | fiery explosion behind heroic armored silhouette punching.
Bottom row: twin gold and ice blue bolts of lightning colliding | skyscrapers of a futuristic neon city from a dramatic low angle | fantastical steampunk city with giant exposed clockwork gears | antique bronze gear-powered catapult launching a blazing projectile.
```

### [图集 4](../covers/atlas-4.png)

```text
Top row: two clawed hands trading a purple relic for a gold coin in the underworld | fiery portal in a black gothic fortress | lean brown armored infernal hunter with crossbow in moonlight | towering golden plated horned demon warlord wielding a heavy axe.
Second row: purple samurai commander wearing a red horned kabuto and drawing katana in violet flame | six samurai silhouettes gathered in sunset mist | opalescent white winged celestial dragon haloed in sunbeams descending in judgement | fierce silver armored anthropomorphic wolf with a holy crest and blue aura.
Third row: woman paladin in silver armor brandishing a golden sword beneath a halo | swift green mantis-like soldier with two crossed curved blades | crimson banner with crossed sabers raised above army in mountains | broad general in angular gold and scarlet armor raising a huge saber.
Bottom row: small cute orange folding flip-phone transformer robot with a lit screen face | muscular armored horse-headed underworld warrior with a turquoise polearm | open ancient spellbook summoning a ghostly turquoise hand from the pages | skeletal dragon covered in ragged crimson armor with green ghost fire in its ribs.
```

### [图集 5](../covers/atlas-5.png)

```text
Top row: undead antlered underworld monarch with a violet crown in turquoise ghost flames | spectacular masked dragon knight, obsidian and gilded armor with purple mantle, sweeping horned dragon helmet, blazing scarlet visor, long gilded lance, and a pair of enormous red dragon wings, against swirling solar flare | snarling abyssal dragon with ivory skull head and lightning-blue horns on black scales | black volcanic meteor dragon with blazing orange veins falling from space.
Second row: two opposing red and black winged dragon shadows joining in a brilliant scarlet vortex | opposing orange and sapphire cosmic spirals fusing to a white-hot nexus | elderly wizard scholar holding a glowing orb of two spirals | two steel gauntlets welded together in a blazing amber electric burst.
Third row: twin shadow monsters combining in a black and violet vortex | white and emerald armored winged hero with a single red dragon head gauntlet launching flames | massive golden armored lightning golem with giant fists charged with electricity | gleaming silver halo wing knight with bright golden feather wings rushing through sunlight.
Bottom row: black and crimson horned winged inferno demon knight | stocky stone demon golem with fiery eyes and yellow lightning-cracked fists | silver two-headed mechanical dragon blasting green energy in a blue reactor | three-headed gleaming cybernetic dragon with white segmented necks and a brilliant gold energy storm.
```

### [图集 6](../covers/atlas-6.png)

```text
Top row: towering ancient rusted bronze clockwork titan with a huge clenched gear fist and glowing orange furnace core | whimsical armored steam-train helicopter hybrid with blue rotor | heavy construction drilling robot with massive golden cone drill zooming through rock | adult female futuristic blue armored figure skater with silver blades in frosty dance spin.
Second row: adult female cyber gymnast in full purple and cyan athletic armor doing a graceful aerial flip | a wounded armored swordsman rising from rubble in golden sunrise beams | menacing blue and black futuristic masked vigilante with a red energy core and electrified steel fists | imposing hulking dark violet armored brute with bright crimson clawed gauntlets.
Third row: comically rotund ivory goblin king with huge crown, round eyes and red cape | little goofy green goblin knight in extravagant silver plate wielding a tiny sword | colorful whimsical goblin village with crooked mushroom houses in sunshine | tiny crimson mischief imp grinning with big yellow goggles in red speed lines.
Bottom row: white crystalline feathered dragon with blue horns flying among stars | majestic dark ruby-black wyvern soaring in scarlet sunset | ancient midnight-blue cowled celestial magician with starry cape and a radiant staff | determined knight in steel and gold armor with sword and shield charging on a battlefield.
```

### [图集 7](../covers/atlas-7.png)

```text
One 2:1 wide horizontal two-tile texture atlas, composed of two perfectly square separate original full-bleed fantasy game spell and monster illustrations, edge to edge, side-by-side. Two equal halves each occupy exactly 50 percent width and 100 percent height. No border, no text, no frame or UI. Vivid graphic anime ink and painterly high-end trading-card illustration, sharp silhouettes, cinematic perspective, intense colors, contrasting luminous details, clearly readable small. No existing characters. LEFT HALF: an enormous golden wave of magic shattering a wall of midnight violet hexagonal energy shields in front of a shadowy antlered overlord, shards of purple crystal flying from center of the left square, brilliant golden burst. RIGHT HALF: a huge legendary aquatic armored kaiju snapping turtle bursts out of a wave in the ocean, thunderstorm and foam behind its head. Large turquoise jagged shell of glowing coral crystals, dark sea-green scales, cream belly plates, bronze cheek fins and orange eyes, gaping beak and clawed flippers in a dynamic foreshortened pose. Keep main subject centered in the right square. Completely different background on each side, hard seam exactly at the middle.
```

### [图集 8](../covers/atlas-8.png)

```text
One very wide 2:1 horizontal two-tile fantasy game texture atlas with exactly two equally sized independent SQUARE full-bleed premium Japanese trading-card illustrations. Each half occupies precisely 50 percent of the width, full height. Different backgrounds, no gap, hard seam exactly at center. No text, no frames, no letters, no symbols, no numbers, no logo, no watermarks. Dramatic detailed ink and paint, anime fantasy illustration, saturated backlight, scintillating motes, sharp silhouettes and layered atmospheric depth, centered subjects with bold dark shadows readable at thumbnail scale. Original designs only. LEFT SQUARE: a mythic translucent crimson and ivory phoenix spirit shaped from swirling cherry blossom petals and glowing grey ash flying toward the camera out of an ancient flowering tree, dynamic curving wings, sparkling rose pink blossom tornado, moonlit lake in the distance at misty indigo twilight. No people. RIGHT SQUARE: a colossal luminous three-dimensional iridescent cyan prismatic barrier rising between two clashing dimensions, one with floating orange fire rocks and one with violet crystalline mountains. Dynamic three quarter view of a tall glowing magic wall of transparent glass geometric polygon panels with crackling lightning, flaring dazzlingly at a point of impact in the center of the right-hand square. Dramatic stormy astral sky and radiant indigo spatial rifts behind it. Neither artwork flows into the other.
```
