# UX principles

How the site should feel to use. Cite rules by number (`UX-203`) in commits and reviews.

The [product specification](../product-spec.md) says what we build and why, and wins on conflict. The parts to build it from are in [`ui-kit.md`](ui-kit.md).

Rules below 200 share their numbers with our other projects, so an improvement can be carried across by number. The wording here is adapted for children. Gaps are rules that don't apply. Rules only this site needs start at UX-200.

## The five that matter most

1. **A child who can't read can play** (UX-200).
2. **There is one obvious thing to do next** (UX-12).
3. **Nothing scolds or nags, and nothing hurries unless that's the game** (UX-201, UX-202, UX-203).
4. **A stray tap never costs anything that matters** (UX-204).
5. **Every game works the same way round the edges** (UX-205).

## Players and grown-ups

**UX-200 Playable without reading.** A child must be able to start, play, retry and change things using pictures, numbers and voice alone. Words on a child's screen are a bonus, never the only way to know something. The exception is a game where reading is the skill being practised.

This holds at every age and level. Children of the same age read very differently, and a good reader loses nothing by hearing the words too. Grown-ups can turn spoken help off.

**UX-207 Two audiences, two places.** Children's screens never mention maths, English, the curriculum or difficulty. That all lives behind the settings button on the front page, for grown-ups. A game that is hidden for being too hard leaves no gap or padlock, and only the settings say so. So does every link that leaves the site.

**UX-208 Show, don't explain.** Teach a game by letting the player do the first thing, with a moving hint if they wait. No tutorial screens and no paragraphs. Play begins within two taps of opening a game.

**UX-209 Never give the answer away.** The interface treats every choice alike. No colour, size, order, sound or glow may hint at which choice is better, because that would replace the thinking. A nudge is fine once the player has had several seconds to notice for themselves. So is showing the whole answer for the first turn or two that somebody ever plays, and the first time something new turns up, because that teaches how the game works.

## Kindness

**UX-201 Never rushed.** Games wait for the player to decide. No countdowns, and nothing disappears before it can be read or heard. The exception is a game that is a chase or a race, where the hurry is the fun. Then it comes from something in the story, such as skeletons marching closer, and never from a clock. It starts only when the player first moves, and it goes easier after each loss.

**UX-215 A game that hurries can be paused.** If taking too long can lose, the game has a Pause button. Everything stands still, can still be seen, and carries on from the same moment with the big button. It also pauses by itself when the page is out of sight. A game that waits for the player has no Pause, because it would do nothing.

**UX-202 A mistake is a story, not a mark.** Say or show what happened and how close it was ("3 more needed!"), then offer another go straight away. No crosses, no buzzers, no "wrong", and no red for failure.

**UX-203 No nagging.** No streaks, daily rewards, limited-time offers, notifications, chance-based prizes or "are you sure you want to stop?". Rewards come from playing, and a child can stop at any time without losing out.

**UX-210 What's earned stays earned.** Levels, stars and gear are never taken away for losing or for being away. Players can go back to anything they have reached. A school year says where a new player starts, and can move somebody forward, but never back. Prizes for the levels it skips are still there to be won. A game that is hidden for being too hard keeps everything, and is just as it was when it comes back.

## Structure

**UX-1 One screen, one purpose.** The title screen starts a game, the game is for playing, and the result says what happened. Don't combine them.

**UX-205 The same thing in the same place.** Every game uses the shell. Home is top left. It goes back one step: from a round to the game's title screen, and from there to the front page, where the grown-ups' settings take that corner. Sound is top right, with Pause under it in a game that hurries (UX-215). The goal is top centre, and the level sits under Home. On an upright screen, a game with Pause has no room for the level, so it only shows between rounds. The big button is at the bottom, or on the right when the screen is wide. A game never moves, restyles or replaces these. Every dialog has a close button in its own top right corner, which stays there while the rest scrolls.

**UX-206 Keep clear of the game.** Nothing in the shell may cover a number, word or character the player needs. Check on a 320px wide phone and on a phone held sideways, with the longest labels.

**UX-54 Don't show what isn't built.** No "coming soon". Something locked is fine when playing unlocks it.

**UX-211 The game supplies the world, the shell supplies the edges.** Each game has its own characters, colours and style inside the play area. Buttons, dialogs, results and settings look the same in all of them.

## Controls

**UX-12 One big button.** Each screen has at most one big gold button: the thing to do next. It is the only thing on the screen that pulses. Gold otherwise means "you earned this" or "you are here".

**UX-23 Big targets.** Anything a child presses is at least 56 by 56px, and at least 10px from its neighbour. Controls for grown-ups are at least 44px. Nothing depends on hovering.

**UX-212 One thumb, upright phone.** The controls used most are in the lower half of the screen. Swipes count wherever they start, however wobbly they are, and every swipe has a tap that does the same. Never require a drag, double tap, long press or two fingers.

**UX-22 Keyboard too.** Everything works with a keyboard, with a clear focus ring.

**UX-204 Stray taps are harmless.** While playing, only Home, Sound and Pause can be pressed, apart from the game itself. Leaving costs at most the round being played. Anything that would lose more is in the grown-ups' settings and asks twice (UX-15).

**UX-24 Icons first.** A child's controls are pictures, each with a spoken label for screen readers. The same picture always means the same thing, and two meanings never share one (UX-59).

**UX-58 Looks alike, works alike.** If it looks like a button, it can be pressed. If it can't be pressed right now, it stops looking like one.

## Feedback

**UX-11 React at once.** Every press does something visible within 100ms. Anything longer shows that it is loading.

**UX-14 When something breaks.** Show a retry button first, which is all a child needs. Under it, one plain sentence tells a grown-up what to try. Never lose progress.

**UX-15 Ask twice before deleting.** Only deleting progress needs confirming. The button itself changes to say what a second press will do, and going elsewhere calls it off. Never use the browser's own pop-ups.

**UX-9 Everything saves itself.** There is no Save button anywhere. A change takes effect and is kept as soon as it is made.

**UX-18 Remember choices.** Sound, colours, gear and level are as the player left them. Sound, spoken help, curriculum, school year and hiding games that are too hard are for the whole site. Everything else belongs to one game, and starting one game again never touches another. Changing a setting never loses progress: only the two buttons that delete things can do that.

## Sound

**UX-213 Nothing depends on hearing.** Many families play with the sound off. Everything spoken is also shown.

**UX-214 Speech helps, briefly.** One short sentence at a time, and a new one replaces the old. Speak when the player may be stuck or something has changed, not constantly. Sound can always be turned off with one tap.

## Motion

**UX-25 Lively, with a reason.** Bounce, confetti and flying skeletons belong in the game and in rewards. In the shell, motion only shows where to press or what has just changed, and takes under half a second. Only two things may loop: the big button on the title screen, and a hint for a player who has stopped or is being shown how to play.

**UX-26 Reduced motion.** When the device asks for less motion, the shell keeps still and hints slow down. Nothing flashes more than three times a second, ever.

**UX-27 Nothing jumps.** Buttons don't move as things load or appear, because a child may already be reaching for one.

## Words

**UX-30 Short and warm.** On a child's screen, use at most about four words that a six-year-old could sound out. Praise what happened ("Castle crushed!"), not the child ("You're so clever!"). For grown-ups, be plain and honest, and say what something does. What a game involves is a rough idea in one or two short sentences, not how it all works.

**UX-31 Punctuation follows the locale.** In English: no em dashes. In every language: no emoji, use an icon.

**UX-32 Every word comes from the locale.** Written, spoken and read by screen readers. Use whole sentences with gaps for numbers, never sentences joined from pieces.

**UX-59 One word for each thing.**

| Word | Means | Not |
| --- | --- | --- |
| game | something to play, such as Knight Bridge | app, activity |
| level | how hard the game is, from 1 up | stage, step, difficulty |
| star | how well a round went, out of three | point, score |
| home | one step back: the game's title screen, then the front page | menu, back |
| grown-ups | anyone looking after the player | parents, adults |

**UX-60 Mechanics.** Sentence case. No full stop on labels and buttons. Numbers are numerals.

**UX-112 A link that opens a new tab says so,** with an icon and in words for screen readers.

## Seeing and languages

**UX-36 Never colour alone.** Anything colour tells you is also told by a shape, a picture or a number. Text has a contrast of at least 4.5 to 1. Words on top of a game are outlined, so they can be read on any scene.

**UX-52 Numbers hold still.** A number that changes in place doesn't make things around it shift.

**UX-39 Locale is a setting.** It follows the chosen curriculum, and changes the words straight away. On a first visit, the region in the browser's language picks the curriculum, or England if none matches. After that only a grown-up changes it. Don't assume every language reads left to right.

**UX-40 Room to grow.** Other languages can be a third longer than English. Labels wrap or the space grows. Nothing is cut off.

## Building it

**UX-37 Controls come from the kit.** Games never make their own buttons, dialogs or icons, and never restyle the kit's. If something is missing, add it to the kit first.

**UX-38 Check how it looks by eye.** Look at an upright phone, a small phone (320px), a phone on its side and a computer. Then squint: the big button and the thing that matters most should still stand out. Automated tests check what a player can do, not how it is styled.
