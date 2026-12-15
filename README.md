Build my GitHub profile README as a stack of animated SVG cards. Everything is made of squares, like the GitHub contribution graph. Use Node.js (ES modules), no framework.

ABOUT ME
GitHub username: [USERNAME]. Name for the header: [SHORT NAME, up to 8 letters]. Role: [e.g. Full stack developer who builds cinematic portfolio sites]. Location: [CITY, COUNTRY].
About, newest first, as commit messages: [what you're building now / today], [what you're learning / this week], [something you shipped / last month], [when you started / 2024].
Stack: [up to 16 tools].
Projects: [4 repos: name, link, one sentence, main language, 2 or 3 tags].
Links: [Instagram, GitHub, LinkedIn, email].

FILES
- profile/config.json: every detail above. It's the only file I edit later.
- profile/fetch.mjs: reads my public data from the GitHub GraphQL API using GITHUB_TOKEN: the contribution calendar, commits, pull requests, issues, stars, repos, followers and language sizes. Save it to profile/data/github.json. With no token, print a message and exit without an error.
- profile/render.mjs: draws every card twice (light and dark) into profile/cards/, and writes README.md.
- .github/workflows/profile-cards.yml: runs every day, by hand, and when I push changes to profile/ (but not profile/cards/). It installs, fetches, renders, and commits only if something changed. Give it "contents: write" permission and use the built-in GITHUB_TOKEN.
- .gitignore: node_modules and profile/data.
Use sharp to read the photo, simple-icons for the logos and subset-font for the font. Pin the exact versions and commit package-lock.json. If simple-icons doesn't have a logo, draw a simple line icon.

GITHUB'S RULES
- Cards are loaded as images, so: no JavaScript, no hover, no outside files. Animate only with CSS keyframes inside each SVG.
- Put JetBrains Mono inside each SVG as base64, cut down to only the letters that card uses.
- An SVG can't have clickable parts, so each project and each link is its own card wrapped in a link.
- In README.md use <picture> with prefers-color-scheme to switch light and dark. Full-width cards are width 100%, stats/languages and projects sit in pairs at 49%, the link buttons at 23%. Give every image alt text.

ANIMATION
- A card can't know when someone scrolls to it, so every card loops: build, hold, clear, build again, every 10 to 14 seconds. It should be finished and readable for most of that time.
- Squares pop in one after another with small delays, so the build ripples across the card.
- The resting state is always the finished card. With prefers-reduced-motion, show the finished card and no movement.

THE CARDS (full width is 1280 wide, half width is 630)
1. Header, 1280x420. Left: my photo cropped to my face and redrawn as a 40x40 grid of small rounded squares in 7 shades of the accent, with the plain background as empty squares. Flip the shades between light and dark mode so it always reads as a face. Right: my name in a 5x7 pixel font on a grid of squares. The grid starts as a random contribution graph, then the name's squares light up from left to right and a soft light sweeps across them. Role and location underneath.
2. About: a git log --graph panel. Each line has a short hash made from its text, the message and the date. The newest one says (HEAD -> main). The branch line draws down as the commits appear.
3. Stack: 8 square tiles per row, with the logo and the name, flipping in one by one.
4. Stats, half width: commits, PRs, issues, stars and repos as towers of stacked blocks that drop in, with the number on top. Use a log scale so small numbers still show.
5. Languages, half width: a 10x10 grid where each square is 1%, filling in square by square, with a legend.
6. Streak: the full year graph. Then the squares of my longest streak light up one day at a time. Beside it: total contributions, current streak and longest streak, with dates.
7. Projects: a small heading card, then four half-width cards with the repo name, description, language dot and tags.
8. Links: four small buttons with logos.
9. Footer: "git push origin main", a bar of squares filling up, then "Everything up-to-date".

REAL NUMBERS
Never invent numbers. If there is no fetched data, use sample data and put a small "Sample data" label on the cards that use it.

COLOURS (light / dark)
- Card #FBF3EC / #140A0B, border #EAD3CC / #2E1A1C, text #1E0B0C / #FBF3EC, secondary text #7A5E5A / #A98F8B
- Squares from empty to full: #F1E2DD #F7C6BF #F08A80 #E1141A #9A0B10 / #24100F #5A0D12 #9A1218 #E1141A #FF5A5E
[Want another colour? Say: "use [blue] instead of red and rebuild all of these shades from it".]

CHECK IT
Render the cards, check that every SVG is valid, and make a simple local preview page that shows them in light and dark at GitHub's README width. Run it and give me the link. Don't push anything: I'll do that.
