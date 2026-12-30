# Product specification

This is the reference for what we are building and why. If a feature conflicts with this document, change the feature, or deliberately change the document.

Items are marked where it matters:

- **Agreed**: settled; needs a good reason to revisit.
- **Proposed**: the current working assumption, not yet confirmed.
- **Open**: needs a decision.

## Vision

A website full of browser games that children choose to play because they are fun. Making progress requires, and teaches, core maths and English.

## Core philosophy (Agreed)

### 1. The game comes first

We make fun games that happen to run on maths and English. We do not make lessons or quizzes with a game attached.

### 2. The learning is the mechanic

The concept being taught should be what the player is already doing to have fun, never a question that interrupts play.

Two checks for every game idea:

1. **Is it fun in its own right?** Would a child enjoy the running, smashing, building or silliness even if they didn't notice the learning?
2. **Is the learning part of the play?** If the maths or English could be swapped for any other quiz question without changing the game, it is a toll booth, and the idea needs rethinking.

For example, choosing between a `+5` and a `×2` gate to grow your army passes. Stopping to answer "what is 3 + 4?" before you can carry on does not.

### 3. Knowledge wins, not dexterity

Winning depends only on understanding the concepts being taught. No game should need fast reflexes, precise aim or advanced gaming skill. Where an original game relies on these, we slow it down, make it turn-based or automate that part.

### 4. Wrong answers are entertaining

Mistakes have funny, low-stakes consequences that make a child want another go and hint at what to try next. No red crosses, buzzers or scolding. Success must still be the more satisfying outcome, so that failing on purpose isn't the best part of the game.

### 5. Forgiving, and rarely rushed

A child who mostly understands should mostly win. One mistake should never lose a level by itself. Games wait for the player to decide rather than running out the clock. A game built on a chase or a battle, such as Skeleton Slash, can hurry them along as part of its story (UX-201).

### 6. A world to play in

Give children a scenario to role play, such as leading an army of knights to storm a skeleton castle. Abstract shapes and faceless crowds are less inviting. It doesn't need one identifiable main character, only a situation they can imagine being part of.

### 7. Cartoon violence is welcome, but no guns

Sword fights, arrows, bonking and smashing are fun, and we encourage them. Medieval and fantasy weapons are fine. **No guns, in any game.** Keep it slapstick: comic "CLANG!"s and characters flying off bridges, not blood or realism.

### 8. Free and safe

- No ads.
- Completely free and open source.

## Audience (Agreed)

- **Primary:** children aged around 6.
- **Secondary:** younger and older children, through adjustable difficulty.

Many children of this age cannot reliably read instructions. Games must be understandable through demonstration, icons and voice. Reading is required only where reading is the skill being practised.

## Product requirements

### Platforms (Agreed)

Games work well on phones, tablets and computers, with touch, mouse and keyboard all supported. Phones held upright are the main target, so design for them first.

### Look and feel (Agreed)

It should look good enough to stand beside the commercial games children already play.

Every game sits inside the same shell, so buttons, results, levels and settings work the same way everywhere. The rules are in the [UX principles](design/ux-principles.md), and the parts are in the [UI Kit](design/ui-kit.md).

### Difficulty (adjustable: Agreed; approach: Proposed)

- Base difficulty on skills, such as "number bonds to 10", rather than age.
- Adjust quietly according to how the child is doing, with an override for parents.
- Start each game at the first level for the child's school year, which grown-ups can set. Easier levels stay open. It never hides levels, or moves a child back.
- Hide a game from the front page if all its levels are for older children than the school year chosen. Grown-ups can turn this off. A game is never hidden for being too easy.
- Design levels so that guessing alone doesn't win. For example, reward several good choices in a row.

### Curriculum (Agreed)

Follow the national curriculum in England first, starting with Reception to Year 2. Reception follows the early learning goals. The USA goes from Kindergarten to Grade 2, and follows the Common Core. Some states have standards of their own. Scotland goes from Primary 1 to Primary 3, and follows Curriculum for Excellence. Wales goes from Reception to Year 3, and is gentler than England in each year. It is in English only for now. Northern Ireland goes from Primary 1 to Primary 4, and the levels for its first two years stay within 10. The curriculum is a setting, which starts on the one that matches the browser's language. British English starts on England, because browsers don't say which part of the UK they're in. Games take their skills and number ranges from it.

### Languages and regions (Agreed)

Support children from different English-speaking countries from the start. Other languages are a stretch goal, where a game's concept allows.

This goes beyond translating text. The following can vary by locale:

- spelling (colour/color) and vocabulary (maths/math)
- letter names (zed/zee), accents, phonics and rhymes
- currency and units
- school years and curriculum order

Word lists and audio therefore belong to a locale and are not hard-coded into games. English games may need different content per locale, not just translated content.

### Audio (Proposed)

Phonics needs recorded sounds, because browser text-to-speech is poor at isolated sounds such as "sh".

### Privacy (Proposed)

No accounts and no tracking. Progress is saved only on the device. The web host may keep its own security logs, which we tell parents about in the settings.

### Borrowing from existing games (Proposed)

We take inspiration from the mechanics of games children enjoy, but use our own names, sound and level designs. Art is either our own or free to use (see [Technology](#technology-proposed)).

## Games

### First three (Proposed, in build order)

#### 1. Bridge army

Lead an army of knights across a bridge, choosing gates that grow or shrink it, then storm the skeleton castle at the end.

- **Status:** first prototype built, with the working title Knight Bridge.
- **Teaches:** adding, subtracting, doubling and comparing amounts. In England, Reception stays within 10 and has no minus signs, Year 1 meets the minus sign within 10 and then stays mostly within 20, and Year 2 adds tens and two-digit numbers, up to 60.
- **Why it fits:** the numbers are visible. Choosing `+5` makes five more soldiers appear.
- **Tens and ones:** ten knights join up to become a giant, so the army always shows its own place value.
- **Fighting:** skeletons charge at the army between gates, block lanes, and guard caged knights worth rescuing. Each skeleton knocks out one knight, so every fight is a subtraction the player can see.
- **Rewards:** winning earns new swords and helmets, which get sillier over time. Players can also choose their knights' colours and the captain's face.
- **No rush:** the crowd waits at each pair of gates until the player picks a side.
- **Controls:** a swipe counts by its direction, wherever it starts. Tapping a side and the arrow keys also work.
- **Levels:** the level is always on screen. Playing well moves up a level, and losing never moves down one. Between games, players can go back to any level they have reached.
- **No giveaways:** helpful and unhelpful gates look the same, because colour-coding them would replace the maths.
- **Forgiving:** any one mistake can be recovered from, however big, and often a second one too. Getting about four in five choices right should win about four times in five.
- **Guessing doesn't pay:** at most 40% of routes win, and always picking the biggest number never does.
- **When you get it wrong:** the army is smaller, but the run continues. If the castle survives, the game shows how many more were needed and offers the same castle again.
- **Why first:** it has the most instant appeal.

#### 2. Word wizard

A wizard battles along a path through skeleton land. Everything in the way has its word floating above it. Changing a letter is the attack: a skeleton's **bat** becomes a **hat**, and drops over his eyes.

- **Status:** first version built: level 1, with 15 words to make. The numbers below are a starting point.
- **Teaches:** phonics, spelling and reading short words.
- **Why it fits:** spelling is the magic power.
- **A turn:** the wizard stops at a problem and waits. The player picks one of four or five letters, sees the new word, and casts it. They can swap letters freely until they cast.
- **Fights:** about two in every three problems. Two or three of the letters make real words, and every real word wins in its own way. A **cat** chases the skeleton off, and a **rat** runs up his armour.
- **Obstacles:** the rest. One thing is needed, shown as a picture in the wizard's thought bubble, and the player works out how to spell it. At a river with a **dog**, make a **log**.
- **Spells:** a round has 12. Six problems need one each, and the skeleton king at the end needs three, which leaves three to spare. Any left over make the ending bigger. If there are too few, the king laughs, and the player can try the same path again.
- **When you get it wrong:** a real word that doesn't help still appears, does something silly and wanders off. The game says what it is, so that it isn't mistaken for a made-up word.
- **Made-up words:** each becomes a small, silly monster of its own. The game always makes clear that it isn't a real word: the letters turn purple and wobble, a note says "Not a real word!", and the voice says so too. A test checks that no made-up word is in the dictionary. Year 1 children in England practise reading made-up words, and other countries test reading with them too. If a new curriculum doesn't suit them, the spell can fizzle out instead.
- **No giveaways:** the new word is read aloud only after it is cast, so the player has to read it first. The letters all look alike.
- **Guessing doesn't pay:** in a simulation, choosing at random won about 17% of rounds. A player who knows about three words in five, and guesses the rest, won about 91%.
- **Levels:** change the first letter (bat, cat), then the last (cat, cap), then the middle (cat, cot). After that come two letters with one sound (hip, ship), several steps in a row (cat, cot, dot, dog) and magic E (cub, cube).
- **Words:** each problem offers chosen letters, so every real word a player can make has its own art and ending. Rude words, and "gun", are never possible.
- **Other languages:** each needs words of its own, because "pan" to "fan" only works in English. Scenes are named after what they show, and each language says which of its words plays them.
- **First version:** level 1 only, to find out whether casting is fun. Every round has the same six problems in a new order. Whole words use the browser's voice. Single letter sounds need recordings, and can come later.
- **Why second:** it tests whether English can be as much fun as maths.

The words in the first version. A dog can also become a hog or fog, which don't help:

| Problem | Starts as | Can become |
| --- | --- | --- |
| Fight | bat | cat, hat, rat |
| Fight | pan | fan, van |
| Fight | bug | rug, jug, mug |
| Fight | cap | nap, zap, map |
| Obstacle: a river | dog | log |
| Obstacle: a high wall | fox | box |

#### 3. Tower hero

Your hero has a strength number, and so does each monster in the tower. Beat a weaker monster to absorb its strength. The puzzle is finding the right order.

- **Teaches:** comparing, adding and planning ahead.
- **Why it fits:** the strength numbers are the whole strategy.
- **Why third:** it is probably the simplest to build, and its difficulty should scale from about age 5 to 10.

### Other candidates

| Game | Idea | Teaches |
| --- | --- | --- |
| Skeleton Slash | Skeletons with numbers march towards your knights. Slash through some that add up to the king's number exactly, by drawing a line or tapping, and they all fly into him. Anybody with nobody to add up with gets a partner next, so there are always pairs to find, until the later levels bring in adding three. The number stays the same for a whole round. A swipe counts only if the whole of it makes the number, and a wrong one shows the sum beside the number and how far off it was. Going over makes everybody hop closer, so guessing loses. They slow to a creep near the knights, because the challenge is the adding and not the speed. The first win on each level gives a new helmet or sword. Built, and on the front page. | Number bonds to 10 and 20, then adding three numbers |
| Stop the Bones | Tower defence. Skeletons with numbers march along a path to the castle, and you choose which archers stand beside it. Each archer takes their number off everybody who passes, and a skeleton is only beaten at exactly nothing. An arrow that’s too big bounces off. The archers who beat one gang never beat the next, so they have to be moved while the skeletons march. After each wave you turn one archer gold. If somebody gold helps to beat a gang, every gang on the path blows up. If not, that gang still goes and you carry on. Going gold is a gift and never a demand: the skeletons are the same whoever you choose, and every gang can be beaten with a plain sum. The first gang after the first gold can always be made in two ways, with the gold archer and without, so the reward is for finding another way to make the same number. The king comes on his own at the end, and has to be beaten properly. The next gang waits at the far end until the last one is dealt with. Then it stands still until you move an archer, however long that takes, and an arrow points at each archer in turn if you haven’t for a while. After that it hardly moves until you’ve had a guess. It charges by itself as soon as the right archers are in place, in every wave, so a player who works it out never has to press a button. If the guess is wrong, it walks. The big button calls the next gang early, with whoever is there, and can’t be pressed until you’ve moved somebody, because the archers who beat one gang never beat the next. If archers who let a gang past happen to be right for the next one, it comes by itself after a while. It used to speed things up too, but it looked like a video player’s, and a player who wanted to pause kept pressing it. After one wrong guess, the right archers have to wait a moment before it charges. After two, the gang walks up without saying whether you’re right, and the big button is the way to hurry it. It never matters how long you stop to think halfway through changing the archers. If you did that while putting a wrong guess right, the gang comes for whoever is there once you’ve changed them all, right or wrong, so it still says nothing. An archer put straight back, or moved for the gang before, or moved before the next gang can be seen, isn’t a guess. But if archers put up that early turn out to be right, it charges as soon as it can be seen. Arrows show a new player how to beat the first wave, and how to make a boom in the second, and stop for good once they’ve won. After that nothing ever says who to pick, and the last wave and the king are for you to work out. The first win on each level gives a silly hat. The first few wins, on any level, each give a new bow with its own arrows, such as one that shoots fish, and players can swap them on the title screen. In a simulation, a careful, slow player won over 90% of every level, and so did somebody who never used a gold archer. Random placing won about 3% of the first level and less of the rest, trying one lot after another without ever adding up about a third of the first level and a twentieth of the last, always using a gold archer with anybody else about 4% at most, and always choosing the biggest never won. Built, and on the front page. | Taking away, number bonds, within 10 and then 20, and planning |
| Hungry fish | Eat smaller fish to grow and avoid bigger ones, at a slow or turn-based pace | Comparing, number sense; good for younger children |
| Monster cannon | Pick a number to launch a monster at a castle, then adjust from where it lands | Number lines, estimating |
| Train bridge | Fill a gap with planks of different lengths, then send the train across | Number bonds |
| Silly sentences | Build a sentence such as "the tiny frog kicks the cake" and watch it happen | Reading, sentence structure |
| Rule breaker | Move words to change the world's rules, so "wall is solid" becomes "wall is cake" | Reading, logic; for older children |

### Set aside

- **Space Invaders style shooter:** the fun comes from aim and reflexes, which conflicts with "knowledge wins, not dexterity".
- **Dig Dog Dig**, digging for bones and the letters of short words: a rough version was built and removed. With nobody to fight and nothing to lose, it wasn't exciting.
- **Number Knight**, running about an arena to grow an army before the boss does: a rough version was built and removed. Once the army was big, the numbers stopped mattering. Check that a player who ignores the numbers gets nowhere, at every stage of a game and not only at the start.

## Technology (Proposed)

- **TypeScript and Vite**, built as a static website that also works offline.
- **Three.js (WebGL)** for games. It suits large 3D crowds and can handle flatter games too, so we need only one engine.
- **Vercel** for hosting. The site is only static files, so it can move elsewhere if needed.
- **Ordinary HTML** for menus and text, which helps with translation and accessibility.
- **CC0 low-poly art packs** for a consistent look without licensing problems, with our own equipment made in Blender. (Agreed: KayKit for the first game.)

## Licences (Agreed)

Code is under the AGPL and our own art is under Creative Commons BY-SA. Neither prevents someone from republishing the games with ads, but both require them to share their changes on the same terms.

## Approach (Proposed)

1. Build only bridge army, for one narrow range of skills.
2. Watch children play it. The measure of success is whether they ask for another go.
3. Improve it until they do.
4. Build the second game, and extract the shared parts (skills, audio, locale, progress) while doing so.

We avoid designing a platform for many games before one game is fun.

## Open questions

1. **Child-facing name:** the repository name gives away the "sneaky" part. Should the site be called something else?
