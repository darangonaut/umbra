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
- **Gear.** Buy it in the shop or pick it up from enemies. Legendary pieces only drop.
- **Skills.** Pilot levels go up to 100. There are 21 points for three branches and you can use two of them.

If you lose, you keep the experience, credits and gear. The game saves itself in your browser.

## Development

```sh
npm install
npm run dev            # http://localhost:5173
npm run build          # static files in dist/, no backend
npm test               # game rules
npm run balance        # how bots of different skill get through the campaign
npm run deploy:pages   # publish to GitHub Pages (gh-pages branch)
```

Code comments and commits are in Slovak. Texts are written in Slovak and translated in `src/ui/translations.json`.
