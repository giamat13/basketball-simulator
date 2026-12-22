/* העולם: מגרש על גג בתל אביב. כאן רק נוף, סלים, קהל ותאורה; השחקנים ב־athlete.js והחוקים ב־match.js. */

const World = (() => {
    const T = THREE, { shade } = Murals;
    const scene = new T.Scene();
    const rnd = (seed => () => (seed = seed * 16807 % 2147483647) / 2147483647)(4217);
    const between = (a, b) => a + rnd() * (b - a);
    const pick = list => list[Math.floor(rnd() * list.length)];

    /* ---------- שעות היום ---------- */
    const TIMES = {
        day: {
            top: '#2B7FE0', mid: '#7FC6F5', low: '#DDF2FB', glow: '#FFFFFF', glowPower: .35, stars: 0,
            light: '#FFF1D8', power: 3.3, dir: [-10, 17, 9], sky: '#D3EAFF', ground: '#E3CDA9', ambient: 1.35,
            seaNear: '#3CC6CB', seaFar: '#1C78CF', glass: '#6E93AD', lit: 0, lamps: 0, cloud: '#FFFFFF', exposure: 1
        },
        golden: {
            top: '#3E73CF', mid: '#F5B08D', low: '#FFE0AE', glow: '#FFF0C0', glowPower: 1, stars: 0,
            light: '#FFDCB2', power: 3.9, dir: [-14, 10, 6], sky: '#DCDDFF', ground: '#F0C09C', ambient: 1.55,
            seaNear: '#4FAFBE', seaFar: '#5C7FC4', glass: '#8C7C9E', lit: .35, lamps: .55, cloud: '#FFD9C2', exposure: 1
        },
        night: {
            top: '#0B1550', mid: '#33358F', low: '#E27CA0', glow: '#FFB08A', glowPower: .55, stars: 1,
            light: '#F2F4FF', power: 3, dir: [-7, 16, 8], sky: '#8C97F0', ground: '#5B4A8C', ambient: 1.15,
            seaNear: '#2A4C9C', seaFar: '#3A3587', glass: '#2C2F63', lit: 1, lamps: 1, cloud: '#6A5BB0', exposure: 1.05
        }
    };
    const COLOR_KEYS = ['top', 'mid', 'low', 'glow', 'light', 'sky', 'ground', 'seaNear', 'seaFar', 'glass', 'cloud'];
    const NUMBER_KEYS = ['glowPower', 'stars', 'power', 'ambient', 'lit', 'lamps', 'exposure'];
    const now = { dir: new T.Vector3(...TIMES.day.dir) };
    COLOR_KEYS.forEach(k => now[k] = new T.Color(TIMES.day[k]));
    NUMBER_KEYS.forEach(k => now[k] = TIMES.day[k]);
    let goal = TIMES.day;

    /* ---------- ערכת בנייה: אוסף גופים צבועים וממזג אותם לקריאת ציור אחת ---------- */
    const kit = () => {
        const parts = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1);
        const add = (geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
            const g = geometry.index ? geometry.toNonIndexed() : geometry;
            g.applyMatrix4(m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
            const c = new T.Color(color), n = g.attributes.position.count, colors = new Float32Array(n * 3);
            for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
            g.setAttribute('color', new T.BufferAttribute(colors, 3));
            parts.push(g);
        };
        const api = {
            add,
            box: (w, h, d, color, ...at) => add(new T.BoxGeometry(w, h, d), color, ...at),
            cyl: (r1, r2, h, color, x, y, z, rx, ry, rz, sides = 12) => add(new T.CylinderGeometry(r1, r2, h, sides), color, x, y, z, rx, ry, rz),
            ball: (r, color, x, y, z, detail = 10) => add(new T.SphereGeometry(r, detail, Math.ceil(detail * .7)), color, x, y, z),
            mesh(material) {
                const mesh = new T.Mesh(T.mergeGeometries(parts), material);
                parts.length = 0;
                return mesh;
            }
        };
        return api;
    };
    const paintMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .86 });

    const canvasTexture = (w, h, draw) => {
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        draw(canvas.getContext('2d'), w, h);
        const texture = new T.CanvasTexture(canvas);
        texture.colorSpace = T.SRGBColorSpace;
        texture.anisotropy = 8;
        return texture;
    };

    /* ---------- שמיים וים ---------- */
    const skyUniforms = {
        top: { value: now.top }, mid: { value: now.mid }, low: { value: now.low }, glow: { value: now.glow },
        glowPower: { value: 0 }, stars: { value: 0 }, sun: { value: new T.Vector3(-.62, .13, -.77).normalize() }
    };
    const buildSky = () => {
        const sky = new T.Mesh(new T.SphereGeometry(1500, 32, 24), new T.ShaderMaterial({
            side: T.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
            vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
            fragmentShader: `
                varying vec3 d; uniform vec3 top, mid, low, glow, sun; uniform float glowPower, stars;
                float hash(vec3 p){ return fract(sin(dot(p, vec3(12.98, 78.23, 37.72))) * 43758.54); }
                void main(){
                    vec3 v = normalize(d); float h = max(v.y, 0.);
                    vec3 c = mix(low, mid, smoothstep(0., .2, h));
                    c = mix(c, top, smoothstep(.12, .62, h));
                    float s = max(dot(v, sun), 0.);
                    c += glow * glowPower * (pow(s, 14.) * .28 + pow(s, 160.) * .5);
                    c = mix(c, glow, smoothstep(.9982, .9987, s) * step(.6, glowPower));
                    vec3 cell = floor(v * 210.);
                    c += stars * step(.9975, hash(cell)) * smoothstep(.1, .45, h) * .8;
                    gl_FragColor = vec4(c, 1.);
                    #include <colorspace_fragment>
                }`
        }));
        sky.renderOrder = -2;
        scene.add(sky);

        const cloudKit = kit();
        for (let i = 0; i < 12; i++) {
            const a = -Math.PI / 2 + (i - 5.5) * .25 + between(-.07, .07), far = between(640, 800), y = 95 + (i * 7 % 5) * 30 + between(-8, 8), s = between(13, 24);
            [.5, .8, 1, .72, .45].forEach((k, j) => {
                const puff = new T.SphereGeometry(s * k * between(.88, 1.12), 18, 12), p = puff.attributes.position;
                for (let n = 0; n < p.count; n++) p.setY(n, Math.max(p.getY(n), -s * .16) * .8);
                puff.computeVertexNormals();
                cloudKit.add(puff, '#fff', Math.cos(a) * far + (j - 2) * s * .92, y, Math.sin(a) * far + between(-4, 4));
            });
        }
        clouds = cloudKit.mesh(new T.MeshLambertMaterial({ fog: false, emissive: '#fff', emissiveIntensity: .45 }));
        scene.add(clouds);
    };
    let clouds;

    const seaUniforms = { near: { value: now.seaNear }, far: { value: now.seaFar }, haze: { value: now.low }, glow: { value: now.glow }, t: { value: 0 }, glowPower: skyUniforms.glowPower };
    const buildSea = () => {
        const sea = new T.Mesh(new T.PlaneGeometry(2600, 1400), new T.ShaderMaterial({
            uniforms: seaUniforms,
            vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
            fragmentShader: `
                varying vec3 w; uniform vec3 near, far, haze, glow; uniform float t, glowPower;
                float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
                float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
                    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
                void main(){
                    float out_ = -w.z - 168.;
                    vec3 c = mix(near, far, smoothstep(0., 170., out_ + noise(w.xz * .03) * 60.));
                    float shore = noise(vec2(w.x * .06, t * .25)) * 7.;
                    for (int i = 0; i < 3; i++) {
                        float line = out_ - shore - float(i) * 11. - sin(t * .5 + float(i)) * 2.5;
                        c = mix(c, vec3(1.), smoothstep(1.5, 0., abs(line)) * (.85 - float(i) * .25) * step(.3, noise(vec2(w.x * .12 + float(i) * 9., t * .3))));
                    }
                    float path = exp(-pow((w.x + out_ * .8 + 120.) / (70. + out_ * .25), 2.));
                    float glint = smoothstep(.79, .95, noise(vec2(w.x * .22, w.z * .75) + t * vec2(.35, .8)));
                    c += glow * glint * (.1 + path * .8 * glowPower) * smoothstep(900., 60., out_);
                    c = mix(c, haze, smoothstep(180., 1100., out_) * .85);
                    gl_FragColor = vec4(c, 1.);
                    #include <colorspace_fragment>
                }`
        }));
        sea.rotation.x = -Math.PI / 2;
        sea.position.set(0, -24.2, -860);
        scene.add(sea);
    };

    /* ---------- העיר הלבנה ---------- */
    const glassMat = new T.MeshStandardMaterial({ roughness: .35, emissive: '#FFD27A', emissiveIntensity: 0 });
    const buildCity = () => {
        const city = kit(), glass = [];
        const walls = ['#FFFFFF', '#FBF7EF', '#F4EDE0', '#FFFFFF', '#F7EFE6', '#FBEBDF', '#EEF2F3', '#FAF1D6'];
        const GROUND = -24;

        const band = (w, h, d, x, y, z) => {
            const g = new T.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
            for (let i = 0; i < p.count; i++) uv.setXY(i, ((Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i)) + x + z) / 17 + y * .37, .5 + p.getY(i) / h);
            g.translate(x, y, z);
            glass.push(g);
        };

        const boiler = (x, y, z, s = 1) => {
            city.cyl(.55 * s, .55 * s, 1.9 * s, '#FFFFFF', x, y + 1.5 * s, z, 0, 0, Math.PI / 2);
            city.box(2 * s, .1 * s, 1.7 * s, '#22335E', x, y + .75 * s, z + 1.05 * s, .75);
            city.box(1.6 * s, 1 * s, .12 * s, '#C9CDD6', x, y + .5 * s, z);
        };

        const house = (x, z, w, d, h) => {
            const color = pick(walls), top = GROUND + h, floors = Math.floor((h - 1) / 3.1);
            city.box(w, h, d, color, x, GROUND + h / 2, z);
            const side = rnd() < .5 ? -1 : 1, bw = w * between(.4, .62), round = rnd() < .6;
            for (let f = 0; f < floors; f++) {
                const y = top - 1.9 - f * 3.1;
                if (y < GROUND + 2) break;
                band(w + .06, 1.15, d + .06, x, y, z);
                const bx = x + side * (w - bw) / 2;
                city.box(bw, .95, 1.3, shade(color, .4), bx, y - 1.1, z + d / 2 + .6);
                if (round) city.cyl(.65, .65, .95, shade(color, .4), bx - side * bw / 2, y - 1.1, z + d / 2 + .6, 0, 0, 0, 14);
            }
            city.box(w + .3, .5, d + .3, shade(color, -.05), x, top + .1, z);
            city.box(2.6, 2.4, 2.6, color, x + side * w * .22, top + 1.4, z - d * .2);
            const n = 1 + Math.floor(rnd() * 3);
            for (let i = 0; i < n; i++) boiler(x - side * w * .3 + i * 2.5 * side, top + .3, z + between(-.1, .25) * d, .9);
            if (rnd() < .35) city.cyl(.04, .04, 4, '#8890A0', x + side * w * .22, top + 4.5, z - d * .2, 0, 0, 0, 5);
        };

        for (let row = 0; row < 8; row++) {
            const z = -33 - row * 14.5;
            for (let x = -150 - row * 9; x <= 150 + row * 9; x += between(12.5, 16)) {
                const ax = Math.abs(x);
                const tall = ax > 30 ? between(16, 24 + Math.min(ax * .07, 9)) : between(10, 17.5);
                house(x, z + between(-2, 2), between(9, 12.5), between(8.5, 10.5), tall);
            }
        }
        /* צידי הגג שלנו */
        for (const s of [-1, 1]) for (let z = -18; z < 34; z += 14) house(s * between(27, 31), z, 11, 10, between(15, 21));

        /* צמרות עצים ברחובות, דקלים בטיילת */
        for (let i = 0; i < 90; i++) city.add(new T.IcosahedronGeometry(between(2, 3.6), 1), pick(['#3F8F4F', '#4C9E55', '#2F7C48', '#6BAF55']), between(-150, 150), GROUND + between(4, 7), -26 - Math.floor(rnd() * 8) * 14.5 + between(-1, 1));
        for (let i = 0; i < 34; i++) {
            const x = -170 + i * 10.4 + between(-2, 2), h = between(9, 13), z = -151 + between(-2, 2);
            city.cyl(.22, .4, h, '#A98B67', x, GROUND + h / 2, z, 0, 0, between(-.06, .06), 6);
            for (let k = 0; k < 7; k++) city.add(new T.ConeGeometry(.65, 4.6, 4).translate(0, 2.1, 0).scale(1, 1, .25), '#3F8A4E', x, GROUND + h, z, 0, k * .9, 1.95 + (k % 2) * .25);
        }
        city.box(560, 1, 24, '#F3DFB4', 0, GROUND - .3, -160);
        city.box(560, 1, 140, '#B9B4AC', 0, GROUND - .5, -80);
        for (let i = 0; i < 46; i++) city.add(new T.ConeGeometry(1.3, .7, 8), pick(['#FF6A13', '#FFFFFF', '#0B3BC2', '#FFC72C', '#EB3B46']), between(-190, 190), GROUND + 2.2, -161 + between(-6, 5));

        /* חזית הקשת של מלון דן */
        const rainbow = ['#E5343D', '#F26B21', '#FBC02D', '#7CB342', '#1FA187', '#2196D9', '#3949AB', '#8E3FA8'];
        city.box(46, 25, 9, '#FFFFFF', 46, GROUND + 12.5, -146);
        for (let i = 0; i < 22; i++) city.box(1.7, 23, .5, rainbow[Math.floor(i / 22 * rainbow.length)], 24.7 + i * 2.03, GROUND + 12.5, -141.4);

        /* מגדלי עזריאלי: עגול, משולש, מרובע. והארובה של רדינג בצפון */
        const tower = (geometry, h, x, z, turn = 0) => {
            city.add(geometry(1, h), '#EDF1F5', x, GROUND + h / 2, z, 0, turn);
            for (let y = 4; y < h - 2; y += 4.4) city.add(geometry(1.012, 1.5), '#7D97B4', x, GROUND + y, z, 0, turn);
        };
        tower((k, h) => new T.CylinderGeometry(9 * k, 9 * k, h, 28), 74, 104, -118);
        tower((k, h) => new T.CylinderGeometry(11.5 * k, 11.5 * k, h, 3), 67, 131, -110, .5);
        tower((k, h) => new T.BoxGeometry(15 * k, h, 15 * k), 60, 156, -124, .35);
        city.cyl(1.9, 3, 58, '#F2F4F6', -132, GROUND + 29, -150, 0, 0, 0, 16);
        for (const y of [40, 46, 52]) city.cyl(2.35, 2.45, 2.6, '#D9363E', -132, GROUND + y, -150, 0, 0, 0, 16);

        /* סירות מפרש */
        for (const [x, z, s] of [[-60, -250, 1], [22, -300, 1.2], [88, -270, 1], [-150, -330, 1.3]]) {
            city.box(5 * s, .9 * s, 1.6 * s, '#FFFFFF', x, GROUND + .6, z);
            city.add(new T.ConeGeometry(2 * s, 8 * s, 3).scale(1, 1, .1), '#FFFFFF', x, GROUND + 5 * s, z);
        }
        scene.add(city.mesh(paintMat));

        /* חלונות: בלילה חלק מהם נדלקים */
        const lit = canvasTexture(512, 64, (c, w, h) => {
            c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
            for (let i = 0; i < 16; i++) if (rnd() < .42) { c.fillStyle = pick(['#FFD98C', '#FFC766', '#FFE7B8', '#F2A64E']); c.fillRect(i * 32 + 2, 0, rnd() < .4 ? 62 : 28, h); }
        });
        lit.wrapS = lit.wrapT = T.RepeatWrapping;
        glassMat.emissiveMap = lit;
        glassMat.emissive.set('#fff');
        scene.add(new T.Mesh(T.mergeGeometries(glass), glassMat));

        /* קיר עם הלוגו */
        const wall = new T.Mesh(new T.PlaneGeometry(15.4, 8.6), new T.MeshStandardMaterial({
            roughness: .9, emissive: '#fff', emissiveIntensity: .22, map: canvasTexture(1540, 860, (c, w, h) => {
                c.fillStyle = '#0B3BC2'; c.fillRect(0, 0, w, h);
                c.fillStyle = '#fff'; c.fillRect(0, h - 34, w, 12);
                Brand.paint(c, 210, 120, 1120, '#fff');
            })
        }));
        wall.material.emissiveMap = wall.material.map;
        const body = kit();
        body.box(15.4, 32, 11, '#F7F1E6', 0, -16, -5.52);
        body.box(15.8, .5, 11.4, '#E9E0D0', 0, .1, -5.5);
        const block = body.mesh(paintMat), side = new T.Group();
        wall.position.y = -4.6;
        side.add(block, wall);
        side.position.set(-24, 10.4, -35);
        side.rotation.y = .4;
        scene.add(side);
    };

    /* ---------- רצפה עם צבע שנשפך ממרכז המגרש כשמחליפים יריב ---------- */
    const wipe = { radius: { value: 0 }, mapB: { value: null } };
    let floorTextures, floorMat, wiping = false;
    const buildFloor = size => {
        const make = () => canvasTexture(size, Math.round(size * Murals.L / Murals.W), () => {});
        floorTextures = [make(), make()];
        floorMat = new T.MeshStandardMaterial({ map: floorTextures[0], roughness: .78 });
        wipe.mapB.value = floorTextures[1];
        floorMat.onBeforeCompile = shader => {
            shader.uniforms.wipeRadius = wipe.radius;
            shader.uniforms.mapB = wipe.mapB;
            shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloor;')
                .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor = (modelMatrix * vec4(position, 1.)).xz;');
            shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
                varying vec2 vFloor; uniform sampler2D mapB; uniform float wipeRadius;
                float spill(vec2 p){ float a = atan(p.y, p.x); return length(p) + sin(a * 5.) * .34 + sin(a * 11. + 1.7) * .2 + sin(a * 23. + .6) * .1; }`)
                .replace('#include <map_fragment>', `
                vec4 paintA = texture2D(map, vMapUv), paintB = texture2D(mapB, vMapUv);
                float edge = wipeRadius > 0. ? wipeRadius - spill(vFloor) : -1.;
                vec4 paint = mix(paintA, paintB, smoothstep(0., .06, edge));
                paint.rgb = mix(paint.rgb, vec3(1.), smoothstep(.0, .05, edge) * smoothstep(.42, .1, edge) * .75);
                diffuseColor *= paint;`);
        };
        const floor = new T.Mesh(new T.PlaneGeometry(Murals.W, Murals.L), floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);
    };

    const buildLines = () => {
        const { halfW: X, halfL: Z, hoopZ, keyW, keyL, circle, three } = COURT;
        const layer = (t, y, material) => {
            const parts = [];
            const rect = (x0, z0, x1, z1) => {
                const g = new T.PlaneGeometry(Math.abs(x1 - x0) || t, Math.abs(z1 - z0) || t);
                parts.push(g.rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2));
            };
            const arc = (x, z, r, a, len) => parts.push(new T.RingGeometry(r - t / 2, r + t / 2, 72, 1, a, len).rotateX(-Math.PI / 2).translate(x, 0, z));
            rect(-X - t / 2, -Z, X + t / 2, -Z); rect(-X - t / 2, Z, X + t / 2, Z);
            rect(-X, -Z, -X, Z); rect(X, -Z, X, Z); rect(-X, 0, X, 0);
            arc(0, 0, circle, 0, Math.PI * 2);
            const cornerX = 6.6, reach = Math.sqrt(three * three - cornerX * cornerX), spread = Math.acos(cornerX / three);
            for (const s of [-1, 1]) {
                const k = keyW / 2, end = s * (Z - keyL);
                rect(-k, s * Z, -k, end); rect(k, s * Z, k, end); rect(-k - t / 2, end, k + t / 2, end);
                /* הטבעת מסובבת ב־90° כך שזווית חיובית בגיאומטריה פונה ל־‎-z */
                arc(0, end, circle, s > 0 ? 0 : Math.PI, Math.PI);
                arc(0, s * hoopZ, 1.25, s > 0 ? 0 : Math.PI, Math.PI);
                arc(0, s * hoopZ, three, (s > 0 ? 0 : Math.PI) + spread, Math.PI - spread * 2);
                for (const x of [-cornerX, cornerX]) rect(x, s * Z, x, s * (hoopZ - reach));
                for (const x of [-k - .12, k + .12]) for (const d of [1.75, 3.1, 4]) rect(x - .1, s * (Z - d), x + .1, s * (Z - d));
            }
            const lines = new T.Mesh(T.mergeGeometries(parts), material);
            lines.position.y = y;
            lines.receiveShadow = true;
            scene.add(lines);
        };
        /* שכבה כהה ורחבה מתחת ללבן, כדי שהקווים ייקראו גם על צבע לבן */
        layer(.15, .003, new T.MeshBasicMaterial({ color: '#0A1030', transparent: true, opacity: .2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
        layer(.08, .006, new T.MeshStandardMaterial({ color: '#fff', roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    };

    /* ---------- סלים ---------- */
    const tint = { main: new T.MeshStandardMaterial({ roughness: .7 }) };
    const hoops = {};
    const buildHoops = () => {
        /* הזרוע פונה ישר למצלמה, והיסט העומק מונע ממנה לבצבץ דרך הלוח */
        const steel = new T.MeshStandardMaterial({ color: '#18224F', roughness: .45, metalness: .2, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
        const white = new T.MeshStandardMaterial({ color: '#fff', roughness: .5, transparent: true });
        const rimMat = new T.MeshStandardMaterial({ color: '#FF5A0A', roughness: .4, emissive: '#FF4A00', emissiveIntensity: .25 });
        const netTex = canvasTexture(512, 256, (c, w, h) => {
            c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round';
            const n = 12, s = w / n;
            for (let i = -6; i <= n; i++) {
                c.beginPath(); c.moveTo(i * s, 0); c.lineTo((i + 5) * s, h); c.stroke();
                c.beginPath(); c.moveTo((i + 6) * s, 0); c.lineTo((i + 1) * s, h); c.stroke();
            }
            c.lineWidth = 12; c.beginPath(); c.moveTo(0, h - 5); c.lineTo(w, h - 5); c.stroke();
        });
        netTex.wrapS = T.RepeatWrapping;
        for (const s of [-1, 1]) {
            const g = new T.Group(), { hoopZ, boardZ, boardW: W, boardH: H, boardY, rimY, rimR } = COURT;
            const near = s > 0;
            const cast = m => { m.castShadow = true; g.add(m); return m; };
            const curve = new T.CatmullRomCurve3([[0, 0, 14.2], [0, 1.5, 14.2], [0, 2.75, 14.05], [0, 3.4, 13.3], [0, 3.45, 12.4], [0, 3.45, 11.89]].map(p => new T.Vector3(p[0], p[1], p[2] * s)));
            const pole = cast(new T.Mesh(new T.TubeGeometry(curve, 28, .1, 12), near ? new T.MeshStandardMaterial({ color: '#18224F', roughness: .45, transparent: true }) : steel));
            const pad = cast(new T.Mesh(new T.RoundedBoxGeometry(.52, 1.75, .52, 3, .09), near ? new T.MeshStandardMaterial({ color: '#0B3BC2', roughness: .6, transparent: true }) : tint.main));
            pad.position.set(0, .9, s * 14.2);
            const board = new T.Mesh(new T.BoxGeometry(W, H, .05), new T.MeshStandardMaterial({ color: '#fff', roughness: .25, transparent: near, opacity: near ? .3 : 1 }));
            board.castShadow = true;
            board.position.set(0, boardY, s * (boardZ + .025));
            g.add(board);
            const frame = (w, h, t, y, material) => {
                for (const k of [-1, 1]) {
                    const a = cast(new T.Mesh(new T.BoxGeometry(w + t, t, .075), material)); a.position.set(0, y + k * h / 2, s * (boardZ + .02));
                    const b = cast(new T.Mesh(new T.BoxGeometry(t, h, .075), material)); b.position.set(k * w / 2, y, s * (boardZ + .02));
                }
            };
            frame(W, H, .07, boardY, near ? white : tint.main);
            frame(.62, .46, .05, rimY + .3, near ? white : tint.main);
            const rim = cast(new T.Mesh(new T.TorusGeometry(rimR, .024, 10, 40), rimMat.clone()));
            rim.rotation.x = Math.PI / 2;
            rim.position.set(0, rimY, s * hoopZ);
            const plate = cast(new T.Mesh(new T.BoxGeometry(.2, .07, boardZ - hoopZ - rimR), rimMat));
            plate.position.set(0, rimY - .01, s * (hoopZ + rimR + (boardZ - hoopZ - rimR) / 2));
            const net = new T.Mesh(new T.CylinderGeometry(rimR, rimR * .62, .5, 24, 6, true), new T.MeshStandardMaterial({ map: netTex, transparent: true, side: T.DoubleSide, depthWrite: false, roughness: .8 }));
            net.position.set(0, rimY - .25, s * hoopZ);
            net.castShadow = false;
            g.add(net);
            scene.add(g);
            hoops[near ? 'near' : 'far'] = { group: g, pole, pad, board, frame: white, rim, net, rest: net.geometry.attributes.position.array.slice(), swish: 0, shake: 0, glow: 0 };
        }
    };
    const updateHoop = (hoop, dt) => {
        if (hoop.swish > 0) {
            hoop.swish = Math.max(0, hoop.swish - dt * 1.7);
            const p = hoop.net.geometry.attributes.position, r = hoop.rest, k = hoop.swish, wave = Math.sin(k * 13) * k;
            for (let i = 0; i < p.count; i++) {
                const d = .5 - (r[i * 3 + 1] + .25) / .5 + .5;
                const w = 1 + Math.sin(d * Math.PI) * wave * .55;
                p.setXYZ(i, r[i * 3] * w, r[i * 3 + 1] + d * d * Math.max(0, wave) * .3, r[i * 3 + 2] * w);
            }
            p.needsUpdate = true;
        }
        hoop.shake = Math.max(0, hoop.shake - dt * 3);
        hoop.group.rotation.x = Math.sin(hoop.shake * 24) * hoop.shake * .006;
        hoop.rim.material.emissiveIntensity += ((hoop.glow ? 1.5 : .25) - hoop.rim.material.emissiveIntensity) * Math.min(1, dt * 12);
    };

    /* ---------- הגג: גדרות, טריבונות, קהל ואביזרים ---------- */
    const fenceTexture = () => {
        const t = canvasTexture(128, 128, (c, w) => {
            c.strokeStyle = '#fff'; c.lineWidth = 6;
            for (const [a, b] of [[0, 0], [1, 0]]) { c.beginPath(); c.moveTo(a ? w : 0, b); c.lineTo(a ? 0 : w, w); c.stroke(); }
            for (const [x, y] of [[0, 0], [w, 0], [0, w], [w, w]]) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.stroke(); }
        });
        t.wrapS = t.wrapT = T.RepeatWrapping;
        return t;
    };
    const bulbs = [];
    let bulbMat, lampMat, bunting;
    const buildRoof = () => {
        const roof = kit(), { wallX, wallZ } = COURT;
        const RX = 16.5, back = -18.4, front = 24, plaster = '#FBF8F1', cope = '#FFFFFF', rail = '#18224F';
        /* משטח הגג סביב המגרש, בגובה מעט נמוך מהצבע */
        roof.box(RX * 2, 1, front - back, '#E4DACB', 0, -.53, (front + back) / 2);
        roof.box(RX * 2, 26, front - back - 1, '#F4EEE2', 0, -14, (front + back) / 2);
        for (const s of [-1, 1]) {
            roof.box(.5, 1.25, front - back, plaster, s * RX, .6, (front + back) / 2);
            roof.box(.7, .14, front - back, cope, s * RX, 1.28, (front + back) / 2);
        }
        roof.box(RX * 2, .6, .5, plaster, 0, .28, back);
        roof.box(RX * 2 + .4, .12, .7, cope, 0, .62, back);

        /* גדר נמוכה בצדדים, כלוב גבוה מאחורי הסל הרחוק */
        const fence = (w, h, x, z, turn) => {
            const tex = fenceTexture();
            tex.repeat.set(w / .24, h / .24);
            const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, transparent: true, side: T.DoubleSide, depthWrite: false, color: '#E9EEF6', roughness: .6 }));
            m.position.set(x, h / 2 + .05, z); m.rotation.y = turn;
            scene.add(m);
        };
        const post = (x, z, h) => roof.cyl(.055, .055, h, rail, x, h / 2, z, 0, 0, 0, 8);
        const high = 4.6, edge = wallX + .25, end = wallZ + .3;
        fence(edge * 2, high, 0, -end, 0);
        for (let i = 0; i <= 6; i++) post(-edge + i * edge / 3, -end, high);
        for (const y of [.12, high]) roof.box(edge * 2, .08, .08, rail, 0, y, -end);
        for (const s of [-1, 1]) {
            fence(end * 2, 1.05, s * edge, 0, Math.PI / 2);
            for (let i = 1; i <= 10; i++) post(s * edge, -end + i * end / 5, 1.1);
            roof.box(.09, .09, end * 2, rail, s * edge, 1.1, 0);
            /* טריבונות */
            for (let k = 0; k < 3; k++) {
                roof.box(1, .45 * (k + 1), 19, k % 2 ? '#F3ECDF' : '#EAE0CF', s * (10.9 + k), .225 * (k + 1), -2.5);
                roof.box(.46, .07, 19, '#E9B872', s * (10.72 + k), .45 * (k + 1) + .035, -2.5);
            }
        }

        /* דודי שמש, מזגנים, עציצים */
        const boiler = (x, z, s) => {
            roof.cyl(.42 * s, .42 * s, 1.5 * s, '#FFFFFF', x, 1.75 * s, z, 0, 0, Math.PI / 2, 18);
            roof.box(1.55 * s, .08, 1.5 * s, '#1E2E5C', x, .95 * s, z + .95 * s, .72);
            roof.box(1.62 * s, .05, 1.57 * s, '#D6DAE2', x, .92 * s, z + .95 * s, .72);
            for (const k of [-.6, .6]) roof.cyl(.03, .03, 1.5 * s, '#9AA3B5', x + k * s, .8 * s, z, 0, 0, 0, 6);
        };
        boiler(-13.4, -16.6, 1.15); boiler(-11.2, -16.6, 1.15); boiler(12.6, -16.6, 1.15); boiler(14.8, -14, 1);
        for (const [x, z] of [[-14.6, 9.4], [14.6, 10.4]]) {
            roof.box(1.1, .9, .5, '#F2F3F5', x, .45, z); roof.cyl(.32, .32, .06, '#8E97A8', x - Math.sign(x) * .1, .45, z + .26, Math.PI / 2, 0, 0, 16);
        }
        const pot = (x, z, kind) => {
            roof.cyl(.42, .32, .6, kind ? '#E7E3DC' : '#C8643C', x, .3, z, 0, 0, 0, 14);
            if (kind === 'cactus') for (const [dx, dy, r] of [[0, .95, .34], [-.24, 1.45, .25], [.2, 1.5, .27], [-.02, 1.9, .2], [.42, 1.15, .2]]) roof.add(new T.SphereGeometry(r, 10, 8).scale(1, 1.25, .42), dy > 1.6 ? '#6FB06B' : '#4E9B5E', x + dx, dy, z);
            else for (let i = 0; i < 12; i++) roof.add(new T.IcosahedronGeometry(between(.18, .34), 1), pick(['#D42C86', '#E6489B', '#C01F75', '#3F8F4F']), x + between(-.45, .45), between(.75, 1.75), z + between(-.35, .35));
        };
        pot(-8.4, -16.8); pot(-6.9, -16.9, 'cactus'); pot(8.2, -16.8); pot(9.7, -16.6); pot(6.8, -17, 'cactus'); pot(-15, 3.4); pot(15, 4.2, 'cactus');

        /* כיסאות כתר, צידנית ועגלת כדורים */
        const chair = (x, z, turn, color = '#FFFFFF') => {
            const c = Math.cos(turn), s = Math.sin(turn), put = (w, h, d, lx, y, lz, rx = 0) => roof.box(w, h, d, color, x + lx * c + lz * s, y, z - lx * s + lz * c, rx, turn);
            put(.5, .05, .48, 0, .44, 0); put(.5, .5, .05, 0, .72, -.24, -.12);
            for (const [lx, lz] of [[-.21, -.2], [.21, -.2], [-.21, .2], [.21, .2]]) put(.05, .44, .05, lx, .22, lz);
            for (const k of [-.26, .26]) { put(.05, .04, .44, k, .66, 0); put(.05, .24, .05, k, .54, .2); }
        };
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) chair(s * 10.9, 9 + i * .95, -s * Math.PI / 2 + between(-.25, .25), i === 2 ? '#0B3BC2' : '#FFFFFF');
        roof.box(.8, .5, .5, '#0B3BC2', -10.8, .25, 13.2); roof.box(.84, .12, .54, '#FFFFFF', -10.8, .55, 13.2);
        roof.box(.5, .9, 1.7, rail, 10.7, .3, -13.6);
        for (let i = 0; i < 4; i++) roof.ball(.2, '#F2691B', 10.7, .95, -14.2 + i * .42, 14);

        /* עמודי תאורה */
        for (const x of [-1, 1]) for (const z of [-1, 1]) {
            roof.cyl(.07, .1, 7.6, rail, x * 10.1, 3.8, z * 13.9, 0, 0, 0, 10);
            roof.box(1.5, .5, .3, rail, x * 9.9, 7.6, z * 13.8, z * .5, x * z * .4);
        }
        const mesh = roof.mesh(paintMat);
        mesh.receiveShadow = true; mesh.castShadow = true;
        scene.add(mesh);
        lampMat = new T.MeshBasicMaterial({ color: '#fff' });
        for (const x of [-1, 1]) {
            const lamp = new T.Mesh(new T.PlaneGeometry(1.35, .38), lampMat);
            lamp.position.set(x * 9.86, 7.53, -13.62); lamp.rotation.set(.5, -x * .4, 0, 'YXZ');
            scene.add(lamp);
        }

        /* שרשראות נורות */
        bulbMat = new T.MeshStandardMaterial({ color: '#FFF3D6', emissive: '#FFC45C', emissiveIntensity: 0, roughness: .4 });
        const wires = [];
        const string = (a, b, sag, n) => {
            const at = k => new T.Vector3().lerpVectors(a, b, k).setY(a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * sag);
            const curve = new T.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => at(i / 8)));
            wires.push(new T.TubeGeometry(curve, 24, .014, 4).toNonIndexed());
            for (let i = 1; i < n; i++) bulbs.push(at(i / n).add(new T.Vector3(0, -.1, 0)));
        };
        const top = (x, z) => new T.Vector3(x * 10.1, 7.2, z * 13.9);
        string(top(-1, -1), top(1, -1), 1.1, 22);
        string(top(-1, -1), top(-1, 1), 1.5, 26);
        string(top(1, -1), top(1, 1), 1.5, 26);
        scene.add(new T.Mesh(T.mergeGeometries(wires), new T.MeshBasicMaterial({ color: '#2A2F4A' })));
        const bulbMesh = new T.InstancedMesh(new T.SphereGeometry(.085, 8, 6), bulbMat, bulbs.length);
        bulbs.forEach((p, i) => bulbMesh.setMatrixAt(i, new T.Matrix4().setPosition(p)));
        scene.add(bulbMesh);

        /* דגלונים בצבעי שתי הנבחרות */
        const flag = new T.BufferGeometry();
        flag.setAttribute('position', new T.Float32BufferAttribute([-.21, 0, 0, .21, 0, 0, 0, -.52, 0], 3));
        flag.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
        bunting = new T.InstancedMesh(flag, new T.MeshBasicMaterial({ side: T.DoubleSide }), 40);
        const o = new T.Object3D();
        for (let i = 0; i < 40; i++) {
            const k = (i % 20 + .5) / 20, half = Math.floor(i / 20);
            o.position.set((half ? k : k - 1) * edge, high + .04 - Math.sin(k * Math.PI) * .5, -end + .08);
            o.rotation.set(between(-.2, .2), between(-.3, .3), (k - .5) * -.3);
            o.updateMatrix(); bunting.setMatrixAt(i, o.matrix); bunting.setColorAt(i, new T.Color('#fff'));
        }
        scene.add(bunting);
    };

    /* ---------- קהל ---------- */
    const crowd = { people: [], hype: 0 };
    const buildCrowd = density => {
        const spots = [];
        for (const s of [-1, 1]) for (let row = 0; row < 3; row++) for (let i = 0; i < 21; i++) if (rnd() < density) spots.push({ x: s * (10.78 + row), y: .45 * (row + 1) + .07, z: -11.4 + i * .88 + between(-.12, .12), side: s });
        const n = spots.length;
        const make = (geometry, count, shadow) => {
            const m = new T.InstancedMesh(geometry, new T.MeshStandardMaterial({ roughness: .8 }), count);
            m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.castShadow = !!shadow; m.frustumCulled = false;
            scene.add(m); return m;
        };
        crowd.body = make(new T.CapsuleGeometry(.215, .34, 4, 10).scale(1, 1, .78).translate(0, .42, 0), n, true);
        crowd.legs = make(new T.CapsuleGeometry(.1, .34, 3, 8).rotateX(Math.PI / 2).translate(0, .1, .24), n * 2);
        crowd.head = make(new T.SphereGeometry(.165, 12, 10).scale(1, 1.12, 1).translate(0, .98, 0), n);
        crowd.hair = make(new T.SphereGeometry(.185, 12, 8, 0, Math.PI * 2, 0, 1.55).rotateX(-.35).translate(0, 1.01, -.015), n);
        crowd.arms = make(new T.CapsuleGeometry(.055, .4, 3, 8).translate(0, -.24, 0), n * 2);
        const skins = ['#F3CDA8', '#E5B189', '#C98E62', '#A06A43', '#74482C'], hairs = ['#1C1411', '#3A251A', '#5C3B22', '#A87942', '#D9B26A', '#777777'];
        crowd.people = spots.map((p, i) => {
            const skin = new T.Color(pick(skins)), scale = between(.92, 1.08);
            crowd.head.setColorAt(i, skin); crowd.hair.setColorAt(i, new T.Color(pick(hairs)));
            crowd.arms.setColorAt(i * 2, skin); crowd.arms.setColorAt(i * 2 + 1, skin);
            const jeans = new T.Color(pick(['#2F4472', '#1F2A44', '#6B7280', '#D8C7A6', '#22252E']));
            crowd.legs.setColorAt(i * 2, jeans); crowd.legs.setColorAt(i * 2 + 1, jeans);
            return { ...p, scale, phase: rnd() * 7, tempo: between(.85, 1.2), fan: rnd() < .68 ? 'home' : 'away', keen: between(.55, 1), tone: rnd() };
        });
    };
    const O = new T.Object3D(), P = new T.Object3D();
    P.add(O);
    const updateCrowd = (dt, t) => {
        crowd.hype = Math.max(0, crowd.hype - dt * .55);
        const { body, legs, head, hair, arms, people } = crowd;
        people.forEach((p, i) => {
            const mood = crowd.fan && crowd.fan !== p.fan ? 0 : crowd.hype * p.keen;
            const beat = Math.sin(t * 9 * p.tempo + p.phase), hop = mood > .15 ? Math.abs(beat) * .3 * Math.min(1, mood * 1.6) : 0;
            const up = Math.min(1, mood * 2.2);
            P.position.set(p.x, p.y + hop + up * .12, p.z);
            P.rotation.set(0, p.side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
            P.rotation.y += Math.sin(t * .5 + p.phase) * .12;
            P.scale.setScalar(p.scale);
            O.position.set(0, 0, 0); O.rotation.set(.1 + Math.sin(t * 1.3 * p.tempo + p.phase) * .035, 0, up * beat * .07);
            P.updateMatrixWorld();
            for (const m of [body, head, hair]) m.setMatrixAt(i, O.matrixWorld);
            for (const k of [0, 1]) {
                const s = k ? 1 : -1;
                O.position.set(s * .1, up * -.04, 0); O.rotation.set(up * .5, 0, 0); O.updateMatrixWorld();
                legs.setMatrixAt(i * 2 + k, O.matrixWorld);
                O.position.set(s * .235, .68, 0);
                O.rotation.set(-.75 + up * -2, 0, s * (.12 + up * (.35 + beat * .25))); O.updateMatrixWorld();
                arms.setMatrixAt(i * 2 + k, O.matrixWorld);
            }
        });
        for (const m of [body, legs, head, hair, arms]) m.instanceMatrix.needsUpdate = true;
    };

    /* ---------- אור ---------- */
    let sun, hemi, fill;
    const buildLight = size => {
        sun = new T.DirectionalLight('#fff', 3);
        sun.castShadow = true;
        sun.shadow.mapSize.set(size, size);
        Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 });
        sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 2.4;
        hemi = new T.HemisphereLight('#fff', '#ccc', 1);
        fill = new T.DirectionalLight('#fff', .55);
        fill.position.set(9, 7, 14);
        scene.add(sun, sun.target, hemi, fill);
        scene.fog = new T.Fog('#fff', 55, 520);
    };
    const applyTime = () => {
        sun.color.copy(now.light); sun.intensity = now.power;
        sun.position.copy(now.dir).multiplyScalar(1.9);
        hemi.color.copy(now.sky); hemi.groundColor.copy(now.ground); hemi.intensity = now.ambient;
        fill.color.copy(now.sky);
        scene.fog.color.copy(now.low).lerp(now.mid, .25);
        skyUniforms.glowPower.value = now.glowPower; skyUniforms.stars.value = now.stars;
        glassMat.color.copy(now.glass); glassMat.emissiveIntensity = now.lit * 1.1;
        bulbMat.emissiveIntensity = now.lamps * 2.6;
        bunting.material.color.setScalar(1 - now.stars * .25);
        lampMat.color.set('#8F9BB3').lerp(new T.Color('#FFFFFF'), now.lamps);
        clouds.material.color.copy(now.cloud); clouds.material.emissive.copy(now.cloud);
        World.exposure = now.exposure;
    };

    /* ---------- ממשק חיצוני ---------- */
    const setOpponent = (country, instant) => {
        if (wiping) finishWipe();
        const idle = instant ? floorMat.map : wipe.mapB.value;
        Murals.paint(idle.image, country);
        idle.needsUpdate = true;
        goal = TIMES[country.time];
        const main = new T.Color(country.main), alt = new T.Color(country.alt), ball = [main, alt, new T.Color('#FFFFFF'), new T.Color(HOME.alt)];
        tint.main.color.copy(main);
        for (let i = 0; i < bunting.count; i++) bunting.setColorAt(i, ball[i % 4]);
        bunting.instanceColor.needsUpdate = true;
        const home = ['#FFFFFF', '#0B3BC2', '#FFFFFF', '#9CC3FF'], away = [country.main, country.alt, country.accent, country.main];
        crowd.people.forEach((p, i) => crowd.body.setColorAt(i, new T.Color((p.fan === 'home' ? home : away)[Math.floor(p.tone * 4)])));
        crowd.body.instanceColor.needsUpdate = true;
        if (instant) {
            COLOR_KEYS.forEach(k => now[k].set(goal[k]));
            NUMBER_KEYS.forEach(k => now[k] = goal[k]);
            now.dir.set(...goal.dir);
            applyTime();
        } else { wiping = true; wipe.radius.value = .01; }
    };
    const finishWipe = () => {
        const a = floorMat.map;
        floorMat.map = wipe.mapB.value; wipe.mapB.value = a;
        wipe.radius.value = 0; wiping = false;
    };

    const build = ({ floor = 2048, shadow = 2048, density = .82 } = {}) => {
        buildLight(shadow); buildSky(); buildSea(); buildCity(); buildFloor(floor); buildLines(); buildHoops(); buildRoof(); buildCrowd(density);
    };

    const aim = new T.Vector3();
    const update = (dt, t) => {
        if (wiping) {
            wipe.radius.value += dt * (5 + wipe.radius.value * 1.9);
            if (wipe.radius.value > 19.5) finishWipe();
        }
        const k = 1 - Math.exp(-dt * 2.6);
        COLOR_KEYS.forEach(key => now[key].lerp(aimColor.set(goal[key]), k));
        NUMBER_KEYS.forEach(key => now[key] += (goal[key] - now[key]) * k);
        now.dir.lerp(aim.set(...goal.dir), k);
        applyTime();
        seaUniforms.t.value = t;
        updateHoop(hoops.far, dt); updateHoop(hoops.near, dt);
        updateCrowd(dt, t);
    };
    const aimColor = new T.Color();

    return {
        scene, build, update, setOpponent, hoops, exposure: 1,
        cheer(fan, amount = 1) { crowd.fan = fan; crowd.hype = Math.max(crowd.hype, amount); }
    };
})();
