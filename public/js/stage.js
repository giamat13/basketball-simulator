/* הבמה: רינדור, מצלמה, שני השחקנים, הכדור והסימונים על הרצפה. מציגה את מה שמנוע המשחק מחשב. */

const Stage = (() => {
    const T = THREE, { hoopZ, ballR } = COURT;
    const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
    const ease = k => k * k * (3 - 2 * k), damp = (rate, dt) => 1 - Math.exp(-rate * dt);

    let renderer, camera, home, away, ball, trail, confetti, calm = false;
    let mode = 'lobby', match = null, time = 0, modeTime = 0, winner = null, spots = [];
    const rings = {}, shadows = [];
    const view = { pos: V(0, 2.2, 8.4), goal: V(0, 2.2, 8.4), look: V(0, 1.45, 0), gaze: V(0, 1.45, 0), fov: 34, shake: 0, over: 0, side: 1, dx: 0, dy: 0 };
    const room = { x: 0, y: 0, width: 0, height: 0 };
    const pointer = { x: 0, y: 0 };

    /* ---------- כדור ---------- */
    const makeBall = () => {
        const w = 512, h = 256, canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
        const c = canvas.getContext('2d'), image = c.createImageData(w, h), d = image.data;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const a = i / w * Math.PI * 2, b = j / h * Math.PI, x = Math.cos(a) * Math.sin(b), y = Math.cos(b), z = Math.sin(a) * Math.sin(b);
            const seam = Math.min(Math.abs(y), Math.abs(x), Math.abs(Math.abs(x) - .7) * 1.35);
            const k = clamp((seam - .02) / .012, 0, 1), dot = (Math.sin(i * 1.55) * Math.sin(j * 1.55) > .35 ? -9 : 4), o = (j * w + i) * 4;
            d[o] = mix(38, 247 + dot, k); d[o + 1] = mix(20, 103 + dot, k); d[o + 2] = mix(22, 24 + dot * .6, k); d[o + 3] = 255;
        }
        c.putImageData(image, 0, 0);
        const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
        const mesh = new T.Mesh(new T.SphereGeometry(ballR, 32, 20), new T.MeshStandardMaterial({ map, roughness: .68 }));
        mesh.castShadow = true;
        Object.assign(mesh.userData, { from: V(), grab: 1, owner: null, spin: V(0, 11, 0), live: V() });
        return mesh;
    };

    /* ---------- סימונים על הרצפה ---------- */
    const makeRing = (inner, outer, trim = 0) => {
        const material = new T.ShaderMaterial({
            transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
            uniforms: { fill: { value: 1 }, color: { value: new T.Color('#fff') }, back: { value: new T.Color('#101A45') }, alpha: { value: 1 }, edge: { value: new T.Vector2(inner / outer, 1) }, trim: { value: trim } },
            vertexShader: 'varying vec2 p; void main() { p = position.xy / ' + outer.toFixed(3) + '; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
            fragmentShader: `
                varying vec2 p; uniform float fill, alpha, trim; uniform vec3 color, back; uniform vec2 edge;
                void main() {
                    float r = length(p), w = fwidth(r) * 1.2;
                    float band = smoothstep(edge.x - w, edge.x + w, r) * (1. - smoothstep(edge.y - w, edge.y, r));
                    float a = abs(atan(p.x, p.y)) / 3.14159265;
                    float on = 1. - smoothstep(fill - .008, fill + .008, a);
                    vec3 paint = mix(color, vec3(1.), trim * smoothstep(edge.y - (edge.y - edge.x) * .42 - w, edge.y - (edge.y - edge.x) * .42, r));
                    gl_FragColor = vec4(mix(back, paint, on), band * alpha * mix(.5, 1., on));
                    #include <colorspace_fragment>
                }`
        });
        const mesh = new T.Mesh(new T.PlaneGeometry(outer * 2, outer * 2), material);
        mesh.rotation.x = -Math.PI / 2; mesh.position.y = .02; mesh.renderOrder = 3;
        World.scene.add(mesh);
        return mesh;
    };
    const makeShadow = size => {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
        const c = canvas.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(8,10,40,.62)'); g.addColorStop(.55, 'rgba(8,10,40,.3)'); g.addColorStop(1, 'rgba(8,10,40,0)');
        c.fillStyle = g; c.fillRect(0, 0, 64, 64);
        const mesh = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
        mesh.rotation.x = -Math.PI / 2; mesh.position.y = .015; mesh.renderOrder = 2;
        World.scene.add(mesh); shadows.push(mesh);
        return mesh;
    };

    /* ---------- שובל של זריקה ---------- */
    const makeTrail = () => {
        const N = 26, geometry = new T.BufferGeometry(), position = new Float32Array(N * 6), fade = new Float32Array(N * 2), index = [];
        for (let i = 0; i < N - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        for (let i = 0; i < N; i++) fade[i * 2] = fade[i * 2 + 1] = i / (N - 1);
        geometry.setAttribute('position', new T.BufferAttribute(position, 3)); geometry.setAttribute('fade', new T.BufferAttribute(fade, 1)); geometry.setIndex(index);
        const material = new T.ShaderMaterial({
            transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { color: { value: new T.Color('#fff') }, alpha: { value: 0 } },
            vertexShader: 'attribute float fade; varying float f; void main() { f = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
            fragmentShader: 'varying float f; uniform vec3 color; uniform float alpha; void main() { gl_FragColor = vec4(color, f * f * alpha); \n#include <colorspace_fragment>\n }'
        });
        const mesh = new T.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = 4;
        World.scene.add(mesh);
        const points = Array.from({ length: N }, () => V()), side = V(), dir = V();
        return {
            on: false,
            start(p, color) { points.forEach(q => q.copy(p)); material.uniforms.color.value.set(color); material.uniforms.alpha.value = .85; this.on = true; },
            update(p, dt) {
                const { alpha } = material.uniforms;
                if (!this.on) alpha.value = Math.max(0, alpha.value - dt * 2.2);
                mesh.visible = alpha.value > .01;
                if (!mesh.visible) return;
                points[0].distanceTo(p); points.push(points.shift().copy(p));
                points.forEach((q, i) => {
                    dir.subVectors(points[Math.min(N - 1, i + 1)], points[Math.max(0, i - 1)]);
                    side.subVectors(camera.position, q).cross(dir).normalize().multiplyScalar(ballR * .82 * Math.sqrt(i / (N - 1)));
                    if (!Number.isFinite(side.x)) side.set(0, 0, 0);
                    q.clone().add(side).toArray(position, i * 6); q.clone().sub(side).toArray(position, i * 6 + 3);
                });
                geometry.attributes.position.needsUpdate = true;
            }
        };
    };

    const makeConfetti = () => {
        const N = 170, mesh = new T.InstancedMesh(new T.PlaneGeometry(.1, .16), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), N), O = new T.Object3D(), bits = [];
        mesh.frustumCulled = false; mesh.visible = false; World.scene.add(mesh);
        return {
            burst(colors, at) {
                mesh.position.set(at.x, 0, at.z);
                for (let i = 0; i < N; i++) {
                    bits[i] = { p: V((Math.random() - .5) * 7, 4 + Math.random() * 6, (Math.random() - .5) * 6), s: 1 + Math.random() * 1.2, a: Math.random() * 6, w: 2 + Math.random() * 6 };
                    mesh.setColorAt(i, new T.Color(colors[i % colors.length]));
                }
                mesh.instanceColor.needsUpdate = true; mesh.visible = true;
            },
            stop() { mesh.visible = false; },
            update(dt, t) {
                if (!mesh.visible) return;
                bits.forEach((b, i) => {
                    if (b.p.y > .03) { b.p.y -= b.s * dt; b.p.x += Math.sin(t * 2 + b.a) * dt * .5; b.a += dt * b.w; O.rotation.set(b.a, b.a * .7, 0); } else O.rotation.set(Math.PI / 2, 0, b.a);
                    if (b.p.y <= .03 && Math.random() < dt * .5) b.p.y = 7 + Math.random() * 2;
                    O.position.copy(b.p); O.updateMatrix(); mesh.setMatrixAt(i, O.matrix);
                });
                mesh.instanceMatrix.needsUpdate = true;
            }
        };
    };

    /* ---------- הקמה, גודל ואיכות ---------- */
    const quality = { ratio: 1, max: 2, slow: 0, frames: 0, sum: 0 };
    const init = (canvas, { reduced = false } = {}) => {
        calm = reduced;
        const small = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
        renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
        renderer.toneMapping = T.NeutralToneMapping;
        quality.max = quality.ratio = Math.min(devicePixelRatio || 1, small ? 1.75 : 2);
        World.build(small ? { floor: 1024, shadow: 1024, density: .55 } : { floor: 2048, shadow: 2048, density: .82 });
        camera = new T.PerspectiveCamera(40, 1, .15, 3000);
        home = new Athlete(); away = new Athlete(); ball = makeBall();
        World.scene.add(home.root, away.root, ball);
        rings.home = makeRing(.5, .62); rings.away = makeRing(.48, .62, 1);
        shadows.home = makeShadow(1.25); shadows.away = makeShadow(1.25); shadows.ball = makeShadow(.62);
        trail = makeTrail(); confetti = makeConfetti();
        resize(); addEventListener('resize', () => { resize(); frame(0, false); });
    };
    const resize = () => {
        renderer.setPixelRatio(quality.ratio);
        renderer.setSize(innerWidth, innerHeight, false);
        camera.aspect = innerWidth / innerHeight;
    };
    /* מוריד רזולוציה במכשיר שלא עומד בקצב, במקום להיתקע */
    const watch = dt => {
        if (dt > .25 || document.hidden) return;
        quality.sum += dt; quality.frames++;
        if (quality.frames < 50) return;
        const average = quality.sum / quality.frames; quality.sum = quality.frames = 0;
        quality.slow = average > 1 / 42 ? quality.slow + 1 : 0;
        if (quality.slow >= 2 && quality.ratio > .7) { quality.ratio = Math.max(.7, quality.ratio * .8); quality.slow = 0; resize(); }
    };

    /* ---------- מצבים ---------- */
    const dressAway = country => away.dress(country, country.difficulty);
    const dressHome = level => home.dress(HOME, level);
    /* החלפת יריב בלובי: מתכווץ, מחליף מדים וקופץ חזרה */
    const swap = country => { if (calm) dressAway(country); else { popping.t = 0; popping.next = country; } };
    const popping = { t: 9, next: null };
    const pop = dt => {
        popping.t += dt;
        const t = popping.t, k = t < .12 ? 1 - t / .12 : t < .6 ? 1 + Math.sin(Math.min(1, (t - .12) / .48) * Math.PI * 1.5) * Math.exp(-(t - .12) * 6) * .5 - Math.exp(-(t - .12) * 22) : 1;
        if (t >= .12 && popping.next) { dressAway(popping.next); popping.next = null; }
        away.root.scale.setScalar(Math.max(.001, k));
    };

    const lobby = () => {
        mode = 'lobby'; modeTime = 0; match = null; winner = null; confetti.stop(); trail.on = false;
        home.play('spin', .3); away.play('crossed', .3);
        ball.userData.grab = 1;
    };
    const start = m => { match = m; mode = 'match'; modeTime = 0; home.play('move', .25); away.play('move', .25); home.poseId = m.home.poseId; away.poseId = m.away.poseId; ball.userData.owner = m.ball.owner; ball.userData.grab = 1; trail.on = false; confetti.stop(); };
    const finish = side => {
        mode = 'result'; modeTime = 0; winner = side; trail.on = false;
        home.play(side === 'home' ? 'cheer' : side ? 'sad' : 'move', .01); away.play(side === 'away' ? 'cheer' : side ? 'sad' : 'move', .01);
        /* חותכים לאותה תמונה תמיד, לא משנה איפה על המגרש זה נגמר: המנצח במרכז, המפסיד צעד מאחור */
        spots = side ? [[side === 'home' ? home : away, 0, 2, 0], [side === 'home' ? away : home, -1.35, .8, .25]] : [[home, .66, 2, -.2], [away, -.66, 2, .2]];
        ball.position.set(-.72, ballR, 2.5); ball.userData.spin.set(0, 0, 0); view.cut = true;
        if (side === 'home' && !calm) confetti.burst(['#FFFFFF', '#0B3BC2', '#FF6A13', '#8FB6FF'], { x: 0, z: 2 });
    };

    /* ---------- פריים ---------- */
    const here = V(), aimPos = V(), aimLook = V(), axis = V(), spinQ = new T.Quaternion();
    const place = (o, a) => ({ x: mix(o.x0 ?? o.x, o.x, a), z: mix(o.z0 ?? o.z, o.z, a) });

    const syncMatch = dt => {
        const m = match, a = clamp(m.alpha, 0, 1), data = ball.userData;
        for (const [athlete, p] of [[home, m.home], [away, m.away]]) {
            if (athlete.poseId !== p.poseId) { athlete.poseId = p.poseId; athlete.play(p.pose, p.pose === 'move' ? .18 : p.pose === 'release' ? .07 : p.pose === 'dunk' ? .1 : .13); }
            athlete.hasBall = m.ball.owner === p; athlete.guard = p.guard; athlete.power = p.power;
            const at = place(p, a);
            athlete.update(dt, { x: at.x, z: at.z, vx: p.vx, vz: p.vz, heading: p.heading });
        }
        const owner = m.ball.owner;
        if (owner !== data.owner) { data.owner = owner; data.from.copy(ball.position); data.grab = 0; data.fresh = true; }
        data.grab = Math.min(1, data.grab + dt / .17);
        if (owner) {
            (owner === m.home ? home : away).ballPosition(here);
            ball.position.lerpVectors(data.from, here, ease(data.grab));
            data.spin.set(owner.vz * 2.2, 0, -owner.vx * 2.2);
            trail.on = false;
        } else {
            const b = m.ball;
            here.set(mix(b.x0 ?? b.x, b.x, a), mix(b.y0 ?? b.y, b.y, a), mix(b.z0 ?? b.z, b.z, a));
            /* הפער בין היד לנקודת השחרור נסגר בהדרגה, כדי שהכדור לא ידלג */
            if (data.fresh) data.from.sub(here);
            ball.position.copy(here).addScaledVector(data.from, 1 - ease(data.grab));
            if (b.shot && !b.shot.touched) data.spin.set(-b.vz, 0, b.vx).multiplyScalar(2.1);
            else data.spin.lerp(axis.set(b.vz / ballR, 0, -b.vx / ballR), damp(b.y < .3 ? 14 : 1.5, dt));
            if (trail.on && b.shot && b.shot.touched) trail.on = false;
        }
        data.fresh = false;
    };

    const markers = dt => {
        const live = mode === 'match', m = match;
        rings.home.visible = rings.away.visible = live;
        for (const [athlete, shadow] of [[home, shadows.home], [away, shadows.away]]) {
            const up = athlete.pose.jump;
            shadow.position.x = athlete.root.position.x; shadow.position.z = athlete.root.position.z;
            shadow.scale.setScalar(1 + up * .35); shadow.material.opacity = 1 / (1 + up * 1.6);
        }
        const h = Math.max(0, ball.position.y - ballR);
        shadows.ball.position.x = ball.position.x; shadows.ball.position.z = ball.position.z;
        shadows.ball.scale.setScalar(1 + h * .16); shadows.ball.material.opacity = 1 / (1 + h * .32);
        shadows.ball.visible = mode !== 'lobby';
        if (!live) return;
        const { fill, color, alpha } = rings.home.material.uniforms, p = m.home;
        rings.home.position.x = home.root.position.x; rings.home.position.z = home.root.position.z;
        fill.value += (p.stamina / m.maxStamina - fill.value) * damp(12, dt);
        color.value.set(p.tired ? '#FF3B30' : '#FFFFFF');
        alpha.value = p.tired ? .65 + Math.sin(time * 12) * .3 : .95;
        const u = rings.away.material.uniforms, can = m.canSteal;
        rings.away.position.x = away.root.position.x; rings.away.position.z = away.root.position.z;
        u.color.value.set(can ? '#FF6A13' : m.country.main); u.alpha.value = can ? 1 : .85;
        const size = can && !calm ? 1.12 + Math.sin(time * 14) * .1 : can ? 1.15 : 1;
        rings.away.scale.setScalar(mix(rings.away.scale.x, size, damp(16, dt)));
    };

    const tall = () => innerWidth <= innerHeight;
    /* במסך צר מרחיבים את הזווית האנכית, כדי שלא ייחתך רוחב המגרש */
    const lens = (wide, min) => clamp(T.MathUtils.radToDeg(2 * Math.atan(Math.tan(T.MathUtils.degToRad(wide) / 2) / camera.aspect)), min, 74);
    /* הזווית שבה תיבה במטרים ממלאת את השטח שהממשק השאיר פנוי */
    const fill = (wide, high) => {
        const scale = Math.min((room.width || innerWidth) / wide, (room.height || innerHeight) / high);
        return clamp(T.MathUtils.radToDeg(2 * Math.atan(innerHeight / (2 * aimPos.distanceTo(aimLook) * scale))), 14, 78);
    };

    const cameraFor = dt => {
        let follow = 4.5, fov, dx = 0, dy = 0;
        if (mode !== 'match' && room.width) { dx = innerWidth / 2 - room.x - room.width / 2; dy = innerHeight / 2 - room.y - room.height / 2; }
        if (mode === 'lobby') {
            const drift = calm ? 0 : 1;
            aimPos.set(pointer.x * .55 * drift + Math.sin(time * .25) * .12 * drift, 1.75 - pointer.y * .16 * drift, 8.4);
            aimLook.set(0, 1.16, .5); fov = fill(3.1, 2.62); follow = 3;
        } else if (mode === 'match') {
            const m = match, me = home.root.position, foe = away.root.position, b = ball.position;
            /* בהגנה המצלמה נסוגה כדי שגם היריב והסל שלנו יישארו בתמונה */
            const threat = m.ball.owner === m.away || (!m.ball.owner && m.ball.shot && m.ball.shot.by === 'away');
            const back = Math.min(Math.max(me.z, threat ? foe.z - .4 : -99, threat ? Math.min(b.z, hoopZ) : -99), hoopZ + .9);
            const tight = m.home.charge ? 1 : 0;
            /* יריב שעומד בין המצלמה לשחקן: עולים ומציצים מעליו */
            const behind = clamp((foe.z - me.z) / 1.2, 0, 1) * clamp((5.5 - foe.z + me.z) / 2, 0, 1) * clamp(1.6 - Math.abs(foe.x - me.x) * .7, 0, 1) * (threat ? .35 : 1);
            view.over += (behind - view.over) * damp(5, dt);
            if (Math.abs(me.x - foe.x) > .35) view.side = Math.sign(me.x - foe.x);
            aimPos.set(me.x * .74 + view.side * view.over * .9, 4.6 - tight * .3 + view.over * 1.5, back + 7.7 - tight * .7 - view.over * .4);
            aimLook.set(me.x * .5 + (threat ? (foe.x - me.x) * .2 : 0), 1.75, back - 5.2);
            fov = lens(72 - tight * 5, 44); if (tall()) dy = innerHeight * .05;
        } else {
            const a = Math.sin(modeTime * .3) * .3 * (calm ? 0 : 1);
            aimPos.set(Math.sin(a) * 4.8, 1.75, 2 + Math.cos(a) * 4.8); aimLook.set(0, 1.2, 2); fov = fill(winner ? 1.9 : 2.7, 2.75);
        }
        const jump = view.cut ? 1 : 0; view.cut = false;
        /* שני שלבי ריכוך: כך גם ההתחלה של כל תנועה רכה, ולא רק הסוף */
        const k = jump || damp(follow * 2, dt), l = jump || damp(follow * 2.3, dt);
        view.goal.lerp(aimPos, k); view.pos.lerp(view.goal, k); view.gaze.lerp(aimLook, l); view.look.lerp(view.gaze, l); view.fov += (fov - view.fov) * (jump || damp(4, dt));
        view.dx += (dx - view.dx) * (jump || damp(5, dt)); view.dy += (dy - view.dy) * (jump || damp(5, dt));
        view.shake = Math.max(0, view.shake - dt * 2.6);
        const s = calm ? 0 : view.shake * view.shake * .14;
        camera.position.copy(view.pos).add(here.set(Math.sin(time * 61) * s, Math.sin(time * 73 + 1) * s, 0));
        if (view.intro > 0) {
            /* פתיחה: ירידה מהאוויר אל הגב של השחקן */
            view.intro = Math.max(0, view.intro - dt / 2.3);
            const q = ease(view.intro);
            camera.position.x = mix(camera.position.x, 9, q); camera.position.y = mix(camera.position.y, 13, q); camera.position.z = mix(camera.position.z, -2, Math.pow(q, 1.4));
            here.copy(view.look).lerp(axis.set(0, 1, 0), q); camera.lookAt(here);
        } else camera.lookAt(view.look);
        camera.fov = view.fov;
        camera.setViewOffset(innerWidth, innerHeight, view.dx, view.dy, innerWidth, innerHeight);
        camera.updateProjectionMatrix();

        /* העמוד הקרוב נעלם כשהוא עומד בין המצלמה למגרש */
        const near = World.hoops.near, block = camera.position.z > 13 ? clamp(Math.abs(camera.position.x) / 3.4, .1, 1) : 1;
        near.pole.material.opacity += (block - near.pole.material.opacity) * damp(8, dt); near.pad.material.opacity = near.pole.material.opacity;
        /* גם הלוח הקרוב, כשהמצלמה נסוגה דרכו להגנה */
        const far = clamp((camera.position.z - hoopZ - 1.5) / 4, 0, 1);
        near.frame.opacity = far; near.board.material.opacity = far * .3;
        near.pole.castShadow = near.pad.castShadow = near.pole.material.opacity > .5;
    };

    const frame = (dt, running = true, draw = true, real = dt) => {
        watch(real);
        dt = Math.min(dt, .1); const step = running ? dt : 0;
        time += step; modeTime += step;
        pop(step);
        if (mode === 'lobby') {
            const side = tall() ? .86 : .95;
            home.update(step, { x: side, z: .5, heading: -.32 }); away.update(step, { x: -side, z: .5, heading: .32 });
            home.ballPosition(ball.position); ball.userData.spin.set(0, 11, 0);
        } else if (mode === 'match') { if (running) syncMatch(step); }
        else for (const [a, x, z, heading] of spots) {
            a.hasBall = false; a.guard = 0; a.update(step, { x, z, heading });
            if (a.state === 'cheer' && a.time > 2.2) a.time -= Math.PI / 6.4 * 4;
        }
        const w = ball.userData.spin, turn = w.length();
        if (turn > .01 && step) ball.quaternion.premultiply(spinQ.setFromAxisAngle(axis.copy(w).divideScalar(turn), turn * step));
        trail.update(ball.position, step); confetti.update(step, time);
        markers(step); World.update(step, time); cameraFor(step);
        renderer.toneMappingExposure = World.exposure;
        if (draw) renderer.render(World.scene, camera);
    };

    /* מיקום על המסך, בפיקסלים. משמש את מד הכוח */
    const project = (point, out) => { here.copy(point).project(camera); out.x = (here.x + 1) / 2 * innerWidth; out.y = (1 - here.y) / 2 * innerHeight; return out; };
    const chest = V();

    return {
        init, frame, lobby, start, finish, dressHome, dressAway, swap, pointer,
        intro() { view.intro = calm ? 0 : 1; view.cut = true; },
        cut() { view.cut = true; },
        room(rect) { room.x = rect.x; room.y = rect.y; room.width = rect.width; room.height = rect.height; },
        get introducing() { return view.intro > .02; },
        shake(amount) { view.shake = Math.max(view.shake, amount); },
        trail(color) { trail.start(ball.position, color); },
        meter(out) { const p = home.root.position; return project(chest.set(p.x, 1.25 + home.pose.jump, p.z), out); },
        scale() { const p = home.root.position, a = project(chest.set(p.x, 0, p.z), {}), b = project(chest.set(p.x, 2, p.z), {}); return a.y - b.y; },
        get info() { return renderer.info.render; }, get ratio() { return quality.ratio; }
    };
})();
