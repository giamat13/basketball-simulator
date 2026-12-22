/* מחבר הכול: מצב השחקן, קלט, לולאת המשחק, ומה קורה על המסך בכל אירוע. */

(() => {
    const { $, on } = UI;
    const game = {
        coins: 1000, wins: 0, level: 1, rival: COUNTRIES[0],
        upgrades: Object.fromEntries(UPGRADES.map(u => [u.id, 0])),
        cost: u => Math.floor(u.cost * 1.4 ** game.upgrades[u.id])
    };
    let screen = 'loading', match = null, paused = false, last = 0, slow = 0;
    /* הרמזים למטה מופיעים רק עד שמנסים פעם אחת לזרוק ופעם אחת לחטוף */
    const lesson = { shot: false, steal: false, time: 0 };

    /* ---------- קלט ---------- */
    /* לפי מיקום המקש ולא לפי האות, כדי ש־WASD יעבוד גם כשהמקלדת בעברית */
    const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
    const held = new Set(), stick = { id: null, x: 0, z: 0 }, input = { x: 0, z: 0, sprint: false, action: false };
    const release = () => { held.clear(); stick.id = null; stick.x = stick.z = 0; $('stick').style.transform = $('stick').firstElementChild.style.transform = ''; $('touch-run').classList.remove('held'); };
    const read = () => {
        let x = stick.x, z = stick.z;
        for (const code of held) if (MOVE[code]) { x += MOVE[code][0]; z += MOVE[code][1]; }
        input.x = Math.max(-1, Math.min(1, x)); input.z = Math.max(-1, Math.min(1, z));
        input.sprint = held.has('ShiftLeft') || held.has('ShiftRight') || held.has('run');
        input.action = held.has('Space') || held.has('mouse') || held.has('act');
        return input;
    };
    const playing = () => screen === 'match' && !paused && match.phase !== 'over';

    addEventListener('keydown', e => {
        if (screen !== 'match') return;
        if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat && (e.code === 'KeyP' || !paused)) { e.preventDefault(); if (paused) resume(); else if (playing()) pause(); } return; }
        if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
        if (MOVE[e.code] || e.code === 'Space' || e.code.startsWith('Shift')) { e.preventDefault(); held.add(e.code); }
    });
    addEventListener('keyup', e => held.delete(e.code));
    addEventListener('blur', () => { release(); if (playing()) pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) pause(); });

    const stage = $('stage'), touchMode = () => document.body.classList.add('uses-touch');
    if (matchMedia('(hover: none) and (pointer: coarse)').matches) touchMode();
    stage.addEventListener('pointerdown', e => {
        if (!playing()) return;
        if (e.pointerType === 'mouse') { if (e.button === 0) held.add('mouse'); return; }
        touchMode();
        /* הג׳ויסטיק קופץ למקום שבו האגודל נחת */
        if (stick.id === null && e.clientX < innerWidth * .55) {
            const home = $('stick'); home.style.transform = '';
            const r = home.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            Object.assign(stick, { id: e.pointerId, ox: Math.max(r.width / 2, e.clientX), oy: Math.min(innerHeight - r.height / 2, e.clientY) });
            home.style.transform = `translate(${stick.ox - cx}px, ${stick.oy - cy}px)`;
            stage.setPointerCapture(e.pointerId); tilt(e);
        }
    });
    const tilt = e => {
        const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, d = Math.hypot(dx, dy), k = d > 48 ? 48 / d : 1, dead = d < 9 ? 0 : 1;
        stick.x = dx * k / 48 * dead; stick.z = dy * k / 48 * dead;
        $('stick').firstElementChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    };
    stage.addEventListener('pointermove', e => { if (e.pointerId === stick.id) tilt(e); });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { Stage.pointer.x = e.clientX / innerWidth * 2 - 1; Stage.pointer.y = e.clientY / innerHeight * 2 - 1; } });
    const lift = e => {
        if (e.pointerType === 'mouse') held.delete('mouse');
        if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.z = 0; $('stick').style.transform = $('stick').firstElementChild.style.transform = ''; }
    };
    addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
    stage.addEventListener('contextmenu', e => e.preventDefault());
    for (const [id, code] of [['touch-act', 'act'], ['touch-run', 'run']]) {
        const button = $(id), up = () => { held.delete(code); button.classList.remove('held'); };
        button.addEventListener('pointerdown', e => { e.preventDefault(); button.setPointerCapture(e.pointerId); held.add(code); button.classList.add('held'); });
        button.addEventListener('pointerup', up); button.addEventListener('pointercancel', up); button.addEventListener('contextmenu', e => e.preventDefault());
    }

    /* ---------- אירועי משחק ---------- */
    const spot = {};
    const say = words => { Stage.meter(spot); UI.note(words, spot.x, spot.y - Stage.scale() * .62); };
    const NOTES = { perfect: 'Perfect!', close: 'So close', strong: 'Too strong', weak: 'Too weak', far: 'Too far' };
    const EVENTS = {
        release({ by, quality }) {
            if (by !== 'home') return;
            lesson.shot = true;
            if (quality === 'dunk') { slow = UI.calm ? 0 : .5; return; }
            say(NOTES[quality]);
        },
        launch({ by, quality }) { Stage.trail(quality === 'perfect' ? '#FF6A13' : by === 'home' ? '#FFFFFF' : game.rival.main); },
        score({ by, points, dunk, swish }) {
            const hoop = World.hoops[by === 'home' ? 'far' : 'near'], mine = by === 'home';
            hoop.swish = 1; if (dunk) { hoop.shake = 1; Stage.shake(1); }
            World.cheer(by, mine ? 1 : .8);
            if (mine) UI.call(dunk ? 'Dunk!' : points === 3 ? 'Three!' : swish ? 'Swish!' : 'Score!', '', points === 3 || dunk ? 1400 : 1000);
            else UI.call(dunk ? `${game.rival.name} dunks` : points === 3 ? `Three for ${game.rival.name}` : `${game.rival.name} scores`, 'small away', 1100);
        },
        reach({ by }) { if (by === 'home') lesson.steal = true; },
        steal({ by }) { if (by === 'home') { lesson.steal = true; UI.call('Steal!', '', 850); World.cheer('home', .6); } else { UI.call('Stolen!', 'small away', 900); World.cheer('away', .5); } },
        rim({ hoop, power }) { World.hoops[hoop].shake = Math.min(1, power * .16); Stage.shake(Math.min(.45, power * .05)); },
        board({ hoop, power }) { World.hoops[hoop].shake = Math.min(1, power * .13); },
        grab({ by, inbound, rebound }) { if (by === 'home' && rebound) say('Rebound!'); else if (by === 'home' && inbound) say('Your ball'); },
        tired() { say('Out of breath'); },
        hurry() { UI.call('10 seconds!', 'small', 1200); },
        buzzer() { if (match.ball.shot || match.home.pending || match.away.pending) UI.call('Buzzer!', 'small', 1200); },
        over() { setTimeout(finish, 450); }
    };

    /* ---------- מעברים ---------- */
    const toLobby = () => {
        match = null; paused = false; screen = 'lobby'; UI.quiet(); UI.me(game); UI.screen('lobby');
        Stage.dressHome(game.level); Stage.lobby();
    };
    on.room = rect => Stage.room(rect);
    on.leave = () => { toLobby(); $('play').focus({ preventScroll: true }); };
    on.pick = country => {
        if (country === game.rival) return;
        game.rival = country; UI.rival(country); World.setOpponent(country, UI.calm); Stage.swap(country);
    };
    on.buy = id => {
        const u = UPGRADES.find(k => k.id === id), cost = game.cost(u);
        if (game.coins < cost || game.upgrades[id] >= u.max) return;
        game.coins -= cost; game.upgrades[id]++;
        UI.me(game); UI.bought(id);
    };
    on.play = () => {
        document.activeElement?.blur(); release(); UI.quiet();
        match = new Match({ country: game.rival, upgrades: game.upgrades, onEvent: (name, data) => EVENTS[name]?.(data || {}) });
        paused = false; screen = 'match'; slow = 0;
        Stage.start(match); Stage.intro(); World.cheer('home', .7); UI.hud(match); UI.screen('match');
        UI.call(`Israel vs ${game.rival.name}`, 'small versus', 2300);
    };
    const pause = () => { if (!playing()) return; paused = true; release(); UI.pause(match); };
    const resume = () => { paused = false; last = 0; UI.resume(); document.activeElement?.blur(); };
    on.pause = pause; on.resume = resume;
    on.quit = () => { UI.resume(); on.leave(); };

    const finish = () => {
        if (screen !== 'match' || !match) return;
        const { home, away } = match.score, won = home > away, draw = home === away;
        let prize = draw ? 'No coins for a draw. Another game?' : 'No coins this time. Upgrade a bit and try again.';
        if (won) {
            game.coins += game.rival.reward; game.wins++;
            prize = `${game.rival.reward.toLocaleString('en-US')} coins added`;
            if (game.wins % 3 === 0) { game.level++; prize += `, and you reached level ${game.level}`; Stage.dressHome(game.level); }
        }
        screen = 'result'; release(); UI.quiet();
        Stage.finish(won ? 'home' : draw ? null : 'away'); World.cheer(won ? 'home' : 'away', 1); World.hoops.far.glow = false;
        UI.result({ match, prize, title: won ? 'You win!' : draw ? 'Draw' : 'You lose' });
    };

    /* ---------- לולאה ---------- */
    const loop = now => {
        requestAnimationFrame(loop);
        const real = last ? Math.max(0, Math.min((now - last) / 1000, .25)) : 1 / 60; last = now;
        if (paused) return;
        let dt = real;
        if (slow > 0) { slow -= real; dt *= .45; }
        if (screen === 'match') {
            if (!Stage.introducing) match.update(dt, read()); else read();
            if (screen === 'match') {
                const p = match.home, charging = p.charge && match.ball.owner === p;
                UI.hud(match);
                lesson.time += dt; UI.keys(lesson.time < 50 && !(lesson.shot && lesson.steal), !lesson.shot);
                if (charging) {
                    const s = match.sweet(), hot = !s.far && Math.abs(p.power - s.at) <= s.half, size = Stage.scale(), scale = Math.max(.62, Math.min(1.25, size / 210));
                    Stage.meter(spot);
                    const flip = spot.x + size * .36 + 100 * scale > innerWidth;
                    UI.meter({ x: spot.x + size * (flip ? -.36 : .36), y: spot.y, scale, flip, power: p.power, at: s.at, half: s.half, far: s.far, hot });
                    World.hoops.far.glow = hot;
                } else { UI.meter(null); World.hoops.far.glow = false; }
            }
        }
        Stage.frame(dt, true, !document.hidden, real);
    };

    /* ---------- התחלה ---------- */
    const begin = async () => {
        UI.init();
        await Promise.all([document.fonts.load('700 40px Karantina', 'Basketball 7'), document.fonts.load('700 20px Assistant', 'Basketball')]).catch(() => {});
        await new Promise(done => setTimeout(done, 30));
        try { Stage.init(stage, { reduced: UI.calm }); } catch (error) {
            console.error(error);
            UI.curtain('Your browser cannot show 3D. Turn on hardware acceleration in its settings, or try another browser.');
            return;
        }
        stage.addEventListener('webglcontextlost', e => { e.preventDefault(); paused = true; UI.curtain('The display stopped. Refresh the page to get the game back.'); });
        World.setOpponent(game.rival, true); Stage.dressAway(game.rival); UI.rival(game.rival);
        toLobby(); Stage.cut();
        Stage.frame(1 / 60);
        requestAnimationFrame(now => { loop(now); requestAnimationFrame(() => UI.curtain()); });
    };
    begin();
})();
