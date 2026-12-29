# Umbra

A top-down space shooter in the spirit of Tyrian. Three colonies went silent within a week, and the machines that were
supposed to build homes for people have started taking them apart. Runs in the browser, on a computer or a phone.
In English and Slovak.

TypeScript · React · Vite · Three.js · Vitest · Playwright

**Play online:** https://darangonaut.github.io/umbra/

![Fight above the refinery](docs/screenshots/fight.png)

| Skills                                     | The Smelter                              |
| ------------------------------------------ | ---------------------------------------- |
| ![Skill tree](docs/screenshots/skills.png) | ![Boss fight](docs/screenshots/boss.png) |

## How to play

- **Fly.** Arrow keys or WASD, on a phone with your finger. The ship fires on its own.
- **Nova.** Space clears the bullets around you. You only carry a few.
- **Pause.** Esc or P.
- **Missions.** Nine missions on four difficulties, each with its own landscape and most with their own hazard.
- **Secret missions.** Look for a violet light on the ground. Each has its own rule and a permanent reward.
- **Gear.** Buy it in the shop or pick it up from enemies. Legendary pieces only drop. Upgrade it, reforge a property you
  don't like, or add a piece to one of four sets, which give a bonus for two and four pieces. Mythic pieces can be upgraded
  without a limit, though each step past +15 costs more and adds less.
- **Relics.** Every boss leaves you one ability. Pick one in Gear and use it with Shift or E, on a phone with the button above
  the nova. Beating the boss on a higher difficulty makes it stronger.
- **Skills.** Pilot levels go up to 100. There are 21 points for three branches and you can use two of them.

- **Endless flight.** Opens once the campaign is finished on every difficulty. After each leg you pick a modification that helps and hurts.
  It is the only source of mythic gear, and it unlocks ship paints.

If a mission keeps beating you, your weapons get stronger and hits weaker until you win. You can turn that off.

If you lose, you keep the experience, credits and gear. The game saves itself in your browser.

## Development

```sh
npm install
npm run dev            # http://localhost:5173
npm run build          # static files in dist/, no backend
npm test               # game rules
npm run balance        # bots of different skill play the campaign, prints losses, credits and gear
npm run deploy:pages   # publish to GitHub Pages (gh-pages branch)
```

Code comments and commits are in Slovak. Texts are written in Slovak and translated in `src/ui/translations.json`.
