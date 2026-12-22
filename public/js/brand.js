/* הלוגו: אותיות מהגופן Karantina (רישיון OFL), כשה־ס' היא כדור וה־ל' היא עמוד של סל */

const Brand = (() => {
    const W = 2149, H = 1000, BALL = '#FF6A13', SEAM = '#1B1440';
    const ball = { x: 1870, y: 500, r: 260 };
    const seams = 'M0 -260V260M-260 0H260M-188 -179Q-46 0 -188 179M188 -179Q46 0 188 179';
    const words = [['BASKET', 470], ['BALL', 940]];

    const svg = () => `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${words.map(([t, y]) => `<text x="0" y="${y}" direction="ltr" font-family="Karantina" font-weight="700" font-size="600" textLength="1500" lengthAdjust="spacingAndGlyphs" fill="currentColor">${t}</text>`).join('')}<g transform="translate(${ball.x} ${ball.y}) rotate(-24)"><g class="brand-ball"><circle r="${ball.r}" fill="${BALL}"/><path fill="none" stroke="${SEAM}" stroke-width="22" d="${seams}"/></g></g></svg>`;

    /* אותו לוגו על קנבס, לקיר בעיר */
    const paint = (c, x, y, width, color) => {
        c.save();
        c.translate(x, y); c.scale(width / W, width / W);
        c.fillStyle = color; c.font = '700 600px Karantina'; c.direction = 'ltr'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
        for (const [t, baseline] of words) c.fillText(t, 0, baseline, 1500);
        c.translate(ball.x, ball.y); c.rotate(-24 * Math.PI / 180);
        c.fillStyle = BALL; c.beginPath(); c.arc(0, 0, ball.r, 0, 7); c.fill();
        c.strokeStyle = SEAM; c.lineWidth = 22; c.stroke(new Path2D(seams));
        c.restore();
    };

    return { svg, paint, BALL, SEAM };
})();
