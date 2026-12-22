// AeroGuard Procedural Textures & 10-Level Unique 3D Obstacles
window.AeroObstacles = (function () {
    let obstacles = [];
    const textureCache = {};

    function getBuildingTexture(variant) {
        const key = 'bldg_' + variant;
        if (textureCache[key]) return textureCache[key];
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        if (variant === 'neon') {
            ctx.fillStyle = '#0d0b26';
            ctx.fillRect(0, 0, 128, 256);
            for (let y = 8; y < 248; y += 16) {
                for (let x = 8; x < 120; x += 18) {
                    const r = Math.random();
                    if (r > 0.3) {
                        ctx.fillStyle = r > 0.72 ? '#f472b6' : r > 0.5 ? '#22d3ee' : '#a78bfa';
                        ctx.fillRect(x, y, 10, 8);
                    }
                }
            }
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 4;
            ctx.strokeRect(2, 2, 124, 252);
        } else {
            ctx.fillStyle = '#2a4d78';
            ctx.fillRect(0, 0, 128, 256);
            for (let y = 8; y < 248; y += 18) {
                for (let x = 8; x < 120; x += 20) {
                    ctx.fillStyle = Math.random() > 0.28 ? '#bae6fd' : '#1e3a5f';
                    ctx.fillRect(x, y, 12, 10);
                }
            }
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.fillRect(0, 0, 22, 256);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        textureCache[key] = tex;
        return tex;
    }

    function getRockTexture(baseHex, stripeHex) {
        const key = 'rock_' + baseHex;
        if (textureCache[key]) return textureCache[key];
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, 128, 128);
        for (let y = 0; y < 128; y += 8) {
            ctx.fillStyle = stripeHex;
            ctx.globalAlpha = 0.15 + Math.random() * 0.25;
            ctx.fillRect(0, y, 128, 3 + Math.random() * 5);
        }
        ctx.globalAlpha = 1;
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        textureCache[key] = tex;
        return tex;
    }

    function addBoxCollider(list, cx, cy, cz, hw, hh, hd) {
        list.push({ cx, cy, cz, hw, hh, hd });
    }

    function buildSkyscraper(zPos, isNeon) {
        const g = new THREE.Group();
        const x = (Math.random() - 0.5) * 14.5;
        const w = 2.4 + Math.random() * 1.5;
        const h = 10 + Math.random() * 6.5;
        const d = 2.4 + Math.random() * 1.4;
        const tex = getBuildingTexture(isNeon ? 'neon' : 'day');

        const mat = new THREE.MeshStandardMaterial({
            map: tex,
            metalness: isNeon ? 0.55 : 0.45,
            roughness: isNeon ? 0.3 : 0.32,
            emissive: isNeon ? 0x3b0764 : 0x0c2d4d,
            emissiveIntensity: isNeon ? 0.55 : 0.15,
        });
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        body.castShadow = true;
        body.receiveShadow = true;
        g.add(body);

        // Glowing top crown
        const capCol = isNeon ? (Math.random() > 0.5 ? 0xec4899 : 0x22d3ee) : 0x38bdf8;
        const crown = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.2, 0.32, d + 0.2),
            new THREE.MeshBasicMaterial({ color: capCol })
        );
        crown.position.y = h / 2 + 0.16;
        g.add(crown);

        // Spire antenna
        const spire = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.14, 2.2, 8),
            new THREE.MeshBasicMaterial({ color: capCol })
        );
        spire.position.y = h / 2 + 1.25;
        g.add(spire);

        const baseY = -6.5 + (Math.random() * 3.8);
        g.position.set(x, baseY, zPos);

        const cols = [];
        addBoxCollider(cols, 0, 0, 0, w * 0.46, h * 0.48, d * 0.46);
        return { mesh: g, cols, kind: isNeon ? 'neonTower' : 'skyscraper', moveX: 0, moveY: 0, spin: 0 };
    }

    function buildDrone(zPos, isNeon) {
        const g = new THREE.Group();
        const y = -1.8 + Math.random() * 5.2;
        const x = (Math.random() - 0.5) * 8;
        const col = isNeon ? 0xec4899 : 0xff5a36;

        const hull = new THREE.Mesh(
            new THREE.OctahedronGeometry(1.15, 0),
            new THREE.MeshStandardMaterial({
                color: 0x1e293b,
                metalness: 0.75,
                roughness: 0.25,
            })
        );
        hull.scale.set(1.25, 0.65, 1.0);
        g.add(hull);

        const eye = new THREE.Mesh(
            new THREE.SphereGeometry(0.38, 12, 10),
            new THREE.MeshBasicMaterial({ color: col })
        );
        eye.position.set(0, 0, 0.92);
        g.add(eye);

        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(1.45, 0.1, 8, 22),
            new THREE.MeshBasicMaterial({ color: isNeon ? 0x22d3ee : 0xfbbf24 })
        );
        ring.rotation.x = Math.PI / 2;
        g.add(ring);

        g.position.set(x, y, zPos);
        const cols = [];
        addBoxCollider(cols, 0, 0, 0, 1.35, 0.75, 1.0);
        return {
            mesh: g,
            cols,
            kind: 'drone',
            moveAmpX: 4.5 + Math.random() * 2.5,
            moveFreq: 1.4 + Math.random() * 0.9,
            baseX: x,
            baseY: y,
            phase: Math.random() * 6.28,
            spinRing: ring,
        };
    }

    function buildBridgeOrGate(zPos, colorHex, pillarHex) {
        const g = new THREE.Group();
        const beamY = -2.2 + Math.random() * 5.2;
        const mat = new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 0.88,
        });
        const beam = new THREE.Mesh(new THREE.BoxGeometry(19, 0.95, 0.85), mat);
        beam.position.y = beamY;
        g.add(beam);

        const pillarMat = new THREE.MeshStandardMaterial({
            color: pillarHex,
            metalness: 0.6,
            roughness: 0.35,
        });
        [-10.2, 10.2].forEach((px) => {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 14, 1.5), pillarMat);
            pillar.position.set(px, 0, 0);
            g.add(pillar);
        });

        g.position.set(0, 0, zPos);
        const cols = [];
        addBoxCollider(cols, 0, beamY, 0, 9.2, 0.52, 0.55);
        return {
            mesh: g,
            cols,
            kind: 'gate',
            moveAmpY: Math.random() > 0.5 ? 1.8 : 0,
            moveFreq: 1.1,
            baseY: 0,
            phase: Math.random() * 6,
            beamMesh: beam,
            beamBaseY: beamY,
        };
    }

    function buildFloatingIsland(zPos) {
        const g = new THREE.Group();
        const x = (Math.random() - 0.5) * 14.0;
        const y = -2.5 + Math.random() * 4.8;
        const radius = 2.2 + Math.random() * 0.9;

        const rockTex = getRockTexture('#7a5b3e', '#4f3a25');
        const bottom = new THREE.Mesh(
            new THREE.ConeGeometry(radius, 3.8, 7),
            new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.9 })
        );
        bottom.rotation.x = Math.PI;
        bottom.position.y = -1.9;
        g.add(bottom);

        const top = new THREE.Mesh(
            new THREE.CylinderGeometry(radius * 1.04, radius, 0.65, 8),
            new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.8 })
        );
        top.position.y = 0.2;
        g.add(top);

        // Mini tree on top
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.3, 1.6, 6),
            new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
        );
        trunk.position.y = 1.2;
        g.add(trunk);

        const foliage = new THREE.Mesh(
            new THREE.DodecahedronGeometry(1.35, 0),
            new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 })
        );
        foliage.position.y = 2.3;
        g.add(foliage);

        // Cascading waterfall ribbon
        if (Math.random() > 0.35) {
            const wf = new THREE.Mesh(
                new THREE.PlaneGeometry(0.75, 8.5),
                new THREE.MeshBasicMaterial({
                    color: 0x7dd3fc,
                    transparent: true,
                    opacity: 0.68,
                    side: THREE.DoubleSide,
                })
            );
            wf.position.set(radius * 0.65, -4.0, 0.4);
            g.add(wf);
        }

        g.position.set(x, y, zPos);
        const cols = [];
        addBoxCollider(cols, 0, -0.4, 0, radius * 0.78, 1.9, radius * 0.7);
        return { mesh: g, cols, kind: 'floatingIsland', baseY: y, phase: Math.random() * 6, bobAmp: 0.55 };
    }

    function buildWildBird(zPos, colorHex) {
        const g = new THREE.Group();
        const x = (Math.random() - 0.5) * 10;
        const y = -1.8 + Math.random() * 5.2;

        const mat = new THREE.MeshStandardMaterial({ color: colorHex || 0x334155, roughness: 0.5 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), mat);
        body.scale.set(0.85, 0.68, 1.8);
        g.add(body);

        const lPivot = new THREE.Group();
        const lWing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.72), mat);
        lWing.position.set(-1.05, 0, 0);
        lPivot.add(lWing);
        g.add(lPivot);

        const rPivot = new THREE.Group();
        const rWing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.72), mat);
        rWing.position.set(1.05, 0, 0);
        rPivot.add(rWing);
        g.add(rPivot);

        g.position.set(x, y, zPos);
        const cols = [];
        addBoxCollider(cols, 0, 0, 0, 1.7, 0.55, 0.7);
        return {
            mesh: g,
            cols,
            kind: 'bird',
            lPivot,
            rPivot,
            baseX: x,
            baseY: y,
            moveAmpX: 3.6,
            moveFreq: 1.8,
            phase: Math.random() * 6,
        };
    }

    function buildRock(zPos, colorHex, stripeHex, isLava, isIce, falling) {
        const g = new THREE.Group();
        const x = (Math.random() - 0.5) * 14.5;
        const y = falling ? 6.5 : -2.6 + Math.random() * 5.8;
        const radius = 1.45 + Math.random() * 1.15;

        let mat;
        if (isIce) {
            mat = new THREE.MeshStandardMaterial({
                color: 0xe0f2fe,
                emissive: 0x38bdf8,
                emissiveIntensity: 0.25,
                metalness: 0.3,
                roughness: 0.12,
                transparent: true,
                opacity: 0.9,
            });
        } else if (isLava) {
            mat = new THREE.MeshStandardMaterial({
                color: 0x2b110f,
                emissive: 0xea580c,
                emissiveIntensity: 0.55,
                roughness: 0.85,
            });
        } else {
            mat = new THREE.MeshStandardMaterial({
                map: getRockTexture(colorHex, stripeHex),
                roughness: 0.88,
            });
        }

        const geom = isIce
            ? new THREE.ConeGeometry(radius * 0.72, radius * 3.1, 6)
            : new THREE.DodecahedronGeometry(radius, 0);
        const rock = new THREE.Mesh(geom, mat);
        rock.castShadow = true;
        g.add(rock);

        g.position.set(x, y, zPos);
        const cols = [];
        addBoxCollider(cols, 0, 0, 0, radius * 0.72, isIce ? radius * 1.25 : radius * 0.72, radius * 0.72);
        return {
            mesh: g,
            cols,
            kind: 'rock',
            spinX: isIce ? 0 : (Math.random() - 0.5) * 1.8,
            spinY: (Math.random() - 0.5) * 1.8,
            fallSpeed: falling ? 2.4 + Math.random() * 2.2 : 0,
        };
    }

    function buildLighthouse(zPos) {
        const g = new THREE.Group();
        const x = (Math.random() - 0.5) * 14.5;
        // Island base
        const base = new THREE.Mesh(
            new THREE.CylinderGeometry(2.6, 3.4, 2.2, 10),
            new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 })
        );
        base.position.y = -6.2;
        g.add(base);

        // Striped tower
        for (let i = 0; i < 4; i++) {
            const band = new THREE.Mesh(
                new THREE.CylinderGeometry(1.18 - i * 0.12, 1.3 - i * 0.12, 2.3, 12),
                new THREE.MeshStandardMaterial({
                    color: i % 2 === 0 ? 0xf8fafc : 0xef4444,
                    roughness: 0.45,
                })
            );
            band.position.y = -4.2 + i * 2.25;
            g.add(band);
        }

        const lantern = new THREE.Mesh(
            new THREE.CylinderGeometry(0.9, 0.9, 1.1, 10),
            new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        lantern.position.y = 4.2;
        g.add(lantern);

        const roof = new THREE.Mesh(
            new THREE.ConeGeometry(1.25, 1.5, 10),
            new THREE.MeshStandardMaterial({ color: 0xdc2626 })
        );
        roof.position.y = 5.45;
        g.add(roof);

        g.position.set(x, 0, zPos);
        const cols = [];
        addBoxCollider(cols, 0, -0.5, 0, 1.15, 5.2, 1.15);
        return { mesh: g, cols, kind: 'lighthouse' };
    }

    function buildSailboat(zPos) {
        const g = new THREE.Group();
        const x = (Math.random() - 0.5) * 14;
        const hull = new THREE.Mesh(
            new THREE.BoxGeometry(2.2, 1.1, 4.4),
            new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 })
        );
        hull.position.y = -4.8;
        g.add(hull);

        const mast = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.15, 6.2, 8),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc })
        );
        mast.position.y = -1.3;
        g.add(mast);

        const sail = new THREE.Mesh(
            new THREE.ConeGeometry(2.2, 4.8, 3),
            new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 0.2 })
        );
        sail.scale.set(0.25, 1, 1.0);
        sail.position.set(0.2, -1.0, 0.4);
        g.add(sail);

        g.position.set(x, 0, zPos);
        const cols = [];
        addBoxCollider(cols, 0, -1.8, 0, 1.1, 3.2, 1.6);
        return { mesh: g, cols, kind: 'sailboat', baseX: x, moveAmpX: 2.2, moveFreq: 0.9, phase: Math.random() * 6 };
    }

    function buildBalloon(zPos) {
        const g = new THREE.Group();
        const x = (Math.random() - 0.5) * 13.5;
        const y = 0.2 + Math.random() * 3.8;
        const colors = [0xf97316, 0xef4444, 0xfbbf24, 0xec4899];
        const col = colors[Math.floor(Math.random() * colors.length)];

        const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(1.75, 14, 12),
            new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 })
        );
        bulb.scale.set(1, 1.18, 1);
        g.add(bulb);

        const basket = new THREE.Mesh(
            new THREE.BoxGeometry(0.9, 0.85, 0.9),
            new THREE.MeshStandardMaterial({ color: 0x78350f })
        );
        basket.position.y = -2.85;
        g.add(basket);

        g.position.set(x, y, zPos);
        const cols = [];
        addBoxCollider(cols, 0, -0.35, 0, 1.45, 2.2, 1.45);
        return { mesh: g, cols, kind: 'balloon', baseY: y, phase: Math.random() * 6, bobAmp: 0.75 };
    }

    function buildSatellite(zPos) {
        const g = new THREE.Group();
        const x = (Math.random() - 0.5) * 13.5;
        const y = -1.6 + Math.random() * 5.0;

        const core = new THREE.Mesh(
            new THREE.CylinderGeometry(0.85, 0.85, 2.1, 10),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
        );
        core.rotation.z = Math.PI / 2;
        g.add(core);

        const panelMat = new THREE.MeshStandardMaterial({
            color: 0x1d4ed8,
            emissive: 0x38bdf8,
            emissiveIntensity: 0.35,
            metalness: 0.7,
            roughness: 0.2,
        });
        [-2.4, 2.4].forEach((px) => {
            const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.14), panelMat);
            panel.position.x = px;
            g.add(panel);
        });

        const dish = new THREE.Mesh(
            new THREE.ConeGeometry(0.75, 0.5, 10),
            new THREE.MeshStandardMaterial({ color: 0xa78bfa, emissive: 0x7c3aed, emissiveIntensity: 0.4 })
        );
        dish.position.y = 1.1;
        g.add(dish);

        g.position.set(x, y, zPos);
        const cols = [];
        addBoxCollider(cols, 0, 0, 0, 3.2, 0.75, 0.85);
        return { mesh: g, cols, kind: 'satellite', spinX: 0.4, spinY: 0.8 };
    }

    function buildCastleTower(zPos) {
        const g = new THREE.Group();
        const x = (Math.random() - 0.5) * 14.0;
        const tower = new THREE.Mesh(
            new THREE.CylinderGeometry(1.5, 1.85, 11.5, 10),
            new THREE.MeshStandardMaterial({
                color: 0xfef9c3,
                roughness: 0.5,
                metalness: 0.15,
            })
        );
        tower.position.y = -2.2;
        g.add(tower);

        const roof = new THREE.Mesh(
            new THREE.ConeGeometry(2.05, 4.2, 10),
            new THREE.MeshStandardMaterial({
                color: 0x2563eb,
                emissive: 0x1d4ed8,
                emissiveIntensity: 0.2,
                roughness: 0.35,
            })
        );
        roof.position.y = 5.4;
        g.add(roof);

        const goldBand = new THREE.Mesh(
            new THREE.TorusGeometry(1.62, 0.18, 8, 18),
            new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 })
        );
        goldBand.rotation.x = Math.PI / 2;
        goldBand.position.y = 3.2;
        g.add(goldBand);

        g.position.set(x, -1.0, zPos);
        const cols = [];
        addBoxCollider(cols, 0, -0.4, 0, 1.45, 5.2, 1.45);
        return { mesh: g, cols, kind: 'castleTower' };
    }

    function buildPillar(zPos, colorHex, stripeHex, glowHex) {
        const g = new THREE.Group();
        const x = (Math.random() - 0.5) * 14.2;
        const r = 1.3 + Math.random() * 0.7;
        const h = 11 + Math.random() * 4.5;

        const mat = new THREE.MeshStandardMaterial({
            map: getRockTexture(colorHex, stripeHex),
            roughness: 0.85,
            emissive: glowHex || 0x000000,
            emissiveIntensity: glowHex ? 0.45 : 0,
        });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 1.15, h, 8), mat);
        mesh.position.y = -2.2 + (Math.random() * 2.8);
        g.add(mesh);

        g.position.set(x, 0, zPos);
        const cols = [];
        addBoxCollider(cols, 0, mesh.position.y, 0, r * 0.82, h * 0.46, r * 0.82);
        return { mesh: g, cols, kind: 'pillar' };
    }

    function spawn(scene, level, zPos) {
        const types = level.obstacleTypes;
        const choice = types[Math.floor(Math.random() * types.length)];
        let obj;

        switch (choice) {
            case 'skyscraper':
                obj = buildSkyscraper(zPos, false);
                break;
            case 'neonTower':
                obj = buildSkyscraper(zPos, true);
                break;
            case 'drone':
                obj = buildDrone(zPos, false);
                break;
            case 'neonDrone':
                obj = buildDrone(zPos, true);
                break;
            case 'skybridge':
                obj = buildBridgeOrGate(zPos, 0x38bdf8, 0x334155);
                break;
            case 'laserGate':
                obj = buildBridgeOrGate(zPos, 0xec4899, 0x1e1b4b);
                break;
            case 'lavaGate':
                obj = buildBridgeOrGate(zPos, 0xf97316, 0x2b110f);
                break;
            case 'seaArch':
                obj = buildBridgeOrGate(zPos, 0x06b6d4, 0x0f766e);
                break;
            case 'canyonArch':
                obj = buildBridgeOrGate(zPos, 0xc2410c, 0x9a3412);
                break;
            case 'goldenBridge':
                obj = buildBridgeOrGate(zPos, 0xfbbf24, 0xfef3c7);
                break;
            case 'movingPlatform':
                obj = buildBridgeOrGate(zPos, 0x60a5fa, 0x1e3a8a);
                obj.moveAmpY = 2.6;
                break;
            case 'spaceGate':
                obj = buildBridgeOrGate(zPos, 0xa855f7, 0x312e81);
                break;
            case 'floatingIsland':
                obj = buildFloatingIsland(zPos);
                break;
            case 'wildBird':
                obj = buildWildBird(zPos, level.theme === 'forest' ? 0x166534 : 0x334155);
                break;
            case 'rockPillar':
                obj = buildPillar(zPos, '#6d4c41', '#4e342e', 0);
                break;
            case 'canyonPillar':
                obj = buildPillar(zPos, '#c2410c', '#7c2d12', 0);
                break;
            case 'snowPeak':
                obj = buildPillar(zPos, '#cbd5e1', '#e2e8f0', 0);
                break;
            case 'volcanicSpire':
                obj = buildPillar(zPos, '#1f1211', '#7f1d1d', 0xdc2626);
                break;
            case 'stormPillar':
                obj = buildPillar(zPos, '#1e293b', '#38bdf8', 0x0ea5e9);
                break;
            case 'floatingRock':
                obj = buildRock(zPos, '#b45309', '#78350f', false, false, false);
                break;
            case 'asteroid':
                obj = buildRock(zPos, '#475569', '#1e293b', false, false, false);
                break;
            case 'iceSpike':
                obj = buildRock(zPos, '#e0f2fe', '#7dd3fc', false, true, false);
                break;
            case 'fallingIce':
                obj = buildRock(zPos, '#bae6fd', '#38bdf8', false, true, true);
                break;
            case 'fallingBoulder':
                obj = buildRock(zPos, '#2b110f', '#ea580c', true, false, true);
                break;
            case 'lighthouse':
                obj = buildLighthouse(zPos);
                break;
            case 'sailboat':
                obj = buildSailboat(zPos);
                break;
            case 'balloon':
                obj = buildBalloon(zPos);
                break;
            case 'satellite':
                obj = buildSatellite(zPos);
                break;
            case 'castleTower':
                obj = buildCastleTower(zPos);
                break;
            default:
                obj = buildRock(zPos, '#64748b', '#334155', false, false, false);
        }

        obj.closeCallAwarded = false;
        scene.add(obj.mesh);
        obstacles.push(obj);
    }

    function update(scene, dt, speed, aircraftPos, onHit, onCloseCall) {
        const t = performance.now() * 0.001;
        const planeHW = 1.05;
        const planeHH = 0.52;
        const planeHD = 1.25;

        for (let i = obstacles.length - 1; i >= 0; i--) {
            const o = obstacles[i];
            o.mesh.position.z += speed * dt;

            if (o.moveAmpX) {
                o.mesh.position.x = Math.max(
                    -8.5,
                    Math.min(8.5, o.baseX + Math.sin(t * o.moveFreq + o.phase) * o.moveAmpX)
                );
            }
            if (o.bobAmp) {
                o.mesh.position.y = o.baseY + Math.sin(t * 1.4 + o.phase) * o.bobAmp;
            }
            if (o.fallSpeed) {
                o.mesh.position.y -= o.fallSpeed * dt;
            }
            if (o.moveAmpY && o.beamMesh) {
                const offset = Math.sin(t * o.moveFreq + o.phase) * o.moveAmpY;
                const newY = Math.max(-3.0, Math.min(4.2, o.beamBaseY + offset));
                o.beamMesh.position.y = newY;
                o.cols[0].cy = newY;
            }
            if (o.spinX) o.mesh.rotation.x += o.spinX * dt;
            if (o.spinY) o.mesh.rotation.y += o.spinY * dt;
            if (o.spinRing) o.spinRing.rotation.z += dt * 5;
            if (o.lPivot && o.rPivot) {
                const flap = Math.sin(t * 8.5 + o.phase) * 0.55;
                o.lPivot.rotation.z = flap;
                o.rPivot.rotation.z = -flap;
            }

            // Collision & Close-Call checks
            const ox = o.mesh.position.x;
            const oy = o.mesh.position.y;
            const oz = o.mesh.position.z;

            if (Math.abs(oz - aircraftPos.z) < 4.5) {
                let hit = false;
                let near = false;
                for (let j = 0; j < o.cols.length; j++) {
                    const c = o.cols[j];
                    const dx = Math.abs(aircraftPos.x - (ox + c.cx));
                    const dy = Math.abs(aircraftPos.y - (oy + c.cy));
                    const dz = Math.abs(aircraftPos.z - (oz + c.cz));
                    if (dx < c.hw + planeHW && dy < c.hh + planeHH && dz < c.hd + planeHD) {
                        hit = true;
                        break;
                    }
                    if (
                        !o.closeCallAwarded &&
                        dx < c.hw + planeHW + 1.15 &&
                        dy < c.hh + planeHH + 0.9 &&
                        dz < c.hd + planeHD + 0.4
                    ) {
                        near = true;
                    }
                }
                if (hit) {
                    const destroyed = onHit(o, new THREE.Vector3(ox, oy, oz));
                    if (destroyed) {
                        scene.remove(o.mesh);
                        obstacles.splice(i, 1);
                        continue;
                    }
                } else if (near && !o.closeCallAwarded && oz > aircraftPos.z - 0.5) {
                    o.closeCallAwarded = true;
                    onCloseCall();
                }
            }

            if (o.mesh.position.z > 24) {
                scene.remove(o.mesh);
                obstacles.splice(i, 1);
            }
        }
    }

    function clear(scene) {
        obstacles.forEach((o) => scene.remove(o.mesh));
        obstacles = [];
    }

    return {
        spawn,
        update,
        clear,
        getRockTexture,
        getBuildingTexture,
    };
})();
