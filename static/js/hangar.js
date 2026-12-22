// AeroGuard: Ghost Escape — Characters, 4 Distinct 3D Aircraft & Interactive 3D Previewers
window.AeroHangar = (function () {
    const CHARACTERS = [
        {
            id: 'alex',
            name: 'Alex',
            role: 'Brave Explorer',
            description: 'A fearless young adventurer who first spotted the escape runway on the haunted island.',
            perk: '+10% Ghost Repel on Rings',
            perkStats: { speed: 78, courage: 92, focus: 80 },
            color: '#ef4444',
            sprite: '/static/assets/ui/char_alex.png',
        },
        {
            id: 'emma',
            name: 'Emma',
            role: 'Clever Explorer',
            description: 'Quick-thinking strategist who uncovered the secret fuel caches and ancient ghost wards.',
            perk: '+15% Fuel Efficiency',
            perkStats: { speed: 82, courage: 84, focus: 96 },
            color: '#ec4899',
            sprite: '/static/assets/ui/char_emma.png',
        },
        {
            id: 'ryan',
            name: 'Ryan',
            role: 'Veteran Pilot',
            description: 'Seasoned aviator with ice-cold reflexes through lightning storms and canyon walls.',
            perk: '+14% Handling Control',
            perkStats: { speed: 88, courage: 90, focus: 88 },
            color: '#f59e0b',
            sprite: '/static/assets/ui/char_ryan.png',
        },
        {
            id: 'sophia',
            name: 'Sophia',
            role: 'Ace Pilot',
            description: 'Master of high-speed night escapes, tuned to dodge aerial hazards effortlessly.',
            perk: '+10% Flight Speed',
            perkStats: { speed: 94, courage: 88, focus: 92 },
            color: '#22c55e',
            sprite: '/static/assets/ui/char_sophia.png',
        },
    ];

    const AIRCRAFT = [
        {
            id: 'old_plane',
            name: 'Old Escape Plane',
            subtitle: 'Vintage Island Escape',
            description: 'The battered red-and-silver propeller plane discovered at the abandoned airport.',
            unlockText: 'Available Immediately',
            reqLevels: 0,
            reqCoins: 0,
            stats: { speed: 62, handling: 76, fuel: 78 },
            speedMult: 1.0,
            handlingMult: 1.0,
            fuelDrainMult: 1.0,
            ghostResist: 1.0,
            ability: 'Reliable Classic Propeller Escape',
            sprite: '/static/assets/ui/plane_old.png',
            flameColor: 0xfbbf24,
        },
        {
            id: 'private_jet',
            name: 'Private Jet',
            subtitle: 'Executive Twin-Turbine',
            description: 'Sleek white-and-blue business jet built for smoother, faster climbs through dark skies.',
            unlockText: 'Complete 2 Levels or 300 Coins',
            reqLevels: 2,
            reqCoins: 300,
            stats: { speed: 78, handling: 82, fuel: 88 },
            speedMult: 1.12,
            handlingMult: 1.1,
            fuelDrainMult: 0.9,
            ghostResist: 1.08,
            ability: 'Extended Fuel Tanks & Cruise Lift',
            sprite: '/static/assets/ui/plane_private.png',
            flameColor: 0x38bdf8,
        },
        {
            id: 'futuristic_jet',
            name: 'Futuristic Jet',
            subtitle: 'Cyber Interceptor',
            description: 'Glowing electric-blue delta fighter engineered to outrun supersonic storm winds.',
            unlockText: 'Complete 5 Levels or 700 Coins',
            reqLevels: 5,
            reqCoins: 700,
            stats: { speed: 92, handling: 90, fuel: 84 },
            speedMult: 1.24,
            handlingMult: 1.2,
            fuelDrainMult: 0.92,
            ghostResist: 1.18,
            ability: 'Twin Plasma Afterburner Thrust',
            sprite: '/static/assets/ui/plane_futuristic.png',
            flameColor: 0x22d3ee,
        },
        {
            id: 'shadow_aircraft',
            name: 'Shadow Aircraft',
            subtitle: 'Stealth Ghost-Escape Jet',
            description: 'Experimental obsidian-and-crimson stealth craft that disrupts The Shadow’s curse.',
            unlockText: 'Complete 8 Levels or 1200 Coins',
            reqLevels: 8,
            reqCoins: 1200,
            stats: { speed: 98, handling: 96, fuel: 92 },
            speedMult: 1.32,
            handlingMult: 1.26,
            fuelDrainMult: 0.85,
            ghostResist: 1.42,
            ability: 'Curse Dampener: Slows Ghost Chase 30%',
            sprite: '/static/assets/ui/plane_shadow.png',
            flameColor: 0xef4444,
        },
    ];

    function getCharacter(id) {
        return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
    }

    function getAircraft(id) {
        return AIRCRAFT.find((a) => a.id === id) || AIRCRAFT[0];
    }

    function buildOldPlane(model) {
        const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.35, roughness: 0.35 });
        const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 });
        const woodMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });
        const canopyMat = new THREE.MeshStandardMaterial({
            color: 0x7dd3fc,
            metalness: 0.8,
            roughness: 0.12,
            transparent: true,
            opacity: 0.82,
        });

        const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.32, 3.2, 14), silverMat);
        fuselage.rotation.x = Math.PI / 2;
        fuselage.position.z = -0.1;
        fuselage.castShadow = true;
        model.add(fuselage);

        const noseCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.42, 0.9, 14), redMat);
        noseCowl.rotation.x = Math.PI / 2;
        noseCowl.position.z = -1.85;
        model.add(noseCowl);

        // Spinning vintage propeller
        const propGroup = new THREE.Group();
        propGroup.position.set(0, 0, -2.38);
        const hub = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 10), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7 }));
        hub.rotation.x = -Math.PI / 2;
        propGroup.add(hub);
        const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 0.06), woodMat);
        const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.1, 0.06), woodMat);
        propGroup.add(blade1);
        propGroup.add(blade2);
        model.add(propGroup);
        model.userData.propeller = propGroup;

        // Straight rounded vintage wings
        const wing = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.14, 1.15), redMat);
        wing.position.set(0, -0.05, -0.5);
        wing.castShadow = true;
        model.add(wing);

        // White wing stripe roundels
        [-1.65, 1.65].forEach((sx) => {
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 1.18), silverMat);
            stripe.position.set(sx, -0.05, -0.5);
            model.add(stripe);
            const disc = new THREE.Mesh(
                new THREE.CylinderGeometry(0.32, 0.32, 0.18, 14),
                new THREE.MeshBasicMaterial({ color: 0x1d4ed8 })
            );
            disc.position.set(sx, -0.04, -0.5);
            model.add(disc);
        });

        // Glass cockpit bubble
        const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), canopyMat);
        bubble.scale.set(0.9, 0.85, 1.6);
        bubble.position.set(0, 0.42, -0.2);
        model.add(bubble);

        // Tailplane & vertical red fin
        const hTail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.68), redMat);
        hTail.position.set(0, 0.08, 1.35);
        model.add(hTail);
        const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.78), redMat);
        vTail.position.set(0, 0.52, 1.35);
        model.add(vTail);

        // Vintage twin exhaust glow tips
        return createRearFlames(model, [-0.52, 0.52], -0.1, 1.55, 0xfbbf24);
    }

    function buildPrivateJet(model) {
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.22 });
        const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.6, roughness: 0.25 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 });
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 });

        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 3.4, 16), whiteMat);
        body.rotation.x = Math.PI / 2;
        body.castShadow = true;
        model.add(body);

        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 16), whiteMat);
        nose.rotation.x = -Math.PI / 2;
        nose.position.z = -2.5;
        model.add(nose);

        // Royal blue underside cheatline
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 3.2), blueMat);
        stripe.position.set(0, -0.22, -0.1);
        model.add(stripe);

        // Cockpit windshield & passenger windows
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.58), glassMat);
        windshield.position.set(0, 0.28, -1.72);
        windshield.rotation.x = 0.45;
        model.add(windshield);

        [-0.46, 0.46].forEach((sx) => {
            for (let i = 0; i < 4; i++) {
                const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.2), glassMat);
                win.position.set(sx, 0.1, -0.9 + i * 0.46);
                model.add(win);
            }
        });

        // Swept executive wings with blue winglets
        [-1, 1].forEach((dir) => {
            const wing = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.11, 1.05), whiteMat);
            wing.position.set(dir * 1.45, -0.12, 0.15);
            wing.rotation.y = -dir * 0.34;
            wing.castShadow = true;
            model.add(wing);

            const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.45), blueMat);
            winglet.position.set(dir * 2.66, 0.16, 0.55);
            winglet.rotation.z = -dir * 0.2;
            model.add(winglet);

            // Rear-mounted twin turbines
            const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 1.1, 12), darkMat);
            pod.rotation.x = Math.PI / 2;
            pod.position.set(dir * 0.72, 0.16, 1.1);
            model.add(pod);
        });

        // Swept T-tail
        const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.85), blueMat);
        vFin.position.set(0, 0.65, 1.55);
        vFin.rotation.x = 0.25;
        model.add(vFin);
        const hTail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 0.55), whiteMat);
        hTail.position.set(0, 1.18, 1.72);
        model.add(hTail);

        return createRearFlames(model, [-0.72, 0.72], 0.16, 1.7, 0x38bdf8);
    }

    function buildFuturisticJet(model) {
        const blueMat = new THREE.MeshStandardMaterial({
            color: 0x1d4ed8,
            metalness: 0.7,
            roughness: 0.2,
            emissive: 0x0c4a6e,
            emissiveIntensity: 0.25,
        });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.6, roughness: 0.22 });
        const glowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
        const canopyMat = new THREE.MeshStandardMaterial({
            color: 0x06b6d4,
            metalness: 0.9,
            roughness: 0.08,
            emissive: 0x0891b2,
            emissiveIntensity: 0.45,
            transparent: true,
            opacity: 0.88,
        });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 });

        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.48, 2.35, 16), whiteMat);
        nose.rotation.x = -Math.PI / 2;
        nose.scale.set(1.18, 1.0, 0.72);
        nose.position.set(0, 0.02, -1.7);
        model.add(nose);

        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.46, 2.45, 16), blueMat);
        torso.rotation.x = Math.PI / 2;
        torso.scale.set(1.25, 1.0, 0.68);
        torso.position.set(0, 0.02, 0.1);
        torso.castShadow = true;
        model.add(torso);

        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), canopyMat);
        canopy.scale.set(0.95, 0.72, 2.25);
        canopy.position.set(0, 0.36, -0.82);
        model.add(canopy);

        const dorsalStrip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 2.4), glowMat);
        dorsalStrip.position.set(0, 0.36, 0.1);
        model.add(dorsalStrip);

        [-1, 1].forEach((dir) => {
            const wing = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 1.6), blueMat);
            wing.position.set(dir * 1.45, 0.0, 0.35);
            wing.rotation.y = -dir * 0.42;
            wing.castShadow = true;
            model.add(wing);

            const edge = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.18), glowMat);
            edge.position.set(dir * 1.7, 0.03, 0.85);
            edge.rotation.y = -dir * 0.42;
            model.add(edge);

            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.95), whiteMat);
            fin.position.set(dir * 0.56, 0.52, 1.0);
            fin.rotation.z = -dir * 0.36;
            model.add(fin);

            const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.6, 12), darkMat);
            pod.rotation.x = Math.PI / 2;
            pod.position.set(dir * 0.78, -0.05, 0.45);
            model.add(pod);
        });

        return createRearFlames(model, [-0.78, 0.78], -0.05, 1.6, 0x22d3ee);
    }

    function buildShadowAircraft(model) {
        const obsidianMat = new THREE.MeshStandardMaterial({
            color: 0x18181b,
            metalness: 0.85,
            roughness: 0.26,
            emissive: 0x1e1028,
            emissiveIntensity: 0.35,
        });
        const redGlow = new THREE.MeshBasicMaterial({ color: 0xff2244 });
        const darkCanopy = new THREE.MeshStandardMaterial({
            color: 0x09090b,
            emissive: 0x991b1b,
            emissiveIntensity: 0.45,
            metalness: 0.95,
            roughness: 0.08,
        });

        // Sharp stealth arrow fuselage
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.6, 4), obsidianMat);
        nose.rotation.x = -Math.PI / 2;
        nose.rotation.z = Math.PI / 4;
        nose.scale.set(1.25, 1.0, 0.48);
        nose.position.set(0, 0.02, -1.65);
        model.add(nose);

        const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.46, 2.5), obsidianMat);
        body.position.set(0, 0.02, 0.3);
        body.castShadow = true;
        model.add(body);

        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), darkCanopy);
        canopy.scale.set(0.95, 0.65, 2.05);
        canopy.position.set(0, 0.34, -0.75);
        model.add(canopy);

        // Glowing crimson core circuit on back
        const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 8, 4), redGlow);
        coreRing.rotation.x = Math.PI / 2;
        coreRing.position.set(0, 0.27, 0.52);
        model.add(coreRing);

        // Stealth swept delta wings + red edge trims
        [-1, 1].forEach((dir) => {
            const wing = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.1, 1.9), obsidianMat);
            wing.position.set(dir * 1.48, -0.02, 0.5);
            wing.rotation.y = -dir * 0.48;
            model.add(wing);

            const trim = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.12), redGlow);
            trim.position.set(dir * 1.38, 0.02, -0.15);
            trim.rotation.y = -dir * 0.48;
            model.add(trim);

            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 1.0), obsidianMat);
            fin.position.set(dir * 0.72, 0.48, 1.08);
            fin.rotation.z = -dir * 0.38;
            model.add(fin);
        });

        return createRearFlames(model, [-0.62, 0.62], -0.02, 1.68, 0xef4444);
    }

    function createRearFlames(model, sides, y, zBase, colorHex) {
        const flames = [];
        sides.forEach((side) => {
            const outerMat = new THREE.MeshBasicMaterial({
                color: colorHex,
                transparent: true,
                opacity: 0.88,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const outer = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.45, 10), outerMat);
            outer.rotation.x = Math.PI / 2;
            outer.position.set(side, y, zBase + 0.68);
            model.add(outer);

            const innerMat = new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.95,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const inner = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.85, 8), innerMat);
            inner.rotation.x = Math.PI / 2;
            inner.position.set(side, y, zBase + 0.4);
            model.add(inner);

            flames.push({ outer, inner, outerMat, baseZ: zBase, baseColor: colorHex });
        });
        return flames;
    }

    function buildAircraftModel(typeId) {
        const model = new THREE.Group();
        let flames = [];
        if (typeId === 'old_plane') flames = buildOldPlane(model);
        else if (typeId === 'private_jet') flames = buildPrivateJet(model);
        else if (typeId === 'shadow_aircraft') flames = buildShadowAircraft(model);
        else flames = buildFuturisticJet(model);
        return { model, flames };
    }

    // Reusable interactive 3D rotatable preview widget (for Character & Aircraft screens)
    function createPreviewStage(canvas, kind) {
        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(canvas.clientWidth || 320, canvas.clientHeight || 260, false);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, (canvas.clientWidth || 320) / (canvas.clientHeight || 260), 0.1, 60);
        camera.position.set(0, kind === 'character' ? 1.55 : 2.1, kind === 'character' ? 5.1 : 6.2);
        camera.lookAt(0, kind === 'character' ? 1.05 : 0.15, 0);

        scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e1b4b, 1.15));
        const key = new THREE.DirectionalLight(0xffffff, 1.25);
        key.position.set(4, 7, 6);
        scene.add(key);
        const rim = new THREE.DirectionalLight(0xa855f7, 0.75);
        rim.position.set(-5, 3, -4);
        scene.add(rim);

        // Glowing pedestal disc
        const ped = new THREE.Mesh(
            new THREE.CylinderGeometry(1.75, 2.05, 0.22, 32),
            new THREE.MeshStandardMaterial({
                color: 0x1e1b4b,
                metalness: 0.75,
                roughness: 0.25,
                emissive: 0x4c1d95,
                emissiveIntensity: 0.35,
            })
        );
        ped.position.y = kind === 'character' ? -0.15 : -0.95;
        scene.add(ped);

        const pedRing = new THREE.Mesh(
            new THREE.TorusGeometry(1.78, 0.055, 8, 40),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        pedRing.rotation.x = Math.PI / 2;
        pedRing.position.y = kind === 'character' ? -0.02 : -0.82;
        scene.add(pedRing);

        const holder = new THREE.Group();
        scene.add(holder);

        let rotY = 0.45;
        let dragging = false;
        let lastX = 0;
        let activeProp = null;
        let raf = null;
        let active = true;
        const texLoader = new THREE.TextureLoader();

        function startDrag(e) {
            dragging = true;
            lastX = e.touches ? e.touches[0].clientX : e.clientX;
        }
        function moveDrag(e) {
            if (!dragging) return;
            const x = e.touches ? e.touches[0].clientX : e.clientX;
            rotY += (x - lastX) * 0.015;
            lastX = x;
        }
        function endDrag() { dragging = false; }

        canvas.addEventListener('mousedown', startDrag);
        canvas.addEventListener('touchstart', startDrag, { passive: true });
        window.addEventListener('mousemove', moveDrag);
        window.addEventListener('touchmove', moveDrag, { passive: true });
        window.addEventListener('mouseup', endDrag);
        window.addEventListener('touchend', endDrag);

        function clearHolder() {
            while (holder.children.length > 0) holder.remove(holder.children[0]);
            activeProp = null;
        }

        function showCharacter(charId) {
            clearHolder();
            const ch = getCharacter(charId);
            pedRing.material.color.set(ch.color);

            // Real 3D textured character display on illuminated double-sided 3D figure plane + halo aura
            const tex = texLoader.load(ch.sprite);
            const plane = new THREE.Mesh(
                new THREE.PlaneGeometry(1.75, 2.75),
                new THREE.MeshBasicMaterial({
                    map: tex,
                    transparent: true,
                    alphaTest: 0.08,
                    side: THREE.DoubleSide,
                })
            );
            plane.position.y = 1.38;
            holder.add(plane);

            // Subtle 3D halo aura floating behind character
            const aura = new THREE.Mesh(
                new THREE.TorusGeometry(1.15, 0.04, 8, 32),
                new THREE.MeshBasicMaterial({ color: ch.color, transparent: true, opacity: 0.5 })
            );
            aura.position.set(0, 1.5, -0.25);
            holder.add(aura);
        }

        function showAircraft(typeId) {
            clearHolder();
            const meta = getAircraft(typeId);
            pedRing.material.color.setHex(meta.flameColor);
            const built = buildAircraftModel(typeId);
            built.model.scale.set(0.95, 0.95, 0.95);
            holder.add(built.model);
            activeProp = built.model.userData.propeller || null;
        }

        function resize() {
            const w = canvas.clientWidth || 320;
            const h = canvas.clientHeight || 260;
            if (canvas.width !== w || canvas.height !== h) {
                renderer.setSize(w, h, false);
                camera.aspect = w / h;
                camera.updateProjectionMatrix();
            }
        }

        function tick() {
            if (!active) return;
            raf = requestAnimationFrame(tick);
            resize();
            if (!dragging) rotY += 0.0085;
            holder.rotation.y = rotY;
            holder.position.y = Math.sin(performance.now() * 0.0025) * 0.08;
            if (activeProp) activeProp.rotation.z += 0.38;
            renderer.render(scene, camera);
        }
        tick();

        return {
            showCharacter,
            showAircraft,
            setActive(val) {
                active = val;
                if (val) tick();
                else if (raf) cancelAnimationFrame(raf);
            },
        };
    }

    return {
        CHARACTERS,
        AIRCRAFT,
        getCharacter,
        getAircraft,
        buildAircraftModel,
        createPreviewStage,
    };
})();
