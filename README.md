# 🏀 Fast-Action Basketball

One-on-one 3D basketball in the browser, on a Tel Aviv rooftop. Pick a rival, beat basketball powers from around the world and upgrade your player.

- **Play:** https://basketball.giamat13.com
- **Classic 2D version:** https://old.basketball.giamat13.com

## Features
- 9 rivals with their own difficulty, uniforms, court mural and time of day
- Upgrades bought with winnings: speed, shot power, accuracy, stamina, steal
- Shot timing meter, dunks, rebounds, steals and buzzer beaters
- Keyboard and mouse, or touch controls

## Controls
| Action | Input |
| :--- | :--- |
| Move | `WASD` or arrows |
| Sprint | `Shift` |
| Shoot / dunk | Hold `Space` or the mouse button, release when the meter reaches white |
| Steal | Same key, when the rival's ring is orange |
| Pause | `Esc` or `P` |

## Rules
Matches last 4 minutes. Wins earn coins by rival difficulty (draws earn none), and every 3 wins is a level up.

## Development
No build step: the game is in `public/`, the classic version in `old/public/`. Pushing to `main` deploys the game. Deploy the classic version with `npx wrangler deploy -c old/wrangler.jsonc`.

## Credits
Created by **giamat13** with **Claude AI**.
