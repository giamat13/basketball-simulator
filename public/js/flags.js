/* דגלים מצוירים בקוד. אימוג'י של דגלים לא מוצג ב־Windows, ופה אותו ציור משרת גם את הממשק וגם את התלת־ממד. */

const Flags = (() => {
    const bars = (c, x, y, w, h, colors, vertical, weights) => {
        const parts = weights || colors.map(() => 1);
        const total = parts.reduce((a, b) => a + b, 0);
        let at = 0;
        colors.forEach((color, i) => {
            const a = at / total, s = parts[i] / total;
            c.fillStyle = color;
            if (vertical) c.fillRect(x + w * a, y, w * s + .5, h);
            else c.fillRect(x, y + h * a, w, h * s + .5);
            at += parts[i];
        });
    };

    const star = (c, cx, cy, r, points, inner, color, turn = 0) => {
        c.fillStyle = color;
        c.beginPath();
        for (let i = 0; i < points * 2; i++) {
            const a = turn - Math.PI / 2 + i * Math.PI / points, k = i % 2 ? r * inner : r;
            c.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
        }
        c.fill();
    };

    const draw = {
        il(c, x, y, w, h) {
            c.fillStyle = '#fff'; c.fillRect(x, y, w, h);
            c.fillStyle = '#0B3BC2';
            c.fillRect(x, y + h * .1, w, h * .155);
            c.fillRect(x, y + h * .745, w, h * .155);
            c.strokeStyle = '#0B3BC2'; c.lineWidth = h * .042; c.lineJoin = 'miter';
            const r = h * .185, cx = x + w / 2, cy = y + h / 2;
            for (const turn of [0, Math.PI]) {
                c.beginPath();
                for (let i = 0; i < 3; i++) {
                    const a = turn - Math.PI / 2 + i * Math.PI * 2 / 3;
                    c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
                }
                c.closePath(); c.stroke();
            }
        },
        us(c, x, y, w, h) {
            bars(c, x, y, w, h, Array.from({ length: 13 }, (_, i) => i % 2 ? '#fff' : '#B9202E'));
            const cw = w * .42, ch = h * 7 / 13;
            c.fillStyle = '#26326B'; c.fillRect(x, y, cw, ch);
            for (let row = 0; row < 9; row++)
                for (let i = 0; i < (row % 2 ? 5 : 6); i++)
                    star(c, x + cw * (row % 2 ? 2 + i * 2 : 1 + i * 2) / 12, y + ch * (row + 1) / 10, h * .029, 5, .4, '#fff');
        },
        es(c, x, y, w, h) { bars(c, x, y, w, h, ['#C4161F', '#FFC400', '#C4161F'], false, [1, 2, 1]); },
        fr(c, x, y, w, h) { bars(c, x, y, w, h, ['#0A2A8C', '#fff', '#E1303B'], true); },
        it(c, x, y, w, h) { bars(c, x, y, w, h, ['#008C45', '#F7F9F8', '#CD212A'], true); },
        de(c, x, y, w, h) { bars(c, x, y, w, h, ['#17171A', '#DD1C1A', '#FFCC00']); },
        rs(c, x, y, w, h) { bars(c, x, y, w, h, ['#C6363C', '#0C4077', '#fff']); },
        ar(c, x, y, w, h) {
            bars(c, x, y, w, h, ['#74ACDF', '#fff', '#74ACDF']);
            const cx = x + w / 2, cy = y + h / 2;
            star(c, cx, cy, h * .15, 16, .55, '#F0A81C');
            c.fillStyle = '#F6B40E'; c.beginPath(); c.arc(cx, cy, h * .08, 0, 7); c.fill();
        },
        gr(c, x, y, w, h) {
            bars(c, x, y, w, h, Array.from({ length: 9 }, (_, i) => i % 2 ? '#fff' : '#0D5EAF'));
            const s = h * 5 / 9;
            c.fillStyle = '#0D5EAF'; c.fillRect(x, y, s, s);
            c.fillStyle = '#fff';
            c.fillRect(x + s * .4, y, s * .2, s);
            c.fillRect(x, y + s * .4, s, s * .2);
        },
        au(c, x, y, w, h) {
            c.fillStyle = '#0B2265'; c.fillRect(x, y, w, h);
            const cw = w / 2, ch = h / 2;
            c.save();
            c.beginPath(); c.rect(x, y, cw, ch); c.clip();
            for (const [color, k] of [['#fff', .2], ['#D2152D', .08]]) {
                c.strokeStyle = color; c.lineWidth = ch * k;
                c.beginPath(); c.moveTo(x, y); c.lineTo(x + cw, y + ch); c.moveTo(x + cw, y); c.lineTo(x, y + ch); c.stroke();
            }
            for (const [color, k] of [['#fff', .34], ['#D2152D', .2]]) {
                c.fillStyle = color;
                c.fillRect(x + cw / 2 - ch * k / 2, y, ch * k, ch);
                c.fillRect(x, y + ch / 2 - ch * k / 2, cw, ch * k);
            }
            c.restore();
            star(c, x + w * .25, y + h * .75, h * .15, 7, .45, '#fff');
            for (const [sx, sy, r] of [[.75, .833, .07], [.625, .442, .07], [.75, .167, .07], [.861, .37, .07], [.8, .542, .04]])
                star(c, x + w * sx, y + h * sy, h * r, r > .05 ? 7 : 5, .45, '#fff');
        }
    };

    /* מצייר דגל לתוך מלבן בקנבס קיים */
    const paint = (ctx, id, x, y, w, h) => {
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        draw[id](ctx, x, y, w, h);
        ctx.restore();
    };

    /* מחזיר אלמנט קנבס מוכן לממשק */
    const element = (id, height = 48) => {
        const canvas = document.createElement('canvas');
        canvas.height = height * 2;
        canvas.width = height * 3;
        canvas.className = 'flag';
        paint(canvas.getContext('2d'), id, 0, 0, canvas.width, canvas.height);
        return canvas;
    };

    return { paint, element, star };
})();
