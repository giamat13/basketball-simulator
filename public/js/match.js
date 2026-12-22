/* מנוע המשחק: כללים, פיזיקה ויריב ממוחשב. לא מכיר את התצוגה:
   מקבל קלט, מקדם את המצב בצעדים קבועים ומדווח על אירועים. לכן אפשר להריץ אותו גם בלי דפדפן. */

const Match = (() => {
    const { hoopZ, rimY, rimR, boardZ, boardW, boardH, boardY, wallX, wallZ, three, ballR } = COURT;
    const STEP = 1 / 120, GRAVITY = 12;

    /* כל המספרים שמשפיעים על האיזון */
    const RULES = {
        speed: 6.3, speedUp: .045, sprint: 1.35, dribble: .95, charging: .35,
        drain: 27, regen: 17, staminaUp: 20, recover: 20,
        meter: .83, range: 11, rangeUp: 1.2, window: .052, windowUp: .008,
        steal: .2, stealUp: .035, stealRange: 1.5, stealCooldown: .9, slip: .42,
        rivalSpeed: 5.2, rivalSpeedBest: 6.5, rivalMake: .44, rivalMakeBest: .74, contest: .19,
        rivalSteal: .4, rivalStealRate: 1.15
    };
    const POSES = { release: .62, steal: .38, cheer: 1.15, sad: 1, dunk: 1 };

    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const mix = (a, b, k) => a + (b - a) * k;
    const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const hoopOf = p => p.side === 'home' ? -hoopZ : hoopZ;
    const hoopGap = p => Math.hypot(p.x, p.z - hoopOf(p));
    const hoopAngle = p => Math.atan2(-p.x, hoopOf(p) - p.z);

    const makePlayer = (side, x, z, heading) => ({
        side, x, z, heading, vx: 0, vz: 0, wx: 0, wz: 0,
        pose: 'move', poseTime: 0, poseId: 0, guard: 0,
        charge: null, power: 0, pending: null, strike: null, dunk: null,
        stun: 0, cool: 0, shield: 0
    });

    class Match {
        constructor({ country, upgrades = {}, random = Math.random, onEvent = () => {} }) {
            this.country = country;
            this.skill = country.difficulty / 100;
            this.grade = clamp((country.difficulty - 75) / 20, 0, 1);
            this.up = { speed: 0, shooting: 0, accuracy: 0, stamina: 0, defense: 0, ...upgrades };
            this.pace = mix(RULES.rivalSpeed, RULES.rivalSpeedBest, this.grade);
            this.random = random; this.emit = onEvent;
            this.home = makePlayer('home', 0, 3.4, Math.PI);
            this.away = makePlayer('away', 0, -1.6, 0);
            this.maxStamina = 100 + RULES.staminaUp * this.up.stamina;
            this.home.stamina = this.maxStamina; this.home.tired = false; this.home.sprinting = false;
            this.ball = { x: 0, y: 1, z: 3, vx: 0, vy: 0, vz: 0, owner: this.home, last: this.home, shot: null, free: 0, dead: null, still: 0 };
            this.score = { home: 0, away: 0 };
            this.stats = { shots: 0, made: 0, threes: 0, dunks: 0, steals: 0, lost: 0 };
            this.clock = MATCH_SECONDS; this.phase = 'live'; this.rest = 0; this.held = false; this.final = 0;
            this.brain = { spot: null, time: 0, fakes: 0, side: 0, burst: 0, react: 0, retreat: 0, wait: 0 };
        }

        /* ---------- שאילתות לתצוגה ---------- */
        /* איפה "האזור הטוב" במד הכוח, לפי מרחק, שדרוגים ולחץ של המגן */
        sweet(p = this.home) {
            const d = hoopGap(p), range = RULES.range + RULES.rangeUp * this.up.shooting, k = Math.min(1, d / range);
            const half = (RULES.window + RULES.windowUp * this.up.accuracy) * (1.25 - .7 * k) * (1 - .45 * this.pressure(p, this.rival(p)));
            return { at: .35 + .58 * k, half, far: d > range, d, range };
        }
        pressure(shooter, defender) {
            const d = gap(shooter, defender), a = hoopAngle(shooter), front = ((defender.x - shooter.x) * Math.sin(a) + (defender.z - shooter.z) * Math.cos(a)) / (d || 1);
            return clamp((2.15 - d) / 1.1, 0, 1) * (front > .1 ? 1 : .4);
        }
        get canSteal() {
            const { away, home, ball } = this;
            return ball.owner === away && !away.pending && !away.dunk && away.shield <= 0 && gap(home, away) < RULES.stealRange;
        }
        points(p) { return hoopGap(p) > three ? 3 : 2; }
        rival(p) { return p === this.home ? this.away : this.home; }

        /* ---------- לולאה ---------- */
        update(dt, input) {
            this.rest = Math.min(this.rest + dt, .12);
            while (this.rest >= STEP) { this.rest -= STEP; this.tick(STEP, input); if (this.phase === 'over') return; }
        }

        /* כמה מהצעד הבא כבר עבר. התצוגה ממצעת לפי זה בין שני המצבים האחרונים, כדי שהתנועה תהיה חלקה בכל קצב רענון */
        get alpha() { return this.rest / STEP; }

        tick(dt, input) {
            const { home, away, ball } = this;
            for (const o of [home, away, ball]) { o.x0 = o.x; o.y0 = o.y; o.z0 = o.z; }
            if (this.phase === 'live' && !ball.dead) {
                const before = this.clock;
                this.clock = Math.max(0, this.clock - dt);
                if (before > 10 && this.clock <= 10) this.emit('hurry');
                if (!this.clock) { this.phase = 'last'; this.emit('buzzer'); }
            }
            if (this.phase === 'last') {
                this.final += dt;
                const flying = home.pending || away.pending || home.dunk || away.dunk || (ball.shot && !ball.shot.landed);
                if (!flying || this.final > 4) { this.phase = 'over'; this.emit('over'); return; }
            }
            for (const p of [home, away]) this.advance(p, dt);
            this.control(input, dt);
            this.think(dt);
            for (const p of [home, away]) this.move(p, dt);
            this.separate();
            if (!ball.owner) { this.fly(dt / 2); this.fly(dt / 2); this.pickup(dt); }
        }

        setPose(p, pose) { p.pose = pose; p.poseTime = 0; p.poseId++; }

        /* טיימרים ופעולות מושהות: זריקה שיוצאת מהיד, חטיפה שמגיעה לכדור, הטבעה */
        advance(p, dt) {
            p.poseTime += dt;
            p.stun = Math.max(0, p.stun - dt); p.cool = Math.max(0, p.cool - dt); p.shield = Math.max(0, p.shield - dt);
            if (POSES[p.pose] && p.poseTime > POSES[p.pose]) this.setPose(p, 'move');
            if (p.pending && (p.pending.t -= dt) <= 0) { const shot = p.pending; p.pending = null; this.launch(p, shot); }
            if (p.strike && (p.strike.t -= dt) <= 0) { const s = p.strike; p.strike = null; this.resolveSteal(p, s.chance); }
            if (p.dunk) this.advanceDunk(p, dt);
        }

        /* ---------- השחקן ---------- */
        control(input, dt) {
            const p = this.home, { ball, up } = this, has = ball.owner === p;
            const press = input.action && !this.held, release = !input.action && this.held;
            this.held = input.action;
            let size = Math.hypot(input.x, input.z);
            const ix = size > 1 ? input.x / size : input.x, iz = size > 1 ? input.z / size : input.z;
            size = Math.min(size, 1);

            const run = input.sprint && size > .2 && !p.tired && !p.charge && !p.pending;
            if (run) {
                p.stamina = Math.max(0, p.stamina - RULES.drain * dt);
                if (!p.stamina) { p.tired = true; this.emit('tired'); }
            } else {
                p.stamina = Math.min(this.maxStamina, p.stamina + RULES.regen * dt * (size < .1 ? 1.4 : 1));
                if (p.tired && p.stamina > RULES.recover) p.tired = false;
            }
            p.sprinting = run;

            if ((p.pose === 'cheer' || p.pose === 'sad') && (size > .1 || press) && p.poseTime > .3) this.setPose(p, 'move');
            const speed = RULES.speed * (1 + RULES.speedUp * up.speed) * (run ? RULES.sprint : 1) * (has ? RULES.dribble : 1)
                * (p.charge ? RULES.charging : 1) * (p.stun > 0 ? .3 : 1) * (p.pose === 'steal' ? .55 : 1);
            const locked = p.pending || p.dunk || (p.pose === 'release' && p.poseTime < .5);
            p.wx = locked ? p.vx * .97 : ix * speed; p.wz = locked ? p.vz * .97 : iz * speed;

            const rivalHas = ball.owner === this.away, near = gap(p, this.away);
            p.guard += ((rivalHas && near < 5 && !run ? 1 : 0) - p.guard) * Math.min(1, dt * 9);

            if (has && !locked) {
                if (press && p.stun <= 0) { p.charge = { t: 0 }; this.setPose(p, 'charge'); this.emit('charge'); }
                if (p.charge) {
                    p.charge.t += dt;
                    const k = p.charge.t / RULES.meter % 2;
                    p.power = k < 1 ? k : 2 - k;
                    if (release) this.shootHome();
                }
            } else if (!has && press && p.cool <= 0 && p.stun <= 0 && !locked) this.reach(p, RULES.steal + RULES.stealUp * up.defense);

            if (!p.dunk) p.heading = p.charge || p.pending || p.pose === 'release' ? hoopAngle(p)
                : rivalHas && near < 5 && !run ? Math.atan2(this.away.x - p.x, this.away.z - p.z)
                : size > .15 ? Math.atan2(ix, iz)
                : has ? hoopAngle(p) : !ball.owner ? Math.atan2(ball.x - p.x, ball.z - p.z) : p.heading;
        }

        shootHome() {
            const p = this.home, { at, half, far, d, range } = this.sweet(p), miss = p.power - at, over = (Math.abs(miss) - half) / half;
            let off, quality;
            if (far) { quality = 'far'; off = -(d - range) * .85 - .5 - (1 - p.power) * d * .5; }
            else if (over <= 0) { quality = 'perfect'; off = miss / half * .03; }
            else {
                quality = over < 1.25 ? 'close' : miss > 0 ? 'strong' : 'weak';
                off = Math.sign(miss) * Math.min(.06 + over * .23, d * .55 + .3);
            }
            const lat = quality === 'perfect' ? 0 : (this.random() - .5) * Math.min(.5, .05 + Math.max(0, over) * .05);
            this.stats.shots++;
            this.release(p, { off, lat, quality, dunk: quality === 'perfect' });
        }

        /* ---------- זריקה ---------- */
        release(p, shot) {
            p.charge = null;
            const d = hoopGap(p), points = this.points(p), inFront = Math.abs(p.z) < boardZ - .35;
            if (shot.dunk && inFront && d < 2.35 && d > .3) {
                const ux = p.x / d, uz = (p.z - hoopOf(p)) / d;
                p.dunk = { t: 0, x0: p.x, z0: p.z, x1: ux * .6, z1: hoopOf(p) + uz * .6, done: false };
                p.heading = hoopAngle(p); p.vx = p.vz = 0;
                this.setPose(p, 'dunk');
                this.emit('release', { by: p.side, quality: 'dunk', points: 2 });
                return;
            }
            p.pending = { t: .12, points, ...shot };
            this.setPose(p, 'release');
            this.emit('release', { by: p.side, quality: shot.quality, points });
        }

        /* הכדור עוזב שחקן. כל עוד הוא בידיים המיקום שלו לא מתעדכן, לכן גם נקודת המוצא של המיצוע בתצוגה מתחילה כאן */
        letGo(p, state) {
            Object.assign(this.ball, { owner: null, last: p, free: 0, dead: null, still: 0, x0: state.x, y0: state.y, z0: state.z }, state);
        }

        launch(p, { off, lat, points, quality }) {
            const a = hoopAngle(p), s = Math.sin(a), c = Math.cos(a), hz = hoopOf(p);
            const x = p.x + s * .45, z = p.z + c * .45, y = 2.62, d = Math.hypot(x, z - hz);
            const apex = rimY + .8 + d * .17, vy = Math.sqrt(2 * GRAVITY * (apex - y)), T = vy / GRAVITY + Math.sqrt(2 * (apex - rimY) / GRAVITY);
            this.letGo(p, {
                x, y, z, vy, vx: (s * off + c * lat - x) / T, vz: (hz + c * off - s * lat - z) / T,
                shot: { by: p.side, points, quality, touched: false, landed: false, dunk: false }
            });
            this.brain.react = mix(.3, .08, this.grade); this.brain.follow = this.random() < .6;
            this.emit('launch', { by: p.side, quality, points });
        }

        advanceDunk(p, dt) {
            const k = p.dunk; k.t += dt;
            const go = 1 - Math.pow(1 - clamp(k.t / .38, 0, 1), 2);
            p.x = mix(k.x0, k.x1, go); p.z = mix(k.z0, k.z1, go);
            if (!k.done && k.t > .43) {
                k.done = true;
                this.letGo(p, {
                    x: 0, y: rimY + .24, z: hoopOf(p), vx: 0, vy: -6.5, vz: 0,
                    shot: { by: p.side, points: 2, quality: 'dunk', touched: true, landed: false, dunk: true }
                });
            }
            if (k.t > .95) p.dunk = null;
        }

        /* ---------- חטיפה ---------- */
        reach(p, chance) {
            const other = this.rival(p), d = gap(p, other) || 1;
            this.setPose(p, 'steal'); p.cool = RULES.stealCooldown;
            p.strike = { t: .13, chance };
            if (d < 3) { p.vx += (other.x - p.x) / d * 2.2; p.vz += (other.z - p.z) / d * 2.2; }
        }
        resolveSteal(p, chance) {
            const { ball } = this, other = this.rival(p);
            const missed = ball.owner !== other || other.pending || other.dunk || other.shield > 0 || gap(p, other) > RULES.stealRange;
            /* פספוס עולה ביוקר: מי שחטף באוויר מאט לרגע, ובעל הכדור חולף על פניו */
            if (missed || this.random() > chance) {
                p.stun = Math.max(p.stun, RULES.slip);
                if (!missed) { other.shield = Math.max(other.shield, .7); if (other.side === 'away') this.brain.burst = .6; this.emit('reach', { by: p.side }); }
                return;
            }
            other.charge = null; other.stun = .6; other.cool = .8;
            if (other.pose === 'charge') this.setPose(other, 'move');
            this.take(p, .8);
            this.stats[p.side === 'home' ? 'steals' : 'lost']++;
            this.emit('steal', { by: p.side });
        }
        take(p, shield) {
            const { ball, brain } = this;
            Object.assign(ball, { owner: p, last: p, shot: null, dead: null, free: 0, vx: 0, vy: 0, vz: 0 });
            p.shield = shield;
            Object.assign(brain, { spot: null, time: 0, fakes: 0, side: 0, burst: 0 });
        }

        /* ---------- תנועה ---------- */
        move(p, dt) {
            if (p.dunk) return;
            const k = 1 - Math.exp(-dt * (p.side === 'home' ? 11 : 8.5));
            p.vx += (p.wx - p.vx) * k; p.vz += (p.wz - p.vz) * k;
            p.x = clamp(p.x + p.vx * dt, -8.8, 8.8); p.z = clamp(p.z + p.vz * dt, -14.6, 14.6);
            const pz = Math.sign(p.z) * 14.2, d = Math.hypot(p.x, p.z - pz);
            if (d < .75) { const s = .75 / (d || 1); p.x = (p.x || .01) * s; p.z = pz + (p.z - pz) * s; }
        }
        separate() {
            const { home: a, away: b } = this, d = gap(a, b) || .01, min = .86;
            if (d >= min || a.dunk || b.dunk) return;
            const nx = (a.x - b.x) / d, nz = (a.z - b.z) / d, push = (min - d) / 2;
            a.x += nx * push; a.z += nz * push; b.x -= nx * push; b.z -= nz * push;
            const v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
            if (v < 0) { a.vx -= nx * v * .5; a.vz -= nz * v * .5; b.vx += nx * v * .5; b.vz += nz * v * .5; }
        }

        /* ---------- פיזיקת הכדור ---------- */
        bounce(nx, ny, nz, restitution, grip = .06) {
            const b = this.ball, v = b.vx * nx + b.vy * ny + b.vz * nz;
            if (v >= 0) return 0;
            const tx = b.vx - v * nx, ty = b.vy - v * ny, tz = b.vz - v * nz, keep = 1 - grip;
            b.vx = tx * keep - v * nx * restitution; b.vy = ty * keep - v * ny * restitution; b.vz = tz * keep - v * nz * restitution;
            return -v;
        }
        fly(dt) {
            const b = this.ball, y0 = b.y;
            b.vy -= GRAVITY * dt;
            b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;

            for (const s of [-1, 1]) {
                const dz = b.z - s * hoopZ, flat = Math.hypot(b.x, dz);
                /* נכנס לסל: חוצה את מישור הטבעת כלפי מטה, בתוך הטבעת */
                if (y0 > rimY && b.y <= rimY && b.vy < 0 && flat < rimR - .06) { this.basket(s); continue; }
                /* טבעת: טורוס */
                if (Math.abs(b.y - rimY) < .3 && flat > .01 && flat < rimR + .3 && !(b.shot && b.shot.scored)) {
                    const cx = b.x / flat * rimR, cz = dz / flat * rimR, nx = b.x - cx, ny = b.y - rimY, nz = dz - cz, d = Math.hypot(nx, ny, nz), touch = ballR + .024;
                    if (d < touch && d > 0) {
                        b.x += nx / d * (touch - d); b.y += ny / d * (touch - d); b.z += nz / d * (touch - d);
                        const hit = this.bounce(nx / d, ny / d, nz / d, .52, .04);
                        if (b.shot) b.shot.touched = true;
                        if (hit > .7) this.emit('rim', { hoop: s < 0 ? 'far' : 'near', power: hit });
                    }
                }
                /* לוח: תיבה דקה */
                const qx = clamp(b.x, -boardW / 2, boardW / 2), qy = clamp(b.y, boardY - boardH / 2, boardY + boardH / 2), qz = s * clamp(b.z * s, boardZ, boardZ + .05);
                const lx = b.x - qx, ly = b.y - qy, lz = b.z - qz, l = Math.hypot(lx, ly, lz);
                if (l < ballR && l > 0) {
                    b.x += lx / l * (ballR - l); b.y += ly / l * (ballR - l); b.z += lz / l * (ballR - l);
                    const hit = this.bounce(lx / l, ly / l, lz / l, .62, .05);
                    if (b.shot) b.shot.touched = true;
                    if (hit > .7) this.emit('board', { hoop: s < 0 ? 'far' : 'near', power: hit });
                }
                /* עמוד הסל */
                const px = b.x, pz = b.z - s * 14.2, p = Math.hypot(px, pz), wide = b.y < 1.8 ? .3 : .1;
                if (b.y < 3 && p < wide + ballR && p > 0) { b.x = px / p * (wide + ballR); b.z = s * 14.2 + pz / p * (wide + ballR); this.bounce(px / p, 0, pz / p, .55); }
            }
            if (b.y < ballR) {
                b.y = ballR;
                if (b.shot) b.shot.touched = b.shot.landed = true;
                const hit = this.bounce(0, 1, 0, .7, .02);
                if (hit < .55) { b.vy = 0; const slow = 1 - dt * 1.1; b.vx *= slow; b.vz *= slow; } else this.emit('floor', { power: hit });
            }
            if (Math.abs(b.x) > wallX - ballR) { const s = Math.sign(b.x); b.x = s * (wallX - ballR); this.bounce(-s, 0, 0, .6); }
            if (Math.abs(b.z) > wallZ - ballR) { const s = Math.sign(b.z); b.z = s * (wallZ - ballR); this.bounce(0, 0, -s, .6); }
            /* כדור שנתקע על הטבעת מקבל דחיפה קטנה */
            b.still = b.y > 2.5 && Math.hypot(b.vx, b.vy, b.vz) < .6 ? b.still + dt : 0;
            if (b.still > .35) { b.vz -= Math.sign(b.z) * 1.3; b.vx += (this.random() - .5) * 1.2; b.vy += 1; b.still = 0; }
        }

        basket(s) {
            const b = this.ball, side = s < 0 ? 'home' : 'away', shot = b.shot;
            b.vx *= .22; b.vz *= .22; b.vy = Math.max(b.vy * .55, -4);
            if (!shot || shot.scored) return;
            shot.scored = shot.touched = true;
            /* כדור שנכנס לסל הלא נכון נחשב למי שתוקף את הסל הזה */
            const points = shot.by === side ? shot.points : 2, scorer = this[side], other = this.rival(scorer);
            this.score[side] += points;
            if (side === 'home' && shot.by === 'home') { this.stats.made++; if (points === 3) this.stats.threes++; if (shot.dunk) this.stats.dunks++; }
            b.dead = side;
            if (!scorer.dunk) this.setPose(scorer, 'cheer');
            if (!other.pending && !other.dunk) this.setPose(other, 'sad');
            this.brain.retreat = side === 'away' ? 1.2 : 0;
            this.brain.wait = side === 'home' ? .55 : 0;
            this.emit('score', { by: side, points, swish: !shot.rim && shot.quality === 'perfect', dunk: shot.dunk });
        }

        pickup(dt) {
            const { ball: b, home, away } = this;
            b.free += dt;
            /* אחרי סל הכדור מתגלגל אל מי שספג, כדי שהמשחק לא ייעצר אם הוא עומד במקום */
            if (b.dead && b.y < 1.2) {
                const to = b.dead === 'home' ? away : home, dx = to.x - b.x, dz = to.z - b.z, d = Math.hypot(dx, dz) || 1;
                const v = 4.5 + d * .3, k = 1 - Math.exp(-dt * 4);
                b.vx += (dx / d * v - b.vx) * k; b.vz += (dz / d * v - b.vz) * k;
            }
            const shot = b.shot;
            if (shot && !shot.touched && (b.vy > 0 || b.y > 2.05)) return;
            if (shot && shot.scored && b.y > 1.5) return;
            const can = p => b.dead !== p.side && !p.dunk && p.stun <= 0 && b.free > (b.last === p ? .5 : .22) && b.y < 2.3 && gap(b, p) < .8;
            const h = can(home), a = can(away);
            if (!h && !a) return;
            const p = h && a ? (gap(b, home) <= gap(b, away) ? home : away) : h ? home : away, inbound = !!b.dead, rebound = !!shot && !shot.scored;
            if (p.pose !== 'move') this.setPose(p, 'move');
            this.take(p, inbound ? 1.8 : .45);
            this.emit('grab', { by: p.side, inbound, rebound });
        }

        /* ---------- היריב ---------- */
        think(dt) {
            const { away: a, brain, ball } = this;
            brain.react = Math.max(0, brain.react - dt); brain.burst = Math.max(0, brain.burst - dt); brain.wait = Math.max(0, brain.wait - dt);
            a.guard += ((ball.owner === this.home && gap(a, this.home) < 5 ? 1 : 0) - a.guard) * Math.min(1, dt * 7);
            a.wx = a.wz = 0;
            if (a.dunk) return;
            if (a.pending || (a.pose === 'release' && a.poseTime < .5)) { a.wx = a.vx * .95; a.wz = a.vz * .95; return; }
            if (ball.owner === a) this.attack(dt); else if (ball.owner) this.defend(dt); else this.chase(dt);
            if (a.stun > 0) { a.wx *= .25; a.wz *= .25; }
        }
        go(x, z, pace = 1, stop = .15) {
            const a = this.away, dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz);
            if (d < stop) return d;
            const v = Math.min(this.pace * pace, d * 6);
            a.wx = dx / d * v; a.wz = dz / d * v;
            return d;
        }
        pickSpot() {
            const r = this.random(), deep = mix(.26, .4, this.grade);
            const far = r < deep ? mix(6.95, 7.35, this.random()) : r < deep + .34 ? mix(3, 5, this.random()) : mix(1.1, 2.1, this.random());
            const a = mix(-1.05, 1.05, this.random());
            return { x: Math.sin(a) * far, z: hoopZ - Math.cos(a) * far };
        }

        attack(dt) {
            const { away: a, home, brain, random } = this, d = hoopGap(a), near = gap(a, home);
            brain.time += dt;
            if (a.charge) {
                a.charge.t += dt; a.power = Math.min(1, a.charge.t / a.charge.need);
                a.wx = a.vx * .8; a.wz = a.vz * .8; a.heading = hoopAngle(a);
                if (a.charge.t >= a.charge.need) this.shootAway();
                return;
            }
            if (!brain.spot) brain.spot = this.pickSpot();
            const dx = brain.spot.x - a.x, dz = brain.spot.z - a.z, left = Math.hypot(dx, dz), there = left < .45 || (brain.time > 9 && d < 7.4);
            const rate = there ? 7 : near > 2.3 && d < 7 ? 1.5 * this.skill : d < 4.8 ? .8 * this.skill : 0;
            if (a.shield < .6 && rate && random() < rate * dt) {
                if (near < 1.5 && brain.fakes < 2 && random() < .5) { brain.fakes++; brain.spot = this.pickSpot(); }
                else { a.charge = { t: 0, need: mix(.62, .44, this.grade) }; this.setPose(a, 'charge'); return; }
            }
            /* מתקדם לנקודה, ועוקף את השחקן אם הוא בדרך */
            let ux = dx / (left || 1), uz = dz / (left || 1);
            if (near < 2.7) {
                const hx = (home.x - a.x) / near, hz = (home.z - a.z) / near;
                if (ux * hx + uz * hz > .2) {
                    if (!brain.side) brain.side = (ux * hz - uz * hx > 0 ? -1 : 1) * (random() < .8 ? 1 : -1) * (Math.abs(a.x) > 6.5 ? Math.sign(a.x) * Math.sign(uz || 1) * -1 || 1 : 1);
                    const k = 1.5 * (1 - near / 2.7) + .45;
                    ux += hz * -brain.side * k; uz += hx * brain.side * k;
                    if (!brain.burst && random() < dt * mix(.8, 1.7, this.grade)) brain.burst = .5;
                } else brain.side = 0;
            } else brain.side = 0;
            const size = Math.hypot(ux, uz) || 1, v = this.pace * RULES.dribble * (brain.burst ? 1.28 : 1) * Math.min(1, left * 3);
            a.wx = ux / size * v; a.wz = uz / size * v;
            a.heading = Math.atan2(ux, uz);
        }
        shootAway() {
            const a = this.away, d = hoopGap(a), { grade, random } = this;
            const chance = mix(RULES.rivalMake, RULES.rivalMakeBest, grade) - RULES.contest * this.pressure(a, this.home) + (d < 2.4 ? .14 : d > three ? -.1 : 0);
            const good = random() < chance, side = random() < .5 ? -1 : 1;
            this.release(a, good
                ? { off: (random() - .5) * .05, lat: 0, quality: 'perfect', dunk: random() < .35 + grade * .5 }
                : { off: side * mix(.27, .6, random()), lat: (random() - .5) * .5, quality: 'close' });
        }

        defend(dt) {
            const { away: a, home, brain, random } = this, near = gap(a, home), hoop = hoopGap(home), ang = hoopAngle(home);
            a.heading = Math.atan2(home.x - a.x, home.z - a.z);
            if (home.shield > 1 || brain.retreat > 0) {
                brain.retreat = Math.max(0, brain.retreat - dt);
                if (a.pose === 'cheer') return;
                this.go(home.x * .35, Math.min(a.z, -2.5), .95);
                if (a.z > -1) a.heading = Math.atan2(a.wx, a.wz);
                return;
            }
            /* מי שמחזיק בכדור ולא תוקף מזמין לחץ. בלי זה אפשר להוביל בסל אחד ולעמוד עד הצפירה */
            brain.time += dt;
            const press = clamp((brain.time - 7) / 4, 0, 1);
            const space = home.charge ? .95 : mix(clamp(hoop * .2, 1.05, 2.4), 1, press), lead = .16 * this.skill;
            this.go(home.x + home.vx * lead + Math.sin(ang) * space, home.z + home.vz * lead + Math.cos(ang) * space, near > 4 ? 1.05 : .92);
            if (near < RULES.stealRange && a.cool <= 0 && !home.shield && random() < RULES.rivalStealRate * this.skill * dt * (home.charge ? .5 : 1 + press)) {
                this.reach(a, RULES.rivalSteal * this.skill * (home.sprinting ? .8 : 1));
                a.cool = 1;
            }
        }

        chase(dt) {
            const { away: a, ball: b, brain } = this;
            if (a.pose === 'cheer' || (a.pose === 'sad' && brain.wait > 0) || brain.react > 0) { a.heading = Math.atan2(b.x - a.x, b.z - a.z); return; }
            if (b.dead === 'away') { this.go(0, -4, .9); a.heading = a.z > -3 ? Math.atan2(a.wx, a.wz) : 0; return; }
            /* רץ לאן שהכדור ייפול */
            const t = b.y > 1.1 || b.vy > 1 ? (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * GRAVITY * Math.max(0, b.y - 1)))) / GRAVITY : .12;
            let x = clamp(b.x + b.vx * t, -8.6, 8.6), z = clamp(b.z + b.vz * t, -14.3, 14.3);
            const shot = b.shot;
            if (shot && !shot.touched) {
                if (shot.by === 'away' && !brain.follow) { this.go(0, 2, .9); a.heading = Math.atan2(a.wx, a.wz); return; }
                const hz = shot.by === 'home' ? -hoopZ : hoopZ;
                x = (x + b.x) * .12; z = hz - Math.sign(hz) * 1.3;
            }
            this.go(x, z, 1.25, .05);
            a.heading = Math.hypot(a.wx, a.wz) > 1 ? Math.atan2(a.wx, a.wz) : Math.atan2(b.x - a.x, b.z - a.z);
        }
    }

    Match.RULES = RULES; Match.STEP = STEP; Match.POSES = POSES; Match.hoopGap = hoopGap;
    return Match;
})();
