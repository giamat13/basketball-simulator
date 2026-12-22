/* ציור הרצפה: לכל נבחרת ציור מגרש משלה, מצויר לקנבס במטרים אמיתיים.
   ראש הקנבס = הצד הרחוק (הסל של היריב). הקווים הלבנים נבנים בנפרד ב־world.js. */

const Murals = (() => {
    const W = 2 * (COURT.wallX + .3), L = 2 * (COURT.wallZ + .4);
    const { halfW: X, halfL: Z, hoopZ, keyW, keyL } = COURT;

    /* k חיובי מבהיר, שלילי מכהה */
    const shade = (hex, k) => {
        const n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 0, t = Math.abs(k);
        return '#' + [16, 8, 0].map(s => {
            const v = n >> s & 255;
            return Math.round(v + (to - v) * t).toString(16).padStart(2, '0');
        }).join('');
    };

    const disc = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const wedge = (c, x, y, r, a, b, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a, b); c.fill(); };
    const poly = (c, points, color) => { c.fillStyle = color; c.beginPath(); points.forEach(p => c.lineTo(p[0], p[1])); c.fill(); };
    /* מצייר פעמיים: פעם רגיל ופעם מסובב 180 מעלות, כדי ששני הסלים יקבלו אותו ציור */
    const both = (c, fn) => { fn(); c.save(); c.rotate(Math.PI); fn(); c.restore(); };

    const art = {
        /* קשתות טריקולור ופיסות ממפיס */
        it(c, m, a, w) {
            both(c, () => {
                [[15.5, w], [12.6, a], [9.7, w], [6.8, m]].forEach(([r, color]) => disc(c, -X, -Z, r, color));
                c.strokeStyle = m; c.lineWidth = .3; c.lineJoin = 'miter';
                c.beginPath(); for (let i = 0; i < 8; i++) c.lineTo(-6.9 + i * .66, -1.55 + (i % 2 ? .7 : 0)); c.stroke();
                poly(c, [[4.9, -3.9], [6.7, -3.1], [5.1, -2]], a);
                for (let i = 0; i < 9; i++) disc(c, 5.1 + i % 3 * .75, -11.9 + Math.floor(i / 3) * .75, .19, a);
            });
        },
        /* גלים אגאיים ומיאנדר לאורך הקווים */
        gr(c, m, a, w) {
            both(c, () => {
                for (let row = 0; row < 4; row++)
                    for (let i = -3; i <= 3; i++) {
                        const x = i * 3 + (row % 2 ? 1.5 : 0), y = -Z + 7.4 - row * 1.85;
                        [[1.5, w], [1.16, a], [.82, w], [.48, m]].forEach(([r, color]) => disc(c, x, y, r, color));
                    }
                c.fillStyle = m; c.fillRect(-X, -Z + 7.4, X * 2, 1.7);
                c.strokeStyle = w; c.lineWidth = .2;
                for (let y = -5.1; y < 4.6; y += 1.4) {
                    c.beginPath();
                    [[0, 0], [0, 1.1], [1.1, 1.1], [1.1, .35], [.5, .35], [.5, .75]].forEach(p => c.lineTo(-X + .35 + p[0], y + p[1]));
                    c.stroke();
                    c.beginPath(); c.moveTo(-X + .35, y + 1.1); c.lineTo(-X + .35, y + 1.4); c.stroke();
                }
            });
        },
        /* אריחי באוהאוס */
        de(c, m, a, g) {
            const s = X / 2, h = Z * 2 / 7, grey = '#4A4A55', white = '#F3F1EC';
            const tiles = ['Qa Hg Cw Qr', 'Tw Qg Sr Ha', 'Ca Sw Qa Tg', 'Hg Qr'];
            const colors = { a, g, w: white, r: grey };
            both(c, () => tiles.forEach((row, j) => row.split(' ').forEach((t, i) => {
                const x = -X + i * s, y = -Z + j * h, color = colors[t[1]], flip = (i + j) % 2;
                c.save(); c.beginPath(); c.rect(x, y, s, h); c.clip();
                if (flip) { c.fillStyle = shade(m, .1); c.fillRect(x, y, s, h); }
                if (t[0] === 'Q') { disc(c, x + (flip ? s : 0), y + (j % 2 ? h : 0), s, color); disc(c, x + (flip ? s : 0), y + (j % 2 ? h : 0), s * .45, m); }
                if (t[0] === 'H') wedge(c, x + s / 2, y + (flip ? 0 : h), s / 2, flip ? 0 : Math.PI, flip ? Math.PI : Math.PI * 2, color);
                if (t[0] === 'C') { disc(c, x + s / 2, y + h / 2, s * .42, color); disc(c, x + s / 2, y + h / 2, s * .16, m); }
                if (t[0] === 'T') poly(c, flip ? [[x, y], [x + s, y], [x, y + h]] : [[x + s, y], [x + s, y + h], [x, y + h]], color);
                if (t[0] === 'S') for (let k = 0; k < 4; k++) { c.fillStyle = color; c.fillRect(x, y + h * (k * 2 + .5) / 8, s, h / 8); }
                c.restore();
            })));
        },
        /* פסי הגופייה ושמש מאי */
        ar(c, m, w, g) {
            const s = X * 2 / 7;
            for (let i = 1; i < 7; i += 2) { c.fillStyle = w; c.fillRect(-X + i * s, -Z, s, Z * 2); }
            disc(c, 0, 0, 5.1, m);
            for (let i = 0; i < 16; i++) {
                c.save(); c.rotate(i * Math.PI / 8);
                if (i % 2) poly(c, [[-.42, -2.4], [0, -4.8], [.42, -2.4]], g);
                else {
                    c.fillStyle = shade(g, .22); c.beginPath(); c.moveTo(-.34, -2.4);
                    c.bezierCurveTo(-.9, -3.2, .5, -3.6, 0, -4.6); c.bezierCurveTo(1, -3.7, -.1, -3.2, .42, -2.4); c.fill();
                }
                c.restore();
            }
            disc(c, 0, 0, 2.7, g);
        },
        /* זריחה בזהב, גלים בירוק, הצלב הדרומי */
        au(c, m, g, w) {
            [[9.6, .16], [7.6, .32], [5.6, .5]].forEach(([r, k]) => disc(c, 0, -2.4, r, shade(m, k)));
            const wave = (y, amp, color, turn) => {
                c.fillStyle = color; c.beginPath(); c.moveTo(-X, Z);
                for (let x = -X; x <= X + .1; x += .25) c.lineTo(x, y + Math.sin(x * .62 + turn) * amp);
                c.lineTo(X, Z); c.fill();
            };
            wave(-1.2, .9, shade(g, .3), .4); wave(1.1, .9, g, 1.6); wave(3.6, .8, shade(g, -.25), 3); wave(6.2, .7, shade(g, .12), 4.4);
            [[-4.6, 9.6, 1], [4.8, 4.9, .62], [3.2, 8.3, .8], [6.1, 8, .55], [4.7, 11, .75]].forEach(([x, y, r]) => Flags.star(c, x, y, r, 7, .45, w));
        },
        /* שברונים שמצביעים לשני הסלים */
        rs(c, m, b, w) {
            both(c, () => {
                const v = (y, t, color) => poly(c, [[-X, y + 4.4], [0, y], [X, y + 4.4], [X, y + 4.4 + t], [0, y + t], [-X, y + 4.4 + t]], color);
                v(-15.2, 2.3, b); v(-12.9, 1.1, w); v(-9.6, 2.3, b); v(-7.3, 1.1, w); v(-4, 1.6, b);
            });
            c.fillStyle = m; c.fillRect(-X, -.02, X * 2, .04);
        },
        /* קוקרדה: טבעות כחול־לבן־אדום */
        fr(c, m, a, w) {
            [[14.4, a], [12.2, w], [10, m], [7.9, a], [6.1, w], [4.3, m]].forEach(([r, color]) => disc(c, 0, 0, r, color));
        },
        /* מניפות שנפתחות מכל סל */
        es(c, m, y, w) {
            both(c, () => {
                const n = 13, span = Math.PI * 1.12, start = Math.PI / 2 - span / 2;
                disc(c, 0, -hoopZ, 10.6, shade(m, -.32));
                for (let i = 0; i < n; i++) {
                    const a = start + span * i / n, b = a + span / n;
                    wedge(c, 0, -hoopZ, 10.2, a, b, i % 2 ? y : shade(m, -.12));
                    if (i % 2) wedge(c, 0, -hoopZ, 8.1, a, b, '#F58A1C');
                }
                c.strokeStyle = w; c.lineWidth = .16;
                c.beginPath(); c.arc(0, -hoopZ, 8.1, start, start + span); c.stroke();
            });
        },
        /* הדגל כולו: כוכבים בצד הרחוק, פסים בצד הקרוב */
        us(c, m, r, w) {
            for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? w : r; c.fillRect(-X + i * X * 2 / 9, 0, X * 2 / 9 + .02, Z); }
            for (let row = 0; row < 5; row++)
                for (let i = -3; i <= 3; i++) Flags.star(c, i * 3 + (row % 2 ? 1.5 : 0), -1.6 - row * 2.55, .92, 5, .4, w);
            poly(c, [[-X, .02], [-X, -1.1], [X, -1.1], [X, .02]], m);
        }
    };

    /* צבע הרחבה והעיגול המרכזי, נפרדים מהציור כדי שהמגרש יישאר קריא בכל נבחרת */
    const keyColor = { it: ['main', 'main'], gr: ['main', 'main'], de: ['alt', 'alt'], ar: ['accent', 'accent'], au: ['alt', 'alt'], rs: ['main', 'main'], fr: ['main', 'main'], es: ['main', 'main'], us: ['alt', 'main'] };

    const grain = (() => {
        const n = 256, g = document.createElement('canvas');
        g.width = g.height = n;
        const c = g.getContext('2d'), d = c.createImageData(n, n);
        for (let i = 0; i < d.data.length; i += 4) {
            const v = Math.random();
            d.data[i] = d.data[i + 1] = d.data[i + 2] = v > .5 ? 255 : 0;
            d.data[i + 3] = v > .985 || v < .02 ? 34 : Math.random() * 13;
        }
        c.putImageData(d, 0, 0);
        return g;
    })();

    const paint = (canvas, country) => {
        const c = canvas.getContext('2d'), ppm = canvas.width / W;
        const { id, main, alt, accent } = country;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = shade(main, id === 'de' ? .16 : -.26);
        c.fillRect(0, 0, canvas.width, canvas.height);

        c.setTransform(ppm, 0, 0, ppm, canvas.width / 2, canvas.height / 2);
        c.save();
        c.beginPath(); c.rect(-X, -Z, X * 2, Z * 2); c.clip();
        c.fillStyle = main; c.fillRect(-X, -Z, X * 2, Z * 2);
        c.save(); art[id](c, main, alt, accent); c.restore();
        const [far, near] = keyColor[id].map(k => country[k]);
        for (const side of [-1, 1]) {
            c.fillStyle = side < 0 ? far : near;
            c.fillRect(-keyW / 2, side < 0 ? -Z : Z - keyL, keyW, keyL);
            c.beginPath(); c.arc(0, side * (Z - keyL), COURT.circle, 0, 7); c.fill();
        }
        if (id !== 'ar') disc(c, 0, 0, COURT.circle, far);
        c.restore();

        /* גרעיניות של אספלט וסימני שימוש, כדי שזה ייראה כמו צבע על רצפה */
        c.setTransform(1, 0, 0, 1, 0, 0);
        const pattern = c.createPattern(grain, 'repeat');
        c.fillStyle = pattern; c.fillRect(0, 0, canvas.width, canvas.height);
        c.save(); c.scale(5, 5); c.globalAlpha = .5; c.fillStyle = pattern; c.fillRect(0, 0, canvas.width / 5, canvas.height / 5); c.restore();
        c.strokeStyle = 'rgba(20,16,40,.05)'; c.lineCap = 'round';
        for (let i = 0; i < 130; i++) {
            const x = canvas.width * (.2 + Math.random() * .6), y = canvas.height * Math.random(), a = Math.random() * 7, r = ppm * (.15 + Math.random() * .5);
            c.lineWidth = ppm * (.02 + Math.random() * .05);
            c.beginPath(); c.arc(x, y, r, a, a + .5 + Math.random()); c.stroke();
        }
    };

    return { paint, shade, W, L };
})();
