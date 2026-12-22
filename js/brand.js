/* הלוגו: אותיות מהגופן Karantina (רישיון OFL), כשה־ס' היא כדור וה־ל' היא עמוד של סל */

const Brand = (() => {
    const W = 2149, H = 1000, BALL = '#FF6A13', SEAM = '#1B1440';
    const letters = 'M0 0H136V400H305V760Q305 767 300 782L223 1000H87L165 782Q169 770 169 760V533H0ZM1237 400V1000H1101V533H941L963 400ZM1452 400V1000H1316V533H1275L1297 400ZM1620 1000V614Q1620 563 1654 533H1490L1512 400H1816V533H1756V1000ZM1854 1000V867H2008Q2013 867 2013 862V533H1854L1876 400H2149V907Q2149 949 2123 974.5Q2097 1000 2055 1000ZM1969.5 309.5V90.5H1959.6L1967.1 28H2050.3L2090.7 144.1Q2092.1 143.6 2092.1 141.7V90.5H2079L2086.5 28H2149V158.2Q2149 176.5 2138.7 188Q2128.3 199.6 2110.9 201.4L2149 310H2085.1L2028.7 151.6L2026.8 309.5ZM1792.7 110.7H1856.7V258.8L1875 207.5Q1876.9 201.9 1876.9 197.2V90.5H1792.7V28H1940.8V197.2Q1940.8 200.5 1938.4 207.5L1902.2 310H1856.7V357H1792.7ZM1603.8 28V247.5H1630.6V90.5H1614.6L1625 28H1689.8V247.5H1712.4Q1714.7 247.5 1714.7 245.1V90.5H1698.7L1709.1 28H1773.9V266.3Q1773.9 286 1763.1 298Q1752.3 310 1734.5 310H1544.6V90.5H1534.2L1544.6 28ZM1451.5 357V90.5H1432.2L1442.6 28H1515.4V357ZM1185.5 310V90.5H1175.2L1179.9 28H1249.4V52.9L1266.3 28H1275.3Q1311.5 28 1327.2 43.5Q1343 59 1343 95.2V310H1264V247.5H1279V92.9Q1279 90.5 1276.7 90.5H1249.4V310ZM1092.4 310V90.5H1003.1L1013.5 28H1156.4V310ZM1003.1 310V115.9H1067.1V310ZM920.4 206.6V90.5H901.2L911.5 28H984.3V206.6ZM882.4 28V310H818.4V90.5H743.2L753.6 28Z';
    const net = 'M176 232L208 360M236 232L250 360M303 232L303 360M370 232L356 360M430 232L398 360M190 290Q303 316 416 290M206 354Q303 378 400 354';
    const rim = 'M154 232H470';
    const ball = { x: 623, y: 720, r: 280 };
    const seams = 'M0 -280V280M-280 0H280M-202 -193Q-50 0 -202 193M202 -193Q50 0 202 193';

    const svg = () => `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path fill="currentColor" d="${letters}"/><path fill="none" stroke="currentColor" stroke-width="15" stroke-linecap="round" d="${net}"/><path fill="none" stroke="${BALL}" stroke-width="42" stroke-linecap="round" d="${rim}"/><g transform="translate(${ball.x} ${ball.y}) rotate(-24)"><g class="brand-ball"><circle r="${ball.r}" fill="${BALL}"/><path fill="none" stroke="${SEAM}" stroke-width="22" d="${seams}"/></g></g></svg>`;

    /* אותו לוגו על קנבס, לקיר בעיר */
    const paint = (c, x, y, width, color) => {
        c.save();
        c.translate(x, y); c.scale(width / W, width / W); c.lineCap = 'round';
        c.fillStyle = color; c.fill(new Path2D(letters));
        c.strokeStyle = color; c.lineWidth = 15; c.stroke(new Path2D(net));
        c.strokeStyle = BALL; c.lineWidth = 42; c.stroke(new Path2D(rim));
        c.translate(ball.x, ball.y); c.rotate(-24 * Math.PI / 180);
        c.fillStyle = BALL; c.beginPath(); c.arc(0, 0, ball.r, 0, 7); c.fill();
        c.strokeStyle = SEAM; c.lineWidth = 22; c.lineCap = 'butt'; c.stroke(new Path2D(seams));
        c.restore();
    };

    return { svg, paint, BALL, SEAM };
})();
