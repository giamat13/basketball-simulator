/* שחקן בתלת־ממד. אין קבצי אנימציה: כל תנוחה היא אוסף יעדים (ידיים, רגליים, אגן),
   ומרפקים וברכיים מחושבים מהם ב־IK. מרחב מקומי: ‎+z קדימה, ‎+y למעלה, ‎+x לצד שמאל של השחקן. */

const Athlete = (() => {
    const T = THREE, { shade } = Murals;
    const BALL_R = COURT.ballR;
    const SKINS = ['#F6CFAE', '#E9B791', '#D29A6E', '#9C6642', '#6E4429'];
    const LEG = [.44, .45], ARM = [.3, .285], SHOULDER = [.252, .518], HIP = .945 + .048;
    const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    /* אור שוליים עדין שמפריד את הדמות מהמגרש הצבעוני */
    const vinyl = params => {
        const material = new T.MeshStandardMaterial({ roughness: .62, ...params });
        material.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
                float rim = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 3.2);
                outgoingLight += (diffuseColor.rgb * .5 + .25) * rim * .6;
                #include <opaque_fragment>`);
        };
        return material;
    };

    const paint = (geometry, color) => {
        const g = geometry.index ? geometry.toNonIndexed() : geometry, c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) c.toArray(a, i * 3);
        g.setAttribute('color', new T.BufferAttribute(a, 3));
        return g;
    };
    const blob = (rx, ry, rz, x, y, z, detail = 16) => new T.SphereGeometry(1, detail, Math.ceil(detail * .75)).scale(rx, ry, rz).translate(x, y, z);
    const profile = (points, segments = 24, start = 0) => new T.LatheGeometry(points.map(p => new T.Vector2(p[0], p[1])), segments, start);

    /* ---------- גופייה ---------- */
    const jersey = (canvas, team, number) => {
        const c = canvas.getContext('2d'), { width: w, height: h } = canvas;
        const { main, alt, accent, id } = team, home = id === 'il', striped = id === 'ar';
        c.fillStyle = main; c.fillRect(0, 0, w, h);
        if (striped) { c.fillStyle = alt; for (let i = 0; i < 8; i++) c.fillRect(w * (i + .25) / 8, 0, w / 16, h); }
        const trim = striped ? accent : alt;
        /* פסים בצדדים, בתפר שמתחת לבתי השחי */
        for (const u of [0, .5, 1]) {
            c.fillStyle = trim; c.fillRect(w * (u - .036), 0, w * .072, h);
            c.fillStyle = home ? main : accent; c.fillRect(w * (u - .011), 0, w * .022, h);
        }
        /* ישראל: שני פסי הדגל, והמספר במקום המגן */
        if (home) { c.fillStyle = alt; c.fillRect(0, h * .195, w, h * .05); c.fillRect(0, h * .74, w, h * .05); }
        c.fillStyle = trim; c.fillRect(0, 0, w, h * .07);
        const light = home || striped || id === 'au';
        const ink = home || id === 'au' ? alt : striped ? '#1B2A63' : '#FFFFFF', edge = light ? '#FFFFFF' : shade(main, -.45);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        /* גב ב־u=.25, חזית ב־u=.75 */
        for (const u of [.25, .75]) {
            const print = (text, size, y, line) => {
                c.font = `700 ${h * size}px Karantina, sans-serif`;
                c.strokeStyle = edge; c.lineWidth = line; c.strokeText(text, w * u, h * y);
                c.fillStyle = ink; c.fillText(text, w * u, h * y);
            };
            print(team.name, .17, home ? .335 : .345, 7);
            print(String(number), home ? .46 : .54, home ? .57 : .615, 12);
        }
    };

    /* ---------- ראש, במרחב הראש. כדור אחד מעוות, כדי שלא יהיו תפרים בלסת ---------- */
    const jaw = y => { const k = clamp(-y, 0, 1); return k * k * (3 - 2 * k); };
    const skullPoint = (x, y, z) => {
        const k = jaw(y);
        return [x * .19 * (1 - .13 * k), y * .216, z * (z > 0 ? .2 : .205 * (1 - .22 * k)) + .012 * k];
    };
    const faceZ = (x, y) => {
        const ny = y / .216, nx = x / (.19 * (1 - .13 * jaw(ny)));
        return skullPoint(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)))[2];
    };
    const faceGeometry = (skin, hair) => {
        const parts = [], add = (g, color) => { g = paint(g, color); g.deleteAttribute('uv'); parts.push(g); };
        const on = (g, x, y, out = 0) => { const z = faceZ(x, y); return g.rotateX(-y * 2.2).rotateY(Math.atan2(x, z) * .95).translate(x, y, z + out); };
        const skull = new T.SphereGeometry(1, 40, 30), at = skull.attributes.position;
        for (let i = 0; i < at.count; i++) at.setXYZ(i, ...skullPoint(at.getX(i), at.getY(i), at.getZ(i)));
        skull.computeVertexNormals();
        add(skull, skin);
        const dark = '#1C1420';
        for (const s of [-1, 1]) {
            add(blob(.026, .048, .034, s * .186, -.012, -.008, 14), skin);
            add(blob(.012, .028, .02, s * .206, -.012, .002, 10), shade(skin, -.22));
            add(on(blob(.0225, .034, .009, 0, 0, 0, 18), s * .071, .004), dark);
            add(on(blob(.0078, .0095, .005, .007, .014, .007, 8), s * .071, .004), '#FFFFFF');
            add(on(new T.CapsuleGeometry(.0105, .05, 4, 8).rotateZ(Math.PI / 2 + s * .2), s * .074, .074), hair);
        }
        add(on(blob(.024, .019, .024, 0, 0, 0, 14), 0, -.042, .006), shade(skin, -.07));
        const smile = [];
        for (let i = -6; i <= 6; i++) { const u = i / 6, x = .046 * u + .006, y = -.102 + .021 * u * u + .004 * u; smile.push(V(x, y, faceZ(x, y) + .001)); }
        add(new T.TubeGeometry(new T.CatmullRomCurve3(smile), 20, .0062, 8), shade(skin, -.62));
        return T.mergeGeometries(parts);
    };

    const BAND = .108;
    const hairGeometry = style => {
        const cap = (k, len, tilt) => new T.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, len).scale(.19 * k, .216 * k, .204 * k).rotateX(tilt).translate(0, .004, -.004);
        const parts = [];
        if (style === 'short' || style === 'bun') parts.push(cap(1.075, 1.5, -.4));
        if (style === 'short') parts.push(blob(.12, .05, .09, .015, .2, .06, 18), blob(.09, .045, .07, -.05, .195, .02, 16));
        if (style === 'fade') parts.push(cap(1.045, 1.34, -.3), new T.CylinderGeometry(.158, .186, .1, 32, 1).translate(0, .185, -.012), new T.CylinderGeometry(.148, .158, .012, 32).translate(0, .241, -.012));
        if (style === 'bun') parts.push(blob(.078, .074, .078, 0, .215, -.13, 18), new T.TorusGeometry(.042, .016, 8, 18).rotateX(1.05).translate(0, .176, -.1));
        if (style === 'afro' || style === 'curly') {
            const afro = style === 'afro', n = afro ? 230 : 170, R = afro ? .235 : .19, r0 = afro ? .046 : .037;
            for (let i = 0; i < n; i++) {
                const y = 1 - i / n * (afro ? 1.45 : 1.32), a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(a) * r, z = Math.sin(a) * r;
                const Y = y * (afro ? .225 : .205) + (afro ? .045 : .02);
                if (z > -.12 && Y < BAND + .05 - Math.max(0, -z) * .3 && (z > .3 || Y < BAND - .02 || Math.abs(Y - BAND) < .04)) continue;
                if (!afro && Math.abs(Y - BAND + z * .02) < .03) continue;
                const s = r0 + (i * 7 % 5) * .0022;
                parts.push(new T.IcosahedronGeometry(s, 1).translate(x * R, Y, z * R - .012));
            }
            parts.push(cap(1.05, 1.62, -.42));
        }
        return T.mergeGeometries(parts.map(g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; }));
    };

    /* נעל: ערימת אליפסות אופקיות [גובה, עקב, בוהן, חצי רוחב] */
    const rings = (levels, segments = 26, cap = true) => {
        const position = [], index = [];
        for (const [y, back, front, half] of levels) for (let i = 0; i < segments; i++) {
            const t = i / segments * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = Math.pow(Math.pow(Math.abs(c), 2.5) + Math.pow(Math.abs(s), 2.5), -1 / 2.5);
            position.push(s * k * half, y, (back + front) / 2 + c * k * (front - back) / 2);
        }
        for (let j = 0; j < levels.length - 1; j++) for (let i = 0; i < segments; i++) {
            const a = j * segments + i, b = j * segments + (i + 1) % segments;
            index.push(a, b, b + segments, a, b + segments, a + segments);
        }
        if (cap) for (const [row, flip] of [[0, 1], [levels.length - 1, 0]]) {
            const base = row * segments, middle = position.length / 3, [y, back, front] = levels[row];
            position.push(0, y, (back + front) / 2);
            for (let i = 0; i < segments; i++) { const a = base + i, b = base + (i + 1) % segments; flip ? index.push(b, a, middle) : index.push(a, b, middle); }
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals();
        return g;
    };
    const shoeGeometry = (color, trim) => {
        const parts = [], add = (g, c) => { g.deleteAttribute('uv'); parts.push(paint(g, c)); };
        add(rings([[-.03, -.098, .19, .062], [-.03, -.106, .2, .071], [-.018, -.112, .208, .077], [.006, -.112, .208, .0775], [.012, -.106, .2, .072]]), '#FFFFFF');
        add(rings([[.006, -.106, .2, .072], [.028, -.107, .196, .0725], [.048, -.105, .182, .07], [.066, -.102, .155, .066], [.084, -.099, .12, .0615], [.104, -.097, .088, .058], [.13, -.095, .066, .0565], [.16, -.095, .057, .058], [.176, -.096, .056, .061], [.182, -.09, .05, .056]]), color);
        for (let i = 0; i < 4; i++) add(new T.CapsuleGeometry(.0068, .05 - i * .003, 3, 8).rotateZ(Math.PI / 2).translate(0, .076 + i * .017, .142 - i * .0215), '#FFFFFF');
        for (const s of [-1, 1]) for (const k of [0, 1]) add(new T.CapsuleGeometry(.0085, .05, 3, 8).scale(.6, 1, 1).rotateX(.55).translate(s * .0665, .05, -.012 + k * .034), trim);
        add(rings([[.012, -.115, -.07, .045], [.05, -.114, -.07, .042], [.07, -.108, -.07, .034]], 16), trim);
        return T.mergeGeometries(parts);
    };

    /* יד פתוחה, או אצבע מורה מורמת (לסיבוב הכדור בלובי) */
    const handGeometry = point => {
        const parts = [blob(.05, .058, .032, 0, -.045, 0, 16)];
        parts.push(new T.CapsuleGeometry(.0185, .046, 4, 8).rotateZ(point ? .2 : .72).translate(point ? .034 : .056, -.05, .016));
        for (let i = 0; i < 4; i++) {
            const x = (i - 1.5) * -.0275, up = point && i === 0;
            if (point && !up) parts.push(blob(.0175, .02, .024, x, -.098, .018, 10));
            else parts.push(new T.CapsuleGeometry(.0168, up ? .085 : .05, 4, 8).rotateZ((i - 1.5) * -.09).translate(x * 1.06, (up ? -.135 : -.112) + Math.abs(i - 1.5) * .006, .003));
        }
        return T.mergeGeometries(parts.map(g => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; })).scale(1.08, 1.08, 1.08);
    };

    /* ---------- תנוחות ---------- */
    const REST = {
        y: HIP, px: 0, pz: 0, pitch: .02, roll: 0, twist: 0, nod: 0, look: 0, jump: 0,
        rx: -.33, ry: .83, rz: .08, rout: .5, lx: .33, ly: .83, lz: .08, lout: .5,
        rfx: -.13, rfy: 0, rfz: 0, rfp: 0, lfx: .13, lfy: 0, lfz: 0, lfp: 0, toe: .16,
        bx: -.38, by: .5, bz: .34, wrist: 0
    };
    const KEYS = Object.keys(REST);
    const mix = (a, b, k) => a + (b - a) * k;
    const ease = k => k * k * (3 - 2 * k);

    const step = (p, duty, reach, lift, run) => {
        p -= Math.floor(p);
        if (p < duty) { const s = p / duty; return [reach * (1 - 2 * s), 0, mix(-.18, .45 * run, s * s)]; }
        const s = (p - duty) / (1 - duty);
        return [mix(-reach, reach, ease(s)) - Math.sin(s * Math.PI) * .1 * run, lift * Math.sin(Math.pow(s, .75) * Math.PI), mix(.95 * run, -.18, ease(s))];
    };

    class Athlete {
        constructor() {
            this.root = new T.Group();
            this.pose = { ...REST }; this.from = { ...REST };
            this.state = 'move'; this.time = 0; this.blend = 1; this.blendTime = .15;
            this.heading = 0; this.phase = 0; this.dribble = 0; this.clock = Math.random() * 9;
            this.speed = 0; this.forward = 0; this.left = 0;
            this.hasBall = false; this.guard = 0; this.power = 0;
            this.canvas = document.createElement('canvas');
            this.canvas.width = 1024; this.canvas.height = 512;
            const texture = new T.CanvasTexture(this.canvas);
            texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 8;
            this.mat = {
                skin: vinyl(), jersey: vinyl({ map: texture, roughness: .8, side: T.DoubleSide }), shorts: vinyl({ roughness: .8, side: T.DoubleSide }), trim: vinyl({ roughness: .75 }),
                hair: vinyl({ roughness: .95 }), face: vinyl({ vertexColors: true }), shoe: vinyl({ vertexColors: true, roughness: .5 }), sock: vinyl({ color: '#FFFFFF', roughness: .9 })
            };
            this.build();
        }

        build() {
            const { mat, root } = this;
            const mesh = (geometry, material, parent = root) => { const m = new T.Mesh(geometry, material); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
            const torso = this.torso = new T.Group(); root.add(torso);
            mesh(profile([[.194, -.1], [.195, 0], [.19, .1], [.2, .22], [.224, .36], [.231, .46], [.212, .555], [.15, .62], [.104, .652]], 40, Math.PI / 2).scale(1.13, 1, .75), mat.jersey, torso);
            mesh(profile([[.17, .56], [.112, .625], [.082, .665], [.077, .72], [.08, .79]], 24).scale(1.02, 1, .88), mat.skin, torso);
            for (const s of [-1, 1]) {
                mesh(blob(.082, .09, .08, s * SHOULDER[0], SHOULDER[1], 0, 20), mat.skin, torso);
                mesh(new T.TorusGeometry(.083, .0125, 8, 28).scale(1, 1.12, 1).rotateY(Math.PI / 2).rotateZ(s * .3).translate(s * (SHOULDER[0] - .024), SHOULDER[1] - .002, 0), mat.trim, torso);
            }
            const head = this.head = new T.Group(); head.position.set(0, .7, .012); torso.add(head);
            const skull = this.skull = new T.Group(); skull.position.set(0, .205, .02); skull.scale.setScalar(1.06); head.add(skull);
            this.face = mesh(new T.BufferGeometry(), mat.face, skull);
            this.hair = mesh(new T.BufferGeometry(), mat.hair, skull);
            this.band = mesh(new T.CylinderGeometry(1, 1.02, .05, 40, 1, true).scale(.183, 1, .198).rotateX(-.04).translate(0, BAND, 0), mat.trim, skull);
            this.band.material.side = T.DoubleSide;

            this.hips = mesh(profile([[0, -.19], [.09, -.185], [.165, -.14], [.2, -.06], [.2, .03], [.19, .05]], 32).scale(1.1, 1, .76), mat.shorts);
            this.belt = mesh(profile([[.204, -.002], [.206, .042]], 32).scale(1.11, 1, .77), mat.trim);
            const open = Math.PI * .82, stripe = Math.PI * .1;
            const limb = side => {
                const thigh = new T.Group(), shin = new T.Group(), upper = new T.Group(), fore = new T.Group(), foot = new T.Group(), hand = new T.Group();
                root.add(thigh, shin, upper, fore, foot, hand);
                const out = side * Math.PI / 2;
                mesh(profile([[0, -LEG[0] - .072], [.045, -LEG[0] - .058], [.071, -LEG[0]], [.076, -.34], [.09, -.18], [.095, 0]], 18), mat.skin, thigh);
                const cloth = (from, to, r0, r1, start, length, material) => mesh(new T.CylinderGeometry(r0, r1, from - to, 30, 1, true, start, length).translate(0, (from + to) / 2, 0), material, thigh);
                cloth(.03, -.34, .122, .156, out + stripe, Math.PI * 2 - stripe * 2, mat.shorts);
                cloth(.03, -.34, .1225, .1565, out - stripe, stripe * 2, mat.trim);
                cloth(-.34, -.37, .156, .159, 0, Math.PI * 2, mat.trim);
                mesh(profile([[.045, -LEG[1]], [.05, -.36], [.066, -.24], [.075, -.14], [.069, -.04], [.067, .03], [0, .072]], 18).translate(0, 0, -.006), mat.skin, shin);
                mesh(profile([[.057, -LEG[1] + .02], [.06, -.36], [.0705, -.225], [.0735, -.215], [.068, -.21]], 18).translate(0, 0, -.006), mat.sock, shin);
                mesh(new T.CylinderGeometry(.0725, .0705, .026, 18, 1, true).translate(0, -.247, -.006), mat.trim, shin);
                mesh(profile([[0, -ARM[0] - .054], [.036, -ARM[0] - .038], [.051, -ARM[0]], [.056, -.2], [.066, -.09], [.066, 0], [.04, .05], [0, .062]], 18), mat.skin, upper);
                mesh(profile([[0, -ARM[1] - .035], [.036, -ARM[1]], [.043, -.2], [.055, -.085], [.052, 0], [0, .052]], 16), mat.skin, fore);
                mesh(new T.CylinderGeometry(.0465, .043, .055, 16).translate(0, -.225, 0), mat.trim, fore);
                const palm = mesh(handGeometry(false), mat.skin, hand);
                if (side > 0) palm.scale.x = -1;
                else { this.palm = palm; this.finger = mesh(handGeometry(true), mat.skin, hand); this.finger.visible = false; }
                const shoe = mesh(new T.BufferGeometry(), mat.shoe, foot);
                return { thigh, shin, upper, fore, foot, hand, shoe };
            };
            this.R = limb(-1); this.L = limb(1);
        }

        /* מלביש את הדמות בצבעי נבחרת. נקרא גם כשמחליפים יריב בלובי */
        dress(team, number) {
            this.team = team;
            const skin = SKINS[team.skin], light = team.id === 'il';
            jersey(this.canvas, team, number);
            this.mat.jersey.map.needsUpdate = true;
            this.mat.skin.color.set(skin); this.mat.hair.color.set(team.hairColor);
            this.mat.shorts.color.set(team.main);
            this.mat.trim.color.set(team.id === 'ar' ? team.accent : team.alt);
            this.face.geometry.dispose(); this.face.geometry = faceGeometry(skin, team.hairColor);
            this.hair.geometry.dispose(); this.hair.geometry = hairGeometry(team.hair);
            this.band.visible = team.hair === 'curly';
            const shoe = shoeGeometry(light ? '#0B3BC2' : shade(team.main, team.id === 'de' ? .1 : -.1), light ? '#FF6A13' : team.id === 'ar' ? team.accent : team.alt);
            for (const side of [this.R, this.L]) side.shoe.geometry = shoe;
        }

        play(state, blendTime = .14) {
            Object.assign(this.from, this.pose);
            this.state = state; this.time = 0; this.blend = 0; this.blendTime = blendTime;
        }

        /* הליכה וריצה לפי המהירות בפועל, גם הצידה ואחורה */
        locomotion(o, wide) {
            const { speed } = this, run = clamp(speed / 7, 0, 1.25), moving = clamp(speed / .8, 0, 1);
            const dx = speed > .05 ? this.left / speed : 0, dz = speed > .05 ? this.forward / speed : 1;
            const duty = mix(.62, .34, clamp(run * 1.3, 0, 1)), reach = mix(.12, .4, clamp(run * 1.1, 0, 1)) * moving, lift = mix(.05, .27, clamp(run, 0, 1)) * moving;
            const r = step(this.phase, duty, reach, lift, run * moving), l = step(this.phase + .5, duty, reach, lift, run * moving);
            const base = mix(.13, .27, wide) * mix(1, .7, run * (1 - wide));
            o.rfx = -base + dx * r[0]; o.rfz = dz * r[0]; o.rfy = r[1]; o.rfp = r[2] * moving * Math.sign(dz || 1);
            o.lfx = base + dx * l[0]; o.lfz = dz * l[0]; o.lfy = l[1]; o.lfp = l[2] * moving * Math.sign(dz || 1);
            const bounce = Math.cos(this.phase * Math.PI * 4 + .6);
            o.y = mix(HIP, .925, clamp(run, 0, 1)) - wide * .13 + bounce * .03 * run + Math.sin(this.clock * 2.2) * .006 * (1 - moving);
            o.pitch = .02 + dz * run * .27 + wide * .3;
            o.roll = -dx * run * .16;
            o.twist = Math.sin(this.phase * Math.PI * 2) * .22 * run * moving;
            o.nod = -.12 * run - wide * .22;
            return run * moving;
        }

        solve() {
            const o = this.next || (this.next = {}), t = this.time, c = this.clock;
            Object.assign(o, REST);
            const run = this.locomotion(o, this.guard);
            const swing = Math.sin(this.phase * Math.PI * 2);

            if (this.state === 'move') {
                if (this.hasBall) {
                    const top = mix(.94, .86, run), p = this.dribble, s = Math.abs(2 * p - 1);
                    const y = BALL_R + (top - BALL_R) * (1 - (1 - s) * (1 - s));
                    o.bx = -.4; o.by = y; o.bz = mix(.3, .56, run);
                    o.rx = -.385; o.ry = Math.max(y, top - .24) + BALL_R * .95; o.rz = o.bz - .03; o.rout = .3;
                    o.lx = .36; o.ly = 1.02; o.lz = .3 + swing * .1 * run; o.lout = .8;
                    o.pitch += .1; o.y -= .03;
                } else if (this.guard > .02) {
                    const g = this.guard, w = Math.sin(c * 5) * .04;
                    o.rx = mix(o.rx, -.62, g); o.ry = mix(o.ry, 1.2 + w, g); o.rz = mix(o.rz, .36, g); o.rout = .5;
                    o.lx = mix(o.lx, .62, g); o.ly = mix(o.ly, 1.12 - w, g); o.lz = mix(o.lz, .36, g); o.lout = .5;
                } else {
                    const k = clamp(run * 1.4, 0, 1);
                    o.rx = mix(-.32, -.27, k); o.ry = mix(.83, 1.08 + swing * -.14, k); o.rz = mix(.08, .1 - swing * .36, k);
                    o.lx = mix(.32, .27, k); o.ly = mix(.83, 1.08 + swing * .14, k); o.lz = mix(.08, .1 + swing * .36, k);
                }
            } else if (this.state === 'charge') {
                const k = ease(clamp(this.power, 0, 1));
                o.y -= .05 + .12 * k; o.pitch = .1 - .05 * k; o.twist *= .3; o.nod = -.12;
                o.bx = -.07; o.by = mix(1.26, 1.86, k); o.bz = mix(.36, .27, k);
                o.rx = o.bx - .05; o.ry = o.by - .1; o.rz = o.bz - .09; o.rout = .75;
                o.lx = o.bx + .15; o.ly = o.by - .02; o.lz = o.bz + .01; o.lout = .9;
            } else if (this.state === 'release') {
                const up = clamp(t / .1, 0, 1), air = clamp(t / .56, 0, 1), down = clamp((t - .4) / .22, 0, 1);
                o.jump = Math.sin(air * Math.PI) * .52;
                o.y = 1.02; o.pitch = -.02; o.nod = -.18; o.twist = .06;
                const drop = ease(down);
                o.rx = -.1; o.ry = mix(mix(1.8, 2.16, ease(up)), 1.3, drop); o.rz = mix(.3, .42, up); o.rout = .5;
                o.lx = mix(.1, .3, up); o.ly = mix(1.75, 1.35, ease(clamp(t / .3, 0, 1))); o.lz = .32; o.lout = .8;
                const tuck = Math.sin(air * Math.PI);
                o.rfx = -.12; o.lfx = .13; o.rfz = .06 - tuck * .1; o.lfz = -.03 - tuck * .16; o.rfy = tuck * .05; o.lfy = tuck * .09; o.rfp = o.lfp = tuck * .75;
                o.bx = -.09; o.by = 2.3; o.bz = .45; o.wrist = 1.15 * up * (1 - drop);
            } else if (this.state === 'dunk') {
                /* ריצה באוויר, יד ימין מעל הטבעת, הטחה והיתלות קצרה */
                const rise = clamp(t / .38, 0, 1), slam = ease(clamp((t - .38) / .09, 0, 1)), fall = clamp((t - .62) / .3, 0, 1);
                o.jump = 1.02 * (1 - Math.pow(1 - rise, 2.2)) * (1 - fall * fall);
                o.y = 1.01; o.pitch = mix(-.12, .28, slam) * (1 - fall); o.twist = mix(-.35, .3, slam) * (1 - fall); o.nod = -.2 + .25 * slam;
                o.rx = -.16; o.ry = mix(mix(1.5, 2.12, ease(rise)), 1.95, slam); o.rz = mix(.05, .5, slam); o.rout = .5; o.wrist = 1.2 * slam;
                o.lx = .42; o.ly = mix(1.2, 1.5, rise); o.lz = .25; o.lout = 1;
                if (fall) { o.ry = mix(o.ry, 1.2, fall); o.ly = mix(o.ly, 1.15, fall); o.rx = mix(o.rx, -.42, fall); o.wrist *= 1 - fall; }
                const open = Math.sin(clamp(t / .7, 0, 1) * Math.PI);
                o.rfx = -.17; o.lfx = .19; o.rfz = -.3 * open; o.rfy = .28 * open; o.rfp = 1.1 * open; o.lfz = .12 * open; o.lfy = .34 * open; o.lfp = .5 * open;
                o.bx = -.17; o.by = o.ry + .2; o.bz = o.rz + .1;
            } else if (this.state === 'steal') {
                const k = Math.sin(clamp(t / .36, 0, 1) * Math.PI);
                o.y -= .12 * k; o.pitch += .34 * k; o.twist = .55 * k; o.pz = .2 * k;
                o.rx = mix(-.5, .05, k); o.ry = mix(1.05, .92, k); o.rz = mix(.25, .92, k); o.rout = .4;
                o.lx = .5; o.ly = 1.1; o.lz = mix(.2, -.15, k);
            } else if (this.state === 'cheer') {
                const hop = Math.abs(Math.sin(t * 6.4));
                o.jump = hop * .34; o.y = .99 - (1 - hop) * .08; o.pitch = -.08; o.nod = -.22;
                o.rx = -.36 + Math.sin(t * 9) * .05; o.ry = 2.06; o.rz = .06; o.rout = .8;
                o.lx = .36 + Math.sin(t * 9 + 1) * .05; o.ly = 2.06; o.lz = .06; o.lout = .8;
                o.rfp = o.lfp = hop * .6; o.rfz = o.lfz = -hop * .1; o.rfx = -.16; o.lfx = .16;
            } else if (this.state === 'sad') {
                o.y = .87; o.pitch = .62 + Math.sin(c * 2.4) * .025; o.nod = .3; o.pz = -.12;
                o.rx = -.2; o.ry = .6; o.rz = .3; o.rout = .7; o.lx = .2; o.ly = .6; o.lz = .3; o.lout = .7;
                o.rfx = -.19; o.lfx = .19;
            } else if (this.state === 'spin') {
                /* לובי: כדור מסתובב על האצבע */
                const w = Math.sin(c * 1.4) * .012;
                o.px = .035 + w; o.roll = -.03; o.look = .12 + Math.sin(c * .6) * .1; o.nod = -.05; o.rfx = -.17; o.rfz = .1; o.lfx = .12; o.toe = .3;
                o.rx = -.43; o.ry = 1.6 + w; o.rz = .2; o.rout = .5;
                o.lx = .25; o.ly = 1.03; o.lz = .02; o.lout = 1.8;
                o.bx = -.433; o.by = o.ry + BALL_R + .205; o.bz = .215;
            } else if (this.state === 'crossed') {
                const b = Math.sin(c * 1.7) * .008;
                o.px = -.03; o.look = -.1 + Math.sin(c * .5 + 2) * .12; o.nod = -.06; o.lfx = .18; o.lfz = .08; o.toe = .3;
                o.rx = .085; o.ry = 1.36 + b; o.rz = .27; o.rout = 1.3;
                o.lx = -.07; o.ly = 1.29 + b; o.lz = .235; o.lout = 1.3;
            }
            return o;
        }

        /* dt בשניות. x,z,vx,vz במרחב העולם; faceX,faceZ הכיוון הרצוי */
        update(dt, { x, z, vx = 0, vz = 0, heading }) {
            this.clock += dt; this.time += dt;
            let turn = heading - this.heading;
            turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
            this.heading += turn * (1 - Math.exp(-dt * 13));
            const s = Math.sin(this.heading), c = Math.cos(this.heading);
            this.speed += (Math.hypot(vx, vz) - this.speed) * (1 - Math.exp(-dt * 14));
            const f = vx * s + vz * c, l = vx * c - vz * s, k = 1 - Math.exp(-dt * 14);
            this.forward += (f - this.forward) * k; this.left += (l - this.left) * k;
            this.phase += dt * this.speed / (.95 + this.speed * .3);
            const before = this.dribble;
            this.dribble = (this.dribble + dt * (1.75 + Math.min(this.speed, 9) * .09)) % 1;
            this.bounced = this.hasBall && this.state === 'move' && before < .5 && this.dribble >= .5;
            this.blend = Math.min(1, this.blend + dt / this.blendTime);

            const o = this.solve(), p = this.pose, b = ease(this.blend);
            for (const key of KEYS) p[key] = this.blend < 1 ? mix(this.from[key], o[key], b) : o[key];
            this.finger.visible = this.state === 'spin'; this.palm.visible = !this.finger.visible;
            this.root.position.set(x, 0, z);
            this.root.rotation.y = this.heading;
            this.apply(p);
        }

        apply(p) {
            const { torso, hips, belt, head } = this, base = p.y + p.jump;
            torso.position.set(p.px, base, p.pz);
            torso.rotation.set(p.pitch, p.twist, p.roll, 'YXZ');
            hips.position.copy(torso.position); hips.rotation.set(p.pitch * .45, p.twist * -.35, p.roll * .6, 'YXZ');
            belt.position.copy(hips.position); belt.rotation.copy(hips.rotation);
            head.rotation.set(p.nod - p.pitch * .45, p.look - p.twist * .7, -p.roll * .6, 'YXZ');
            torso.updateMatrix(); hips.updateMatrix();

            this.limb(this.R, -1, p.rx, p.ry + p.jump, p.rz, p.rout, p.rfx, p.rfy + p.jump, p.rfz, p.rfp, -p.toe);
            if (p.wrist > .01) this.R.hand.rotateX(p.wrist);
            this.limb(this.L, 1, p.lx, p.ly + p.jump, p.lz, p.lout, p.lfx, p.lfy + p.jump, p.lfz, p.lfp, p.toe);
        }

        limb(m, side, hx, hy, hz, out, fx, fy, fz, fp, yaw) {
            const A = a.set(side * SHOULDER[0], SHOULDER[1], 0).applyMatrix4(this.torso.matrix);
            joint(A, target.set(hx, hy, hz), ARM[0], ARM[1] + .05, pole.set(side * out, -.75, -.7), m.upper, m.fore);
            m.hand.position.copy(end).addScaledVector(dir, -.05); m.hand.quaternion.copy(m.fore.quaternion);

            const H = a.set(side * .108, -.05, 0).applyMatrix4(this.hips.matrix);
            m.foot.rotation.set(fp, yaw * .8, 0, 'YXZ');
            m.foot.position.set(fx, fy + .031 + Math.max(0, Math.sin(fp)) * .13 + Math.max(0, -Math.sin(fp)) * .06, fz);
            joint(H, target.set(0, .1, -.03).applyEuler(m.foot.rotation).add(m.foot.position), LEG[0], LEG[1], pole.set(side * .22, .05, 1), m.thigh, m.shin);
        }

        ballPosition(out) {
            const p = this.pose, s = Math.sin(this.heading), c = Math.cos(this.heading);
            return out.set(this.root.position.x + p.bx * c + p.bz * s, p.by + p.jump, this.root.position.z - p.bx * s + p.bz * c);
        }
    }

    /* IK של שתי עצמות: מניח את שני המקטעים ומחזיר את קצה הגפה ב־end */
    const a = V(), target = V(), pole = V(), dir = V(), side = V(), mid = V(), end = V(), up = V(), M = new T.Matrix4();
    const aimSegment = (group, from, to, towards) => {
        up.subVectors(from, to).normalize();
        side.crossVectors(up, towards).normalize();
        mid2.crossVectors(side, up);
        group.quaternion.setFromRotationMatrix(M.makeBasis(side, up, mid2));
        group.position.copy(from);
    };
    const mid2 = V(), bend = V();
    const joint = (from, to, l1, l2, towards, first, second) => {
        dir.subVectors(to, from);
        const d = clamp(dir.length(), Math.abs(l1 - l2) + .02, l1 + l2 - .004);
        dir.normalize();
        const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
        bend.copy(towards).addScaledVector(dir, -towards.dot(dir)).normalize();
        mid.copy(from).addScaledVector(dir, x).addScaledVector(bend, h);
        end.copy(from).addScaledVector(dir, d);
        aimSegment(first, from, mid, bend);
        aimSegment(second, mid, end, bend);
        dir.subVectors(end, mid).normalize();
    };

    Athlete.BALL_R = BALL_R;
    Athlete.jersey = jersey;
    return Athlete;
})();
