/* הממשק: בונה את הלובי, מעדכן את לוח התוצאות ומציג הודעות. לא מחליט כלום לגבי המשחק עצמו. */

const UI = (() => {
    const $ = id => document.getElementById(id);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const number = n => n.toLocaleString('en-US');
    const on = {};

    /* ---------- צבע ---------- */
    const light = hex => {
        const n = parseInt(hex.slice(1), 16), f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
        return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255);
    };
    /* צבע טקסט קריא על צבע הנבחרת */
    const inkOn = hex => 1.05 / (light(hex) + .05) >= 3.9 ? '#FFFFFF' : '#1B1440';

    /* ---------- ציורים ---------- */
    const ICONS = {
        speed: '<path d="M20 5l-7 7 7 7M11 5l-7 7 7 7"/>',
        shooting: '<path d="M4 20C5 9 12 4 18 10"/><path d="M13 13h9M15 13l1 6h3l1-6"/><circle cx="4" cy="20" r="1.6"/>',
        accuracy: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.6"/><path d="M12 12h.01"/>',
        stamina: '<path d="M2 13h5l2.6-7 4.2 12 2.6-5H22"/>',
        defense: '<path d="M7.5 12.5V7a1.6 1.6 0 0 1 3.2 0V4.6a1.6 1.6 0 0 1 3.2 0V6a1.6 1.6 0 0 1 3.2 0v3a1.6 1.6 0 0 1 3.2 0v5.6a6.6 6.6 0 0 1-6.6 6.6h-.9a6.4 6.4 0 0 1-5.2-2.7l-3.4-4.8a1.6 1.6 0 0 1 2.6-1.9z"/><path d="M10.7 7v4M13.9 6v5M17.1 9v2.5"/>'
    };
    const ball = '<svg class="go-ball" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-width="5"/><path d="M32 3v58M3 32h58M12 11q16 21 0 42M52 11q-16 21 0 42" fill="none" stroke="currentColor" stroke-width="4"/></svg>';
    const shirt = ({ id, name, difficulty, main, alt, accent }) => {
        const body = 'M22 9C24 30 35 38 50 38S76 30 78 9H91C91 30 93 42 100 50V120H0V50C7 42 9 30 9 9Z', stripes = id === 'ar', trim = stripes ? accent : alt;
        const ink = stripes ? '#1B2A63' : id === 'au' ? alt : '#FFFFFF';
        return `<svg viewBox="0 0 100 124" aria-hidden="true">
            <clipPath id="cut-${id}"><path d="${body}"/></clipPath>
            <g clip-path="url(#cut-${id})"><path d="${body}" fill="${main}"/>${stripes ? '<path d="M14 0V124M38 0V124M62 0V124M86 0V124" stroke="#fff" stroke-width="12"/>' : ''}
            <path d="M22 9C24 30 35 38 50 38S76 30 78 9M9 9C9 30 7 42 0 50M91 9C91 30 93 42 100 50M0 120H100" fill="none" stroke="${trim}" stroke-width="9"/></g>
            <text x="50" y="61" font-size="24" fill="${ink}">${name}</text><text x="50" y="110" font-size="62" fill="${ink}">${difficulty}</text>
            <path d="M15.5 0V17M84.5 0V17" stroke="#E9B872" stroke-width="6"/></svg>`;
    };

    /* גודל גופן שממלא את הרוחב, כדי ש"יוון" ו"אוסטרליה" ירגישו שוות */
    const ruler = document.createElement('canvas').getContext('2d');
    const layout = () => {
        const name = $('rival-name'), box = name.parentElement, style = getComputedStyle(box);
        ruler.font = '700 100px Karantina';
        const unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
        /* בחלון גבוה המספרים יושבים ליד השם ולא מתחתיו */
        const beside = style.display === 'grid' ? $('rival-level').closest('dl').offsetWidth + 16 * unit : 0;
        const free = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - beside;
        name.style.setProperty('--fit', Math.min(158 * unit, free / ruler.measureText(name.textContent).width * 100) + 'px');
        const over = document.body.dataset.screen === 'result', r = $(over ? 'result-room' : 'lobby-room').getBoundingClientRect();
        on.room({ x: r.x, y: r.y + (over ? 0 : $('lobby').scrollTop), width: r.width, height: r.height });
    };

    /* ---------- לובי ---------- */
    const WHEN = { day: 'Midday game', golden: 'Sunset game', night: 'Night game' };
    const buildRope = () => {
        $('rope-in').innerHTML = '<svg class="rope-line" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 3Q500 60 1020 3"/></svg>' + COUNTRIES.map((c, i) => {
            const t = (i + .5) / COUNTRIES.length;
            return `<label class="shirt" style="--drop:${(3 + 57 * 2 * t * (1 - t) - 8).toFixed(1)}px;--late:${(-i * .73).toFixed(2)}s"><input type="radio" name="rival" value="${c.id}" aria-label="${c.name}, difficulty ${c.difficulty}, prize ${c.reward} coins">${shirt(c)}</label>`;
        }).join('');
        const rope = $('rope');
        rope.addEventListener('change', e => on.pick(COUNTRIES.find(c => c.id === e.target.value)));
        /* אנטר על חולצה עולה ישר למגרש, וחיצים הולכים לפי מה שרואים: שמאלה זה החולצה שמשמאל */
        rope.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); on.play(); }
            const step = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[e.key];
            if (!step) return;
            e.preventDefault();
            const all = [...rope.querySelectorAll('input')], next = all[(all.indexOf(e.target) + step + all.length) % all.length];
            next.focus({ preventScroll: true }); next.click();
        });
        /* גלגלת רגילה מזיזה את החבל כשהוא לא נכנס כולו */
        rope.addEventListener('wheel', e => { if (rope.scrollWidth > rope.clientWidth + 2 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { rope.scrollLeft -= e.deltaY; e.preventDefault(); } }, { passive: false });
    };
    const buildShop = () => {
        $('shop').innerHTML = UPGRADES.map(u => `<li class="item" data-id="${u.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[u.id]}</svg><div><b>${u.name}</b><span>${u.text}</span><div class="pips" aria-hidden="true">${'<i></i>'.repeat(u.max)}</div></div><button class="buy" type="button"></button></li>`).join('');
        $('shop').addEventListener('click', e => { const b = e.target.closest('.buy'); if (b && !b.disabled) on.buy(b.closest('.item').dataset.id); });
    };
    const me = game => {
        $('level').textContent = game.level; $('coins').textContent = number(game.coins);
        const done = game.wins % 3, left = 3 - done;
        $('balls').innerHTML = [0, 1, 2].map(i => `<i${i < done ? ' class="on"' : ''}></i>`).join('');
        $('next').textContent = left === 1 ? `1 more win to level ${game.level + 1}` : `${left} more wins to level ${game.level + 1}`;
        for (const u of UPGRADES) {
            const item = document.querySelector(`[data-id="${u.id}"]`), level = game.upgrades[u.id], cost = game.cost(u), button = item.querySelector('.buy'), full = level >= u.max;
            item.querySelectorAll('.pips i').forEach((pip, i) => pip.classList.toggle('on', i < level));
            button.textContent = full ? 'Max' : number(cost);
            button.classList.toggle('full', full); button.disabled = full || game.coins < cost;
            button.setAttribute('aria-label', full ? `${u.name}: max level` : `Upgrade ${u.name} to level ${level + 1}, ${cost} coins${game.coins < cost ? ', not enough coins' : ''}`);
        }
    };
    const bought = id => { const item = document.querySelector(`[data-id="${id}"]`); item.classList.remove('bought'); void item.offsetWidth; item.classList.add('bought'); };
    const rival = c => {
        const root = document.documentElement.style;
        root.setProperty('--rival', c.main); root.setProperty('--rival-ink', inkOn(c.main)); root.setProperty('--rival-edge', inkOn(c.main));
        $('rival-flag').replaceChildren(Flags.element(c.id, 84)); $('rival-name').textContent = c.name; $('rival-when').textContent = WHEN[c.time];
        $('rival-level').textContent = c.difficulty; $('rival-prize').textContent = number(c.reward);
        $('away-flag').replaceChildren(Flags.element(c.id, 26)); $('away-name').textContent = c.name; $('end-name').textContent = c.name;
        const input = document.querySelector(`input[value="${c.id}"]`); input.checked = true;
        const rope = $('rope'), a = rope.getBoundingClientRect(), b = input.closest('.shirt').getBoundingClientRect();
        rope.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2, behavior: calm ? 'auto' : 'smooth' });
        layout();
    };

    /* ---------- משחק ---------- */
    const seen = {};
    const text = (id, value) => { if (seen[id] !== value) { seen[id] = value; $(id).textContent = value; return true; } return false; };
    const hud = match => {
        const s = Math.ceil(match.clock), late = match.clock <= 10;
        text('clock', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
        if (seen.late !== late) { seen.late = late; $('clock').classList.toggle('late', late); }
        for (const side of ['home', 'away']) if (text(side + '-score', String(match.score[side])) && match.score[side] && !calm) {
            const b = $(side + '-score'); b.classList.remove('up'); void b.offsetWidth; b.classList.add('up');
        }
        const has = match.ball.owner === match.home, act = has ? 'Shoot' : 'Steal';
        text('touch-act', act);
        if (match.ball.owner && seen.has !== has) { seen.has = has; $('keys').classList.toggle('has', has); }
        const ready = has || match.canSteal;
        if (seen.ready !== ready) { seen.ready = ready; $('touch-act').classList.toggle('ready', ready); }
    };

    const A = 48.59 * Math.PI / 180;
    const meter = m => {
        const box = $('meter');
        if (!m) { if (seen.meter) { seen.meter = false; box.className = 'meter'; } return; }
        if (!seen.meter) { seen.meter = true; box.classList.add('on'); }
        box.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px) scale(${(m.flip ? -m.scale : m.scale).toFixed(3)}, ${m.scale.toFixed(3)})`;
        const angle = -A + 2 * A * m.power, zone = $('meter-zone').style, from = Math.max(0, m.at - m.half) * 100, to = Math.min(1, m.at + m.half) * 100;
        $('meter-ball').setAttribute('transform', `translate(${(-57.4 + 120 * Math.cos(angle)).toFixed(1)} ${(100 - 120 * Math.sin(angle)).toFixed(1)}) rotate(${(m.power * 220).toFixed(0)})`);
        zone.strokeDasharray = `${Math.max(0, to - from)} 200`; zone.strokeDashoffset = -from; zone.opacity = m.far ? 0 : 1;
        box.classList.toggle('hot', m.hot); box.classList.toggle('far', m.far); box.classList.toggle('flip', m.flip);
    };

    let calling, noting;
    const call = (words, kind = '', time = 1100) => {
        const e = $('call'); e.textContent = words; e.className = 'call ' + kind;
        calling?.cancel();
        calling = e.animate(calm ? [{ opacity: 1 }, { opacity: 1 }] : [
            { opacity: 0, transform: 'scale(1.6) rotate(-4deg)', easing: 'cubic-bezier(.2, .9, .25, 1)' }, { opacity: 1, transform: 'scale(1)', offset: .16 },
            { opacity: 1, transform: 'scale(1.03)', offset: .8, easing: 'ease-in' }, { opacity: 0, transform: 'translateY(-30%) scale(.94)' }], { duration: time });
    };
    const note = (words, x, y) => {
        const e = $('note'), at = `translate(${x}px, ${y}px) translate(-50%, -50%)`; e.textContent = words;
        noting?.cancel();
        noting = e.animate([{ opacity: 1, transform: at }, { opacity: 1, transform: at + (calm ? '' : ' translateY(-22px)'), offset: .7 }, { opacity: 0, transform: at + (calm ? '' : ' translateY(-40px)') }], { duration: 950, easing: 'ease-out' });
    };
    const quiet = () => { calling?.cancel(); noting?.cancel(); meter(null); };

    /* ---------- מסכים ---------- */
    const screen = name => { document.body.dataset.screen = name; if (name === 'lobby') $('lobby').scrollTop = 0; if (name !== 'match') layout(); };
    const pause = match => {
        $('break-home').textContent = match.score.home; $('break-away').textContent = match.score.away;
        if (!$('break').open) $('break').showModal();
        $('resume').focus();
    };
    const resume = () => $('break').close();
    const result = ({ match, title, prize }) => {
        const { home, away } = match.score, s = match.stats;
        $('end-home').textContent = home; $('end-away').textContent = away; $('verdict').textContent = title; $('prize').textContent = prize;
        const sums = [['Baskets', `${s.made}/${s.shots}`], ['Threes', s.threes], ['Dunks', s.dunks], ['Steals', s.steals]];
        $('sums').innerHTML = sums.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
        screen('result');
        $('verdict').focus({ preventScroll: true });
    };
    const curtain = message => {
        const c = $('curtain');
        if (message) { $('curtain-text').textContent = message; c.className = 'curtain stuck'; } else c.classList.add('open');
    };

    const init = () => {
        $('logo').innerHTML = $('curtain-logo').innerHTML = Brand.svg();
        document.querySelectorAll('.go > .go-ball').forEach(e => { e.outerHTML = ball; });
        $('home-flag').append(Flags.element('il', 26));
        buildRope(); buildShop();
        $('play').onclick = () => on.play(); $('pause').onclick = () => on.pause(); $('resume').onclick = () => on.resume(); $('quit').onclick = () => on.quit();
        $('again').onclick = () => on.play(); $('leave').onclick = () => on.leave();
        $('break').addEventListener('cancel', e => { e.preventDefault(); on.resume(); });
        addEventListener('resize', layout);
    };

    return { $, on, init, calm, me, bought, rival, hud, meter, call, note, quiet, screen, pause, resume, result, curtain, keys(show, moving) { if (seen.keys !== show) { seen.keys = show; $('keys').classList.toggle('off', !show); } if (seen.moving !== moving) { seen.moving = moving; $('keys').classList.toggle('moved', !moving); } } };
})();
