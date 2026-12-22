// AeroGuard Core 3D Engine (Three.js + 10 Unique Worlds + AI Adaptive Difficulty)
window.AeroEngine = (function () {
    let renderer = null;
    let scene = null;
    let camera = null;
    let aircraft = null;
    let skyMesh = null;
    let starPoints = null;
    let sunLight = null;
    let hemiLight = null;
    let accentLight = null;
    let envGroup = null;
    let scrollingProps = [];
    let animatedGround = null;
    let bursts = [];
    let rafId = null;

    let currentLevel = window.AERO_LEVELS[0];
    let mode = 'menu'; // menu | playing | paused | gameover | complete
    let lastTime = 0;

    // Gameplay state
    let stats = {
        score: 0,
        coins: 0,
        distance: 0,
        rescues: 0,
        rings: 0,
        closeCalls: 0,
    };
    let fuel = 100;
    let currentSpeed = 40;
    let aiDifficulty = 1.0; // 1.0 .. 1.65 adaptive
    let aiTier = 'CRUISE';
    let dodgeStreak = 0;
    let hitCooldown = 0;
    let shakeMag = 0;
    let endScreenShown = false;

    // Power-up timers
    let powerups = {
        shield: 0,
        magnet: 0,
        boost: 0,
        slow: 0,
        ghostShield: 0,
        invisibility: 0,
        ghostFreeze: 0,
    };
    let manualBoostActive = false;
    let activeAircraftMeta = null;
    let activeCharacterMeta = null;
    let ghostDangerState = { distance: 74, frozen: false, danger: false };

    // Spawners
    let obstacleTimer = 0.8;
    let coinTimer = 1.1;
    let ringTimer = 4.2;
    let fuelTimer = 6.0;
    let rescueTimer = 5.0;
    let powerupTimer = 9.5;

    // Input state
    const input = { x: 0, y: 0, boost: false };
    const keys = {};
    let joystickVec = { x: 0, y: 0 };

    // Callbacks to UI
    let callbacks = {};

    function init(canvas, cbs) {
        callbacks = cbs || {};

        renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;

        scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(currentLevel.fogColor, currentLevel.fogDensity);

        camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 420);
        camera.position.set(0, 3.6, 11.2);
        camera.lookAt(0, 0.8, -22);

        // Lighting
        hemiLight = new THREE.HemisphereLight(0xffffff, 0x3b82f6, 0.95);
        scene.add(hemiLight);

        sunLight = new THREE.DirectionalLight(0xfff6d8, 1.3);
        sunLight.position.set(30, 50, -80);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(1024, 1024);
        sunLight.shadow.camera.near = 5;
        sunLight.shadow.camera.far = 200;
        sunLight.shadow.camera.left = -26;
        sunLight.shadow.camera.right = 26;
        sunLight.shadow.camera.top = 26;
        sunLight.shadow.camera.bottom = -26;
        scene.add(sunLight);

        accentLight = new THREE.DirectionalLight(0x38bdf8, 0.5);
        accentLight.position.set(-20, 12, 30);
        scene.add(accentLight);

        envGroup = new THREE.Group();
        scene.add(envGroup);

        createSkyDome();
        createStarfield();
        aircraft = window.AeroAircraft.create(scene);
        if (window.AeroGhost) window.AeroGhost.create(scene);
        applySelectedLoadout();

        loadLevel(1, true);
        bindEvents();

        lastTime = performance.now();
        loop(lastTime);
    }

    function setGraphicsQuality(quality) {
        if (!renderer) return;
        if (quality === 'low') {
            renderer.setPixelRatio(1);
            renderer.shadowMap.enabled = false;
        } else if (quality === 'medium') {
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
            renderer.shadowMap.enabled = false;
        } else {
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.shadowMap.enabled = true;
        }
    }

    function createSkyDome() {
        const geom = new THREE.SphereGeometry(320, 24, 18);
        const mat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            uniforms: {
                topColor: { value: new THREE.Color(0x1d78d8) },
                midColor: { value: new THREE.Color(0x5ab4f8) },
                bottomColor: { value: new THREE.Color(0xd8f1ff) },
                sunDir: { value: new THREE.Vector3(0.2, 0.45, -0.85).normalize() },
                sunCol: { value: new THREE.Color(0xfff6d8) },
                flash: { value: 0.0 },
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                void main() {
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vWorldPosition = wp.xyz;
                    gl_Position = projectionMatrix * viewMatrix * wp;
                }
            `,
            fragmentShader: `
                uniform vec3 topColor;
                uniform vec3 midColor;
                uniform vec3 bottomColor;
                uniform vec3 sunDir;
                uniform vec3 sunCol;
                uniform float flash;
                varying vec3 vWorldPosition;
                void main() {
                    vec3 dir = normalize(vWorldPosition);
                    float h = dir.y;
                    vec3 col = h > 0.0
                        ? mix(midColor, topColor, pow(clamp(h, 0.0, 1.0), 0.72))
                        : mix(midColor, bottomColor, pow(clamp(-h, 0.0, 1.0), 0.65));
                    float sunAmt = max(dot(dir, sunDir), 0.0);
                    col += sunCol * pow(sunAmt, 42.0) * 0.75;
                    col += sunCol * pow(sunAmt, 8.0) * 0.16;
                    col = mix(col, vec3(0.9, 0.96, 1.0), flash * 0.68);
                    gl_FragColor = vec4(col, 1.0);
                }
            `,
        });
        skyMesh = new THREE.Mesh(geom, mat);
        scene.add(skyMesh);
    }

    function createStarfield() {
        const count = 900;
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const r = 240 + Math.random() * 50;
            pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            pos[i * 3 + 1] = r * Math.cos(phi);
            pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
        }
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        starPoints = new THREE.Points(
            geom,
            new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, transparent: true, opacity: 0.92 })
        );
        starPoints.visible = false;
        scene.add(starPoints);
    }

    function makeGridTexture(bg, line1, line2) {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = line1;
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, 248, 248);
        ctx.strokeStyle = line2;
        ctx.lineWidth = 3;
        for (let i = 32; i < 256; i += 64) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, 256);
            ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(8, 20);
        return tex;
    }

    function makeLavaTexture() {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#facc15';
        for (let i = 0; i < 16; i++) {
            ctx.beginPath();
            ctx.ellipse(Math.random() * 256, Math.random() * 256, 28, 12, Math.random(), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.strokeStyle = '#290c0a';
        ctx.lineWidth = 8;
        for (let i = 0; i < 14; i++) {
            ctx.beginPath();
            const sx = Math.random() * 256;
            const sy = Math.random() * 256;
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + (Math.random() - 0.5) * 90, sy + (Math.random() - 0.5) * 90);
            ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(4, 14);
        return tex;
    }

    function makeCloudCluster(colorHex, scale) {
        const g = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({
            color: colorHex,
            roughness: 0.95,
            metalness: 0,
            transparent: true,
            opacity: 0.9,
        });
        for (let i = 0; i < 4; i++) {
            const puff = new THREE.Mesh(
                new THREE.DodecahedronGeometry((1.8 + Math.random() * 1.4) * scale, 1),
                mat
            );
            puff.position.set((i - 1.5) * 2.2 * scale, (Math.random() - 0.5) * 0.8 * scale, (Math.random() - 0.5) * scale);
            puff.scale.y = 0.62;
            g.add(puff);
        }
        return g;
    }

    function buildEnvironment(level) {
        while (envGroup.children.length > 0) {
            envGroup.remove(envGroup.children[0]);
        }
        scrollingProps = [];
        animatedGround = null;

        // Sky dome colors
        skyMesh.material.uniforms.topColor.value.set(level.skyTop);
        skyMesh.material.uniforms.midColor.value.set(level.skyMid);
        skyMesh.material.uniforms.bottomColor.value.set(level.skyBottom);
        skyMesh.material.uniforms.sunCol.value.set(level.sunColor);
        skyMesh.material.uniforms.sunDir.value.set(level.sunPos[0], level.sunPos[1], level.sunPos[2]).normalize();

        scene.fog.color.set(level.fogColor);
        scene.fog.density = level.fogDensity;

        sunLight.color.set(level.sunColor);
        sunLight.intensity = level.sunIntensity;
        sunLight.position.set(level.sunPos[0], level.sunPos[1], level.sunPos[2]);
        hemiLight.color.set(level.hemiSky);
        hemiLight.groundColor.set(level.hemiGround);
        accentLight.color.set(level.accent);

        starPoints.visible = !!level.hasStars;

        // Level-specific ground plane / horizon landmarks
        if (level.theme === 'ocean' || level.theme === 'forgottenOcean') {
            const isDark = level.theme === 'forgottenOcean';
            const tex = makeGridTexture(isDark ? '#061a2e' : '#0284c7', isDark ? '#0c4a6e' : '#0ea5e9', isDark ? '#38bdf8' : '#7dd3fc');
            const ocean = new THREE.Mesh(
                new THREE.PlaneGeometry(360, 420, 12, 12),
                new THREE.MeshStandardMaterial({ map: tex, metalness: 0.45, roughness: 0.25 })
            );
            ocean.rotation.x = -Math.PI / 2;
            ocean.position.set(0, -8.5, -140);
            envGroup.add(ocean);
            animatedGround = { tex, speedMult: 0.015 };
        } else if (level.theme === 'volcano') {
            const tex = makeLavaTexture();
            const lava = new THREE.Mesh(
                new THREE.PlaneGeometry(240, 420),
                new THREE.MeshBasicMaterial({ map: tex })
            );
            lava.rotation.x = -Math.PI / 2;
            lava.position.set(0, -10, -140);
            envGroup.add(lava);
            animatedGround = { tex, speedMult: 0.012 };
        } else if (level.theme === 'neon' || level.theme === 'silentCity') {
            const isRedMoon = level.theme === 'silentCity';
            const tex = makeGridTexture(isRedMoon ? '#14050c' : '#0b0724', isRedMoon ? '#ef4444' : '#ec4899', isRedMoon ? '#f43f5e' : '#22d3ee');
            const highway = new THREE.Mesh(
                new THREE.PlaneGeometry(220, 420),
                new THREE.MeshBasicMaterial({ map: tex })
            );
            highway.rotation.x = -Math.PI / 2;
            highway.position.set(0, -9.5, -140);
            envGroup.add(highway);
            animatedGround = { tex, speedMult: 0.02 };

            // Giant glowing purple moon (Neon Future) or crimson blood moon (Silent City)
            const moon = new THREE.Mesh(
                new THREE.SphereGeometry(isRedMoon ? 32 : 26, 28, 22),
                new THREE.MeshBasicMaterial({ color: isRedMoon ? 0xef4444 : 0xc084fc })
            );
            moon.position.set(isRedMoon ? 0 : 22, 34, -220);
            envGroup.add(moon);
        } else if (level.theme === 'skycity' || level.theme === 'airport404') {
            const is404 = level.theme === 'airport404';
            const tex = makeGridTexture(is404 ? '#151924' : '#1e3a5f', is404 ? '#f43f5e' : '#38bdf8', is404 ? '#e2e8f0' : '#7dd3fc');
            const skyway = new THREE.Mesh(
                new THREE.PlaneGeometry(14, 420),
                new THREE.MeshStandardMaterial({ map: tex, emissive: is404 ? 0x4c0519 : 0x0284c7, emissiveIntensity: 0.35 })
            );
            skyway.rotation.x = -Math.PI / 2;
            skyway.position.set(0, -9.2, -140);
            envGroup.add(skyway);
            animatedGround = { tex, speedMult: 0.022 };

            // Tall glowing red signal tower landmark on Level 11 Abandoned Airport
            if (is404) {
                const tower = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.6, 2.2, 46, 6),
                    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 })
                );
                tower.position.set(22, 10, -145);
                envGroup.add(tower);
                const beacon = new THREE.Mesh(
                    new THREE.SphereGeometry(2.6, 14, 14),
                    new THREE.MeshBasicMaterial({ color: 0xff2244 })
                );
                beacon.position.set(22, 34, -145);
                envGroup.add(beacon);
            }
        } else if (level.theme === 'space' || level.theme === 'brokenStation') {
            // Giant ringed planet looming majestically
            const isBroken = level.theme === 'brokenStation';
            const planet = new THREE.Mesh(
                new THREE.SphereGeometry(32, 32, 24),
                new THREE.MeshStandardMaterial({
                    color: isBroken ? 0x6d28d9 : 0x3b82f6,
                    emissive: isBroken ? 0x4c1d95 : 0x1d4ed8,
                    emissiveIntensity: 0.3,
                    roughness: 0.7,
                })
            );
            planet.position.set(-48, 24, -195);
            envGroup.add(planet);

            const pRing = new THREE.Mesh(
                new THREE.RingGeometry(40, 56, 40),
                new THREE.MeshBasicMaterial({
                    color: isBroken ? 0x22d3ee : 0xc4b5fd,
                    side: THREE.DoubleSide,
                    transparent: true,
                    opacity: 0.55,
                })
            );
            pRing.rotation.x = Math.PI / 2.6;
            pRing.rotation.y = 0.25;
            pRing.position.copy(planet.position);
            envGroup.add(pRing);

            const moon = new THREE.Mesh(
                new THREE.SphereGeometry(12, 20, 16),
                new THREE.MeshStandardMaterial({ color: 0xa78bfa, roughness: 0.85 })
            );
            moon.position.set(55, 16, -210);
            envGroup.add(moon);
        } else if (level.theme === 'desert') {
            const river = new THREE.Mesh(
                new THREE.PlaneGeometry(18, 420),
                new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.5, roughness: 0.25 })
            );
            river.rotation.x = -Math.PI / 2;
            river.position.set(0, -10.5, -140);
            envGroup.add(river);
        } else if (level.theme === 'snow' || level.theme === 'frozenValley') {
            const isLake = level.theme === 'frozenValley';
            const snowFloor = new THREE.Mesh(
                new THREE.PlaneGeometry(320, 420),
                new THREE.MeshStandardMaterial({
                    color: isLake ? 0x38bdf8 : 0xeff6ff,
                    metalness: isLake ? 0.65 : 0.05,
                    roughness: isLake ? 0.14 : 0.88,
                })
            );
            snowFloor.rotation.x = -Math.PI / 2;
            snowFloor.position.set(0, -10.5, -140);
            envGroup.add(snowFloor);
        }

        // Flanking distant scenic props along both sides of the corridor (scrolls continuously!)
        const count = 26;
        for (let i = 0; i < count; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const z = -i * 11 - 15;
            const xBase = side * (22 + Math.random() * 24);
            let prop = null;

            if (level.theme === 'skycity' || level.theme === 'neon' || level.theme === 'airport404' || level.theme === 'silentCity') {
                const isNeon = level.theme === 'neon' || level.theme === 'silentCity';
                const h = 24 + Math.random() * 34;
                const w = 6 + Math.random() * 6;
                prop = new THREE.Group();
                const bTex = window.AeroObstacles.getBuildingTexture(isNeon ? 'neon' : 'day');
                const tower = new THREE.Mesh(
                    new THREE.BoxGeometry(w, h, w),
                    new THREE.MeshStandardMaterial({
                        map: bTex,
                        emissive: isNeon ? 0x2e1065 : 0x0c345a,
                        emissiveIntensity: isNeon ? 0.52 : 0.16,
                        roughness: 0.28,
                        metalness: 0.58,
                    })
                );
                prop.add(tower);
                const crownCol = isNeon ? (Math.random() > 0.5 ? 0xec4899 : 0x22d3ee) : 0x38bdf8;
                const crown = new THREE.Mesh(
                    new THREE.BoxGeometry(w + 0.5, 0.7, w + 0.5),
                    new THREE.MeshBasicMaterial({ color: crownCol })
                );
                crown.position.y = h / 2 + 0.35;
                prop.add(crown);
                if (Math.random() > 0.35) {
                    const spire = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.12, 0.32, 5.5, 8),
                        new THREE.MeshBasicMaterial({ color: crownCol })
                    );
                    spire.position.y = h / 2 + 3.0;
                    prop.add(spire);
                }
                prop.position.set(xBase, -8 + h * 0.25, z);
            } else if (level.theme === 'forest' || level.theme === 'whisperForest') {
                prop = new THREE.Group();
                const island = new THREE.Mesh(
                    new THREE.ConeGeometry(8 + Math.random() * 4, 14, 7),
                    new THREE.MeshStandardMaterial({ color: 0x785538, roughness: 0.9 })
                );
                island.rotation.x = Math.PI;
                prop.add(island);
                const cap = new THREE.Mesh(
                    new THREE.CylinderGeometry(8.5, 8, 2, 7),
                    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 })
                );
                cap.position.y = 7;
                prop.add(cap);
                const tree = new THREE.Mesh(
                    new THREE.DodecahedronGeometry(4.5, 0),
                    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 })
                );
                tree.position.y = 11;
                prop.add(tree);
                prop.position.set(xBase, -6 + Math.random() * 12, z);
            } else if (level.theme === 'desert') {
                const h = 24 + Math.random() * 28;
                prop = new THREE.Mesh(
                    new THREE.ConeGeometry(12 + Math.random() * 6, h, 6),
                    new THREE.MeshStandardMaterial({
                        map: window.AeroObstacles.getRockTexture('#d97706', '#9a3412'),
                        roughness: 0.9,
                    })
                );
                prop.position.set(xBase, -4 + h * 0.1, z);
            } else if (level.theme === 'snow' || level.theme === 'frozenValley') {
                const h = 26 + Math.random() * 32;
                prop = new THREE.Group();
                const m = new THREE.Mesh(
                    new THREE.ConeGeometry(13 + Math.random() * 5, h, 6),
                    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 })
                );
                prop.add(m);
                const snowCap = new THREE.Mesh(
                    new THREE.ConeGeometry(7.2, h * 0.45, 6),
                    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })
                );
                snowCap.position.y = h * 0.3;
                prop.add(snowCap);
                prop.position.set(xBase, -5 + h * 0.15, z);
            } else if (level.theme === 'volcano') {
                const h = 24 + Math.random() * 20;
                const baseR = 16 + Math.random() * 6;
                prop = new THREE.Group();
                const cone = new THREE.Mesh(
                    new THREE.CylinderGeometry(4.2, baseR, h, 8),
                    new THREE.MeshStandardMaterial({ color: 0x2a1412, roughness: 0.94 })
                );
                prop.add(cone);
                const craterGlow = new THREE.Mesh(
                    new THREE.CylinderGeometry(3.5, 4.0, 0.8, 8),
                    new THREE.MeshBasicMaterial({ color: 0xff5a1f })
                );
                craterGlow.position.y = h * 0.5 + 0.1;
                prop.add(craterGlow);
                const magmaCore = new THREE.Mesh(
                    new THREE.CircleGeometry(2.6, 8),
                    new THREE.MeshBasicMaterial({ color: 0xfde047 })
                );
                magmaCore.rotation.x = -Math.PI / 2;
                magmaCore.position.y = h * 0.5 + 0.52;
                prop.add(magmaCore);
                prop.position.set(xBase, -6 + h * 0.14, z);
            } else if (level.theme === 'kingdom') {
                prop = new THREE.Group();
                const cloud = makeCloudCluster(0xffffff, 1.8);
                prop.add(cloud);
                const spire = new THREE.Mesh(
                    new THREE.CylinderGeometry(2.2, 3.0, 12, 8),
                    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })
                );
                spire.position.y = 6;
                prop.add(spire);
                const roof = new THREE.Mesh(
                    new THREE.ConeGeometry(3.2, 6, 8),
                    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 })
                );
                roof.position.y = 14.5;
                prop.add(roof);
                prop.position.set(xBase, -6 + Math.random() * 8, z);
            } else if (level.theme === 'space' || level.theme === 'brokenStation') {
                prop = new THREE.Mesh(
                    new THREE.DodecahedronGeometry(2.2 + Math.random() * 3.5, 0),
                    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
                );
                prop.position.set(xBase, (Math.random() - 0.5) * 24, z);
            } else if (level.theme === 'storm') {
                prop = makeCloudCluster(0x334155, 2.8);
                prop.position.set(xBase * 0.85, -4 + Math.random() * 18, z);
            } else {
                // ocean clouds / palm islets
                prop = makeCloudCluster(0xffffff, 1.5);
                prop.position.set(xBase, 10 + Math.random() * 12, z);
            }

            if (prop) {
                envGroup.add(prop);
                scrollingProps.push({ mesh: prop, wrapZ: 280, speedScale: level.theme === 'space' ? 0.55 : 0.72 });
            }
        }

        // Extra fluffy lower clouds for aerial levels
        if (level.theme === 'skycity' || level.theme === 'forest' || level.theme === 'kingdom' || level.theme === 'storm') {
            const cColor = level.theme === 'storm' ? 0x475569 : 0xffffff;
            for (let i = 0; i < 16; i++) {
                const cl = makeCloudCluster(cColor, 1.6 + Math.random() * 1.4);
                cl.position.set((Math.random() - 0.5) * 85, -9 - Math.random() * 6, -i * 18);
                envGroup.add(cl);
                scrollingProps.push({ mesh: cl, wrapZ: 280, speedScale: 0.65 });
            }
        }
    }

    function spawnBurst(pos, colorHex, count = 18, speedMag = 11) {
        const geom = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const vels = [];
        for (let i = 0; i < count; i++) {
            positions[i * 3] = pos.x;
            positions[i * 3 + 1] = pos.y;
            positions[i * 3 + 2] = pos.z;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            const s = speedMag * (0.4 + Math.random() * 0.8);
            vels.push({
                x: Math.sin(phi) * Math.cos(theta) * s,
                y: Math.cos(phi) * s,
                z: Math.sin(phi) * Math.sin(theta) * s,
            });
        }
        geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const burstMatTex = (() => {
            const c = document.createElement('canvas');
            c.width = 32;
            c.height = 32;
            const cx = c.getContext('2d');
            const gr = cx.createRadialGradient(16, 16, 1, 16, 16, 15);
            gr.addColorStop(0, 'rgba(255,255,255,1)');
            gr.addColorStop(0.5, 'rgba(255,255,255,0.6)');
            gr.addColorStop(1, 'rgba(255,255,255,0)');
            cx.fillStyle = gr;
            cx.fillRect(0, 0, 32, 32);
            return new THREE.CanvasTexture(c);
        })();
        const mat = new THREE.PointsMaterial({
            color: colorHex,
            map: burstMatTex,
            size: 1.1,
            transparent: true,
            opacity: 1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const pts = new THREE.Points(geom, mat);
        scene.add(pts);
        bursts.push({ pts, mat, vels, life: 0.55, maxLife: 0.55 });
    }

    function updateBursts(dt) {
        for (let i = bursts.length - 1; i >= 0; i--) {
            const b = bursts[i];
            b.life -= dt;
            if (b.life <= 0) {
                scene.remove(b.pts);
                b.pts.geometry.dispose();
                b.mat.dispose();
                bursts.splice(i, 1);
                continue;
            }
            const arr = b.pts.geometry.attributes.position.array;
            for (let j = 0; j < b.vels.length; j++) {
                arr[j * 3] += b.vels[j].x * dt;
                arr[j * 3 + 1] += b.vels[j].y * dt;
                arr[j * 3 + 2] += b.vels[j].z * dt;
            }
            b.pts.geometry.attributes.position.needsUpdate = true;
            b.mat.opacity = b.life / b.maxLife;
        }
    }

    function clearDynamic() {
        window.AeroObstacles.clear(scene);
        window.AeroCoins.clear(scene);
        window.AeroPickups.clear(scene);
    }

    function applySelectedLoadout() {
        const prof = window.AeroDB.getState().profile;
        if (window.AeroHangar) {
            activeAircraftMeta = window.AeroHangar.getAircraft(prof.selectedAircraft || 'old_plane');
            activeCharacterMeta = window.AeroHangar.getCharacter(prof.selectedCharacter || 'alex');
            if (aircraft && aircraft.setAircraftType) {
                aircraft.setAircraftType(activeAircraftMeta.id);
            }
        }
    }

    function loadLevel(levelId, isMenuPreview = false) {
        currentLevel = window.getAeroLevel(levelId);
        applySelectedLoadout();
        clearDynamic();
        buildEnvironment(currentLevel);
        window.AeroWeather.configure(scene, currentLevel);
        window.AeroMissions.init(currentLevel);
        if (window.AeroChapter2) window.AeroChapter2.initLevel(scene, currentLevel);
        aircraft.reset();
        aircraft.setInvisible(false);
        if (window.AeroGhost) window.AeroGhost.reset(74);

        stats = { score: 0, coins: 0, distance: 0, rescues: 0, rings: 0, closeCalls: 0 };
        fuel = 100;
        currentSpeed = currentLevel.baseSpeed * (activeAircraftMeta ? activeAircraftMeta.speedMult : 1.0);
        aiDifficulty = 1.0;
        aiTier = 'CRUISE';
        dodgeStreak = 0;
        hitCooldown = 0;
        shakeMag = 0;
        endScreenShown = false;
        powerups = { shield: 0, magnet: 0, boost: 0, slow: 0, ghostShield: 0, invisibility: 0, ghostFreeze: 0 };
        manualBoostActive = false;

        obstacleTimer = 1.0;
        coinTimer = 0.7;
        ringTimer = 3.2;
        fuelTimer = 5.5;
        rescueTimer = 4.0;
        powerupTimer = 8.0;

        mode = isMenuPreview ? 'menu' : 'playing';

        if (!isMenuPreview && window.AeroAudio) {
            window.AeroAudio.unlock();
            window.AeroAudio.startMusic(currentLevel.musicMood);
        }

        if (callbacks.onStateChange) callbacks.onStateChange(mode, currentLevel);
        emitHud();
    }

    function startLevel(levelId) {
        loadLevel(levelId, false);
    }

    function continueEndless() {
        if (mode === 'complete') {
            mode = 'playing';
            fuel = Math.min(100, fuel + 25);
            if (callbacks.onStateChange) callbacks.onStateChange(mode, currentLevel);
        }
    }

    function togglePause() {
        if (mode === 'playing') {
            mode = 'paused';
            window.AeroAudio.updateEngine(false, 0, false);
            if (callbacks.onStateChange) callbacks.onStateChange(mode, currentLevel);
        } else if (mode === 'paused') {
            mode = 'playing';
            lastTime = performance.now();
            if (callbacks.onStateChange) callbacks.onStateChange(mode, currentLevel);
        }
    }

    function setModeMenu() {
        mode = 'menu';
        clearDynamic();
        aircraft.reset();
        window.AeroAudio.updateEngine(false, 0, false);
        if (callbacks.onStateChange) callbacks.onStateChange(mode, currentLevel);
    }

    function triggerManualBoost(active) {
        manualBoostActive = active;
    }

    function setJoystick(x, y) {
        joystickVec.x = x;
        joystickVec.y = y;
    }

    function bindEvents() {
        window.addEventListener('resize', () => {
            if (!renderer || !camera) return;
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        });

        window.addEventListener('keydown', (e) => {
            keys[e.code] = true;
            if (e.code === 'Escape' || e.code === 'KeyP') {
                if (mode === 'playing' || mode === 'paused') {
                    e.preventDefault();
                    togglePause();
                }
            }
            if (e.code === 'Space' && mode === 'playing') {
                e.preventDefault();
                manualBoostActive = true;
            }
        });

        window.addEventListener('keyup', (e) => {
            keys[e.code] = false;
            if (e.code === 'Space') {
                manualBoostActive = false;
            }
        });
    }

    function readInput() {
        const controlMode = window.AeroDB.getState().profile.controlMode || 'both';
        let x = joystickVec.x;
        let y = joystickVec.y;

        if (controlMode === 'both' || controlMode === 'arrows') {
            if (keys.ArrowLeft) x -= 1;
            if (keys.ArrowRight) x += 1;
            if (keys.ArrowUp) y += 1;
            if (keys.ArrowDown) y -= 1;
        }
        if (controlMode === 'both' || controlMode === 'wasd') {
            if (keys.KeyA) x -= 1;
            if (keys.KeyD) x += 1;
            if (keys.KeyW) y += 1;
            if (keys.KeyS) y -= 1;
        }

        input.x = Math.max(-1, Math.min(1, x));
        input.y = Math.max(-1, Math.min(1, y));
        input.boost = manualBoostActive || powerups.boost > 0;
    }

    function updateAdaptiveAI(dt) {
        // Monitor player progress + streak + ring mastery to adapt speed & density smoothly
        const distanceFactor = Math.min(0.32, stats.distance / 2800);
        const skillFactor = Math.min(0.28, (dodgeStreak * 0.015) + (stats.rings * 0.03) + (stats.rescues * 0.025));
        const fuelMercy = fuel < 25 ? -0.14 : 0;
        const target = Math.max(0.95, Math.min(1.65, 1.0 + distanceFactor + skillFactor + fuelMercy));
        aiDifficulty += (target - aiDifficulty) * Math.min(1, dt * 0.8);

        if (aiDifficulty < 1.12) aiTier = 'CRUISE';
        else if (aiDifficulty < 1.28) aiTier = 'ALERT';
        else if (aiDifficulty < 1.46) aiTier = 'ACE';
        else aiTier = 'OVERDRIVE';
    }

    function triggerGameOver(reason) {
        if (endScreenShown) return;
        endScreenShown = true;
        mode = 'gameover';
        shakeMag = reason === 'caught_by_ghost' ? 2.4 : 1.6;
        spawnBurst(aircraft.getPosition(), reason === 'caught_by_ghost' ? 0xa855f7 : 0xf97316, 40, 18);
        spawnBurst(aircraft.getPosition(), reason === 'caught_by_ghost' ? 0xef4444 : 0xfef08a, 24, 12);
        window.AeroAudio.updateEngine(false, 0, false);
        if (reason === 'caught_by_ghost' && window.AeroAudio.playGhostScream) {
            window.AeroAudio.playGhostScream();
        } else {
            window.AeroAudio.playExplosion();
        }
        window.AeroAudio.playGameOver();

        const prof = window.AeroDB.getState().profile;
        const payload = {
            levelId: currentLevel.id,
            levelName: currentLevel.name,
            characterId: prof.selectedCharacter || 'alex',
            aircraftId: prof.selectedAircraft || 'old_plane',
            score: Math.floor(stats.score),
            coins: stats.coins,
            bonusCoins: 0,
            distance: Math.floor(stats.distance),
            rescues: stats.rescues,
            rings: stats.rings,
            completed: false,
            stars: 0,
            reason,
        };
        if (reason === 'caught_by_ghost') {
            // Short dramatic capture animation before revealing the horror game-over screen
            if (window.AeroGhost) window.AeroGhost.pullCloser(100);
            setTimeout(() => {
                if (callbacks.onGameOver) callbacks.onGameOver(payload);
            }, 850);
        } else {
            if (callbacks.onGameOver) callbacks.onGameOver(payload);
        }
    }

    function triggerMissionComplete() {
        if (endScreenShown) return;
        endScreenShown = true;
        mode = 'complete';
        window.AeroAudio.updateEngine(false, 0, false);
        window.AeroAudio.playVictory();
        spawnBurst(aircraft.getPosition(), 0xfbbf24, 38, 16);
        spawnBurst(aircraft.getPosition(), 0x38bdf8, 28, 14);

        const stars = window.AeroMissions.computeStars(stats, fuel);
        const bonusCoins = currentLevel.rewardCoins + stars * 15;
        const payload = {
            levelId: currentLevel.id,
            score: Math.floor(stats.score),
            coins: stats.coins,
            bonusCoins,
            distance: Math.floor(stats.distance),
            rescues: stats.rescues,
            rings: stats.rings,
            fragments: window.AeroChapter2 ? window.AeroChapter2.getCollectedFragments() : 0,
            fragmentsTarget: window.AeroChapter2 ? window.AeroChapter2.getTargetFragments() : 0,
            completed: true,
            stars,
            reason: 'completed',
        };
        if (callbacks.onMissionComplete) callbacks.onMissionComplete(payload);
    }

    let chapter2State = { active: false, fragments: 0, target: 0, clues: 0, glitch: false };

    function emitHud(windVal = 0) {
        if (!callbacks.onHudUpdate) return;
        callbacks.onHudUpdate({
            level: currentLevel,
            stats: {
                score: Math.floor(stats.score),
                coins: stats.coins,
                distance: Math.floor(stats.distance),
                rescues: stats.rescues,
                rings: stats.rings,
            },
            fuel,
            powerups: { ...powerups },
            aiTier,
            aiDifficulty,
            wind: windVal,
            ghost: ghostDangerState,
            chapter2: chapter2State,
            mission: window.AeroMissions.getStatus(stats),
            isBoosting: input.boost && mode === 'playing',
        });
    }

    function loop(now) {
        rafId = requestAnimationFrame(loop);
        const rawDt = (now - lastTime) / 1000;
        lastTime = now;
        const dt = Math.min(rawDt, 0.05);

        if (mode === 'paused') {
            renderer.render(scene, camera);
            return;
        }

        const isPlaying = mode === 'playing';
        readInput();

        // Power-up countdown
        if (isPlaying) {
            if (powerups.shield > 0) powerups.shield = Math.max(0, powerups.shield - dt);
            if (powerups.magnet > 0) powerups.magnet = Math.max(0, powerups.magnet - dt);
            if (powerups.boost > 0) powerups.boost = Math.max(0, powerups.boost - dt);
            if (powerups.slow > 0) powerups.slow = Math.max(0, powerups.slow - dt);
            if (powerups.ghostShield > 0) powerups.ghostShield = Math.max(0, powerups.ghostShield - dt);
            if (powerups.invisibility > 0) powerups.invisibility = Math.max(0, powerups.invisibility - dt);
            if (powerups.ghostFreeze > 0) powerups.ghostFreeze = Math.max(0, powerups.ghostFreeze - dt);
            if (hitCooldown > 0) hitCooldown -= dt;
            updateAdaptiveAI(dt);
        }

        const boostActive = isPlaying && (powerups.boost > 0 || (manualBoostActive && fuel > 5));
        const slowFactor = isPlaying && powerups.slow > 0 ? 0.52 : 1.0;
        const speedMult = (activeAircraftMeta ? activeAircraftMeta.speedMult : 1.0) * (activeCharacterMeta && activeCharacterMeta.id === 'sophia' ? 1.1 : 1.0);

        const targetSpeed = isPlaying
            ? Math.min(currentLevel.maxSpeed * speedMult, currentLevel.baseSpeed * speedMult * aiDifficulty + (boostActive ? 26 : 0)) * slowFactor
            : currentLevel.baseSpeed * 0.48;
        currentSpeed += (targetSpeed - currentSpeed) * Math.min(1, dt * 4.5);

        // Weather update (wind + lightning flash)
        const weatherState = window.AeroWeather.update(scene, dt, currentSpeed, currentLevel, isPlaying);
        skyMesh.material.uniforms.flash.value = weatherState.flash;

        // Scroll ground textures & flanking scenic props
        if (animatedGround) {
            animatedGround.tex.offset.y += currentSpeed * animatedGround.speedMult * dt;
        }
        for (let i = 0; i < scrollingProps.length; i++) {
            const p = scrollingProps[i];
            p.mesh.position.z += currentSpeed * p.speedScale * dt;
            if (p.mesh.position.z > 32) {
                p.mesh.position.z -= p.wrapZ;
            }
        }

        // Update aircraft (with invisibility & combined shield/ghost-shield visuals)
        if (aircraft.setInvisible) {
            aircraft.setInvisible(isPlaying && powerups.invisibility > 0);
        }
        const handleMult = (activeAircraftMeta ? activeAircraftMeta.handlingMult : 1.0) * (activeCharacterMeta && activeCharacterMeta.id === 'ryan' ? 1.14 : 1.0);
        aircraft.update(
            dt,
            input.x * handleMult,
            input.y * handleMult,
            weatherState.wind * 1.45,
            currentSpeed,
            boostActive,
            powerups.shield > 0 || powerups.ghostShield > 0,
            powerups.magnet > 0,
            !isPlaying
        );
        const aircraftPos = aircraft.getPosition();

        // Update "The Shadow" 3D ghost chaser
        if (window.AeroGhost) {
            ghostDangerState = window.AeroGhost.update(
                dt,
                isPlaying,
                aircraftPos,
                {
                    levelId: currentLevel.id,
                    fuel,
                    isInvisible: powerups.invisibility > 0,
                    isBoosting: boostActive,
                    ghostResist: activeAircraftMeta ? activeAircraftMeta.ghostResist : 1.0,
                    showOnMenu: mode === 'menu',
                },
                () => {
                    // Ghost caught the aircraft! Check Ghost Shield first
                    if (powerups.ghostShield > 0) {
                        powerups.ghostShield = 0;
                        window.AeroGhost.pushBack(58);
                        window.AeroGhost.freeze(2.0);
                        shakeMag = 0.85;
                        spawnBurst(aircraftPos, 0xc084fc, 28, 14);
                        window.AeroAudio.playShieldBreak();
                        if (callbacks.onToast) callbacks.onToast('GHOST SHIELD DEFLECTED!', '#c084fc');
                    } else {
                        triggerGameOver('caught_by_ghost');
                    }
                },
                () => {
                    if (window.AeroAudio.playWarning) window.AeroAudio.playWarning();
                    if (callbacks.onToast) callbacks.onToast('👻 THE SHADOW IS CLOSE!', '#c084fc');
                }
            );
        }

        // Engine sound
        const speedRatio = Math.min(1, (currentSpeed - 30) / 70);
        window.AeroAudio.updateEngine(isPlaying, speedRatio, boostActive);

        if (isPlaying) {
            // Distance, score & fuel drain
            const distDelta = currentSpeed * dt * 0.55;
            stats.distance += distDelta;
            stats.score += distDelta * (boostActive ? 2.1 : 1.25);

            const fuelEff = (activeAircraftMeta ? activeAircraftMeta.fuelDrainMult : 1.0) * (activeCharacterMeta && activeCharacterMeta.id === 'emma' ? 0.85 : 1.0);
            const manualDrainExtra = manualBoostActive && powerups.boost <= 0 ? 5.2 : 0;
            fuel = Math.max(0, fuel - (currentLevel.fuelDrain * fuelEff + manualDrainExtra) * dt);

            if (fuel <= 0) {
                triggerGameOver('fuel');
            }

            // Spawn dynamic entities
            const spawnRateMult = 1 / Math.max(0.85, aiDifficulty * (slowFactor < 1 ? 0.72 : 1));
            obstacleTimer -= dt;
            if (obstacleTimer <= 0) {
                obstacleTimer = currentLevel.spawnInterval * spawnRateMult * (0.8 + Math.random() * 0.45);
                window.AeroObstacles.spawn(scene, currentLevel, -145);
                dodgeStreak++;
            }

            coinTimer -= dt;
            if (coinTimer <= 0) {
                coinTimer = 2.0 + Math.random() * 1.4;
                window.AeroCoins.spawnPattern(scene, -135);
            }

            ringTimer -= dt;
            if (ringTimer <= 0) {
                ringTimer = 5.4 + Math.random() * 2.8;
                window.AeroCoins.spawnRing(scene, -145, currentLevel.ringColor);
            }

            fuelTimer -= dt;
            if (fuelTimer <= 0) {
                // Spawn fuel faster when player is running low!
                fuelTimer = fuel < 35 ? 4.4 : 7.8 + Math.random() * 2.4;
                window.AeroPickups.spawn(scene, 'fuel', -140);
            }

            rescueTimer -= dt;
            if (rescueTimer <= 0) {
                rescueTimer = 6.2 + Math.random() * 3.0;
                window.AeroPickups.spawn(scene, 'rescue', -142, currentLevel.rescueColor);
            }

            powerupTimer -= dt;
            if (powerupTimer <= 0) {
                powerupTimer = 10.5 + Math.random() * 5.0;
                window.AeroPickups.spawnRandomPowerup(scene, -145);
            }

            // Update interactive entities
            window.AeroObstacles.update(
                scene,
                dt,
                currentSpeed,
                aircraftPos,
                (obs, pos) => {
                    if (boostActive && powerups.boost > 0) {
                        // Turbo blast shatters obstacles safely!
                        spawnBurst(pos, 0xf97316, 22, 14);
                        stats.score += 50;
                        shakeMag = 0.45;
                        window.AeroAudio.playShieldBreak();
                        return true;
                    }
                    if (aircraft.isInvulnerable() || hitCooldown > 0) return false;
                    if (powerups.ghostShield > 0) {
                        powerups.ghostShield = 0;
                        aircraft.setInvulnerable(1.6);
                        hitCooldown = 0.5;
                        shakeMag = 0.65;
                        spawnBurst(pos, 0xc084fc, 26, 13);
                        window.AeroAudio.playShieldBreak();
                        if (callbacks.onToast) callbacks.onToast('GHOST SHIELD SAVED YOU!', '#c084fc');
                        return true;
                    }
                    if (powerups.shield > 0) {
                        powerups.shield = 0;
                        aircraft.setInvulnerable(1.6);
                        hitCooldown = 0.5;
                        shakeMag = 0.65;
                        spawnBurst(pos, 0x38bdf8, 26, 13);
                        window.AeroAudio.playShieldBreak();
                        if (callbacks.onToast) callbacks.onToast('SHIELD ABSORBED!', '#38bdf8');
                        return true;
                    }
                    if (window.AeroGhost) window.AeroGhost.pullCloser(26);
                    triggerGameOver('collision');
                    return false;
                },
                () => {
                    stats.closeCalls++;
                    stats.score += 30;
                    window.AeroAudio.playCloseCall();
                    if (callbacks.onToast) callbacks.onToast('CLOSE CALL +30', '#fde047');
                }
            );

            window.AeroCoins.update(
                scene,
                dt,
                currentSpeed,
                aircraftPos,
                powerups.magnet > 0,
                (pos) => {
                    stats.coins++;
                    stats.score += 20;
                    if (window.AeroGhost) window.AeroGhost.pushBack(1.8);
                    spawnBurst(pos, 0xfbbf24, 10, 6);
                    window.AeroAudio.playCoin();
                },
                (pos) => {
                    stats.rings++;
                    stats.coins += 5;
                    stats.score += 120;
                    fuel = Math.min(100, fuel + 8);
                    if (window.AeroGhost) {
                        const alexBoost = activeCharacterMeta && activeCharacterMeta.id === 'alex' ? 1.35 : 1.0;
                        window.AeroGhost.pushBack(14 * alexBoost);
                    }
                    spawnBurst(pos, currentLevel.ringColor, 22, 12);
                    window.AeroAudio.playRing();
                    if (callbacks.onToast) callbacks.onToast('RING BONUS +120', '#38bdf8');
                }
            );

            window.AeroPickups.update(scene, dt, currentSpeed, aircraftPos, (kind, pos) => {
                if (kind === 'fuel') {
                    fuel = Math.min(100, fuel + 36);
                    stats.score += 40;
                    spawnBurst(pos, 0xef4444, 16, 8);
                    window.AeroAudio.playFuel();
                    if (callbacks.onToast) callbacks.onToast('FUEL +36%', '#f87171');
                } else if (kind === 'extraFuel') {
                    fuel = Math.min(100, fuel + 62);
                    stats.score += 80;
                    spawnBurst(pos, 0x22c55e, 20, 10);
                    window.AeroAudio.playPowerup('extraFuel');
                    if (callbacks.onToast) callbacks.onToast('EXTRA FUEL +62%!', '#4ade80');
                } else if (kind === 'shield') {
                    powerups.shield = 10.0;
                    stats.score += 60;
                    spawnBurst(pos, 0x38bdf8, 18, 10);
                    window.AeroAudio.playPowerup('shield');
                    if (callbacks.onToast) callbacks.onToast('SHIELD ACTIVE!', '#38bdf8');
                } else if (kind === 'magnet') {
                    powerups.magnet = 9.0;
                    stats.score += 60;
                    spawnBurst(pos, 0xfbbf24, 18, 10);
                    window.AeroAudio.playPowerup('magnet');
                    if (callbacks.onToast) callbacks.onToast('COIN MAGNET!', '#fbbf24');
                } else if (kind === 'boost') {
                    powerups.boost = 5.0;
                    stats.score += 90;
                    spawnBurst(pos, 0xf97316, 22, 13);
                    window.AeroAudio.playPowerup('boost');
                    if (callbacks.onToast) callbacks.onToast('TURBO BOOST!', '#fb923c');
                } else if (kind === 'slow') {
                    powerups.slow = 6.5;
                    stats.score += 75;
                    spawnBurst(pos, 0xa855f7, 20, 10);
                    window.AeroAudio.playPowerup('slow');
                    if (callbacks.onToast) callbacks.onToast('SLOW MOTION!', '#c084fc');
                } else if (kind === 'ghostShield') {
                    powerups.ghostShield = 12.0;
                    stats.score += 90;
                    spawnBurst(pos, 0xc084fc, 22, 12);
                    window.AeroAudio.playPowerup('shield');
                    if (callbacks.onToast) callbacks.onToast('GHOST SHIELD ACTIVE!', '#e879f9');
                } else if (kind === 'invisibility') {
                    powerups.invisibility = 7.5;
                    stats.score += 95;
                    spawnBurst(pos, 0x67e8f9, 22, 12);
                    window.AeroAudio.playPowerup('slow');
                    if (callbacks.onToast) callbacks.onToast('INVISIBILITY CLOAK!', '#67e8f9');
                } else if (kind === 'ghostFreeze') {
                    powerups.ghostFreeze = 6.5;
                    if (window.AeroGhost) window.AeroGhost.freeze(6.5);
                    stats.score += 110;
                    spawnBurst(pos, 0x3b82f6, 26, 13);
                    if (window.AeroAudio.playGhostFreeze) window.AeroAudio.playGhostFreeze();
                    if (callbacks.onToast) callbacks.onToast('THE SHADOW FROZEN!', '#60a5fa');
                } else if (kind === 'rescue') {
                    stats.rescues++;
                    stats.coins += 8;
                    stats.score += 180;
                    fuel = Math.min(100, fuel + 10);
                    if (window.AeroGhost) window.AeroGhost.pushBack(12);
                    spawnBurst(pos, 0x34d399, 26, 12);
                    window.AeroAudio.playRescue();
                    if (callbacks.onToast) callbacks.onToast('RESCUED! +180', '#34d399');
                }
            });

            // Update Chapter 2: The Lost Signal special gameplay (fragments, clues, radio, glitch, shadow jet)
            if (window.AeroChapter2) {
                chapter2State = window.AeroChapter2.update(scene, dt, currentSpeed, aircraftPos, skyMesh, {
                    onFragment: (got, target, secretUnlocked) => {
                        stats.score += 200;
                        stats.coins += 12;
                        spawnBurst(aircraftPos, 0x22d3ee, 24, 12);
                        if (window.AeroAudio.playFragment) window.AeroAudio.playFragment();
                        if (secretUnlocked) {
                            stats.coins += 75;
                            stats.score += 400;
                            if (callbacks.onToast) callbacks.onToast('SECRET REWARD! +75 COINS', '#fde047');
                        } else if (callbacks.onToast) {
                            callbacks.onToast(`SIGNAL FRAGMENT ${got}/${target}`, '#22d3ee');
                        }
                    },
                    onClue: (text) => {
                        stats.coins += 25;
                        stats.score += 250;
                        if (window.AeroAudio.playRing) window.AeroAudio.playRing();
                        if (callbacks.onToast) callbacks.onToast(text, '#fde047');
                    },
                    onRadio: (msg) => {
                        if (window.AeroAudio.playRadioStatic) window.AeroAudio.playRadioStatic();
                        if (callbacks.onToast) callbacks.onToast(msg, '#f0abfc');
                    },
                });
            }

            // Check mission completion
            if (window.AeroMissions.evaluateCompletion(stats)) {
                triggerMissionComplete();
            }

            emitHud(weatherState.wind);
        }

        updateBursts(dt);

        // Smooth third-person chase camera with boost FOV kick & subtle shake
        const targetCamX = aircraftPos.x * 0.62;
        const targetCamY = aircraftPos.y * 0.55 + 3.15;
        const targetCamZ = boostActive ? 12.2 : 10.6;
        camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 6.5);
        camera.position.y += (targetCamY - camera.position.y) * Math.min(1, dt * 6.5);
        camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 5.0);

        if (shakeMag > 0) {
            camera.position.x += (Math.random() - 0.5) * shakeMag;
            camera.position.y += (Math.random() - 0.5) * shakeMag;
            shakeMag = Math.max(0, shakeMag - dt * 3.8);
        }

        const targetFov = boostActive ? 74 : powerups.slow > 0 ? 57 : 62;
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
        camera.updateProjectionMatrix();

        camera.lookAt(aircraftPos.x * 0.35, aircraftPos.y * 0.45 + 0.55, -24);

        renderer.render(scene, camera);
    }

    return {
        init,
        loadLevel,
        startLevel,
        continueEndless,
        togglePause,
        setModeMenu,
        setGraphicsQuality,
        applySelectedLoadout,
        triggerManualBoost,
        setJoystick,
        getCurrentLevel: () => currentLevel,
        getMode: () => mode,
    };
})();
