// AeroGuard Fuel Cans, 5 Power-Ups, and Rescue Birds/Targets
window.AeroPickups = (function () {
    let items = [];

    const POWERUP_COLORS = {
        fuel: { color: 0xef4444, glow: 0xfca5a5, label: 'FUEL' },
        shield: { color: 0x38bdf8, glow: 0x7dd3fc, label: 'SHIELD' },
        magnet: { color: 0xfbbf24, glow: 0xfef08a, label: 'MAGNET' },
        boost: { color: 0xf97316, glow: 0xfdba74, label: 'SPEED BOOST' },
        extraFuel: { color: 0x22c55e, glow: 0x86efac, label: 'EXTRA FUEL' },
        slow: { color: 0xa855f7, glow: 0xd8b4fe, label: 'SLOW MOTION' },
        ghostShield: { color: 0xc084fc, glow: 0xf3e8ff, label: 'GHOST SHIELD' },
        invisibility: { color: 0x67e8f9, glow: 0xecfeff, label: 'INVISIBILITY' },
        ghostFreeze: { color: 0x3b82f6, glow: 0xbfdbfe, label: 'GHOST FREEZE' },
    };

    function createFuelMesh(isExtra) {
        const g = new THREE.Group();
        const col = isExtra ? 0x22c55e : 0xef4444;
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(0.95, 1.25, 0.55),
            new THREE.MeshStandardMaterial({
                color: col,
                emissive: col,
                emissiveIntensity: 0.42,
                metalness: 0.45,
                roughness: 0.25,
            })
        );
        g.add(body);

        const cap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.18, 0.28, 10),
            new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.8, roughness: 0.2 })
        );
        cap.position.set(0.22, 0.72, 0);
        g.add(cap);

        const cross = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 0.18, 0.6),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        cross.position.set(0, 0.02, 0);
        g.add(cross);

        if (isExtra) {
            const crossV = new THREE.Mesh(
                new THREE.BoxGeometry(0.18, 0.55, 0.6),
                new THREE.MeshBasicMaterial({ color: 0xffffff })
            );
            crossV.position.set(0, 0.02, 0);
            g.add(crossV);
        }

        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(1.18, 0.08, 8, 24),
            new THREE.MeshBasicMaterial({
                color: col,
                transparent: true,
                opacity: 0.7,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        g.add(halo);
        g.userData.halo = halo;
        return g;
    }

    function createPowerupMesh(kind) {
        if (kind === 'fuel' || kind === 'extraFuel') {
            return createFuelMesh(kind === 'extraFuel');
        }
        const meta = POWERUP_COLORS[kind];
        const g = new THREE.Group();

        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(1.25, 0.09, 8, 28),
            new THREE.MeshBasicMaterial({
                color: meta.color,
                transparent: true,
                opacity: 0.8,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        g.add(halo);
        g.userData.halo = halo;

        const mat = new THREE.MeshStandardMaterial({
            color: meta.color,
            emissive: meta.color,
            emissiveIntensity: 0.65,
            metalness: 0.65,
            roughness: 0.18,
        });

        if (kind === 'shield') {
            const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.76, 0), mat);
            g.add(core);
        } else if (kind === 'magnet') {
            const arch = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.2, 10, 18, Math.PI), mat);
            arch.rotation.z = Math.PI;
            arch.position.y = 0.08;
            g.add(arch);
            const tipMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
            [-0.58, 0.58].forEach((sx) => {
                const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 10), mat);
                leg.position.set(sx, -0.15, 0);
                g.add(leg);
                const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.14, 10), tipMat);
                tip.position.set(sx, -0.4, 0);
                g.add(tip);
            });
        } else if (kind === 'boost') {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.35, 8), mat);
            cone.rotation.z = -Math.PI / 4;
            g.add(cone);
            const tail = new THREE.Mesh(
                new THREE.ConeGeometry(0.32, 0.75, 8),
                new THREE.MeshBasicMaterial({ color: 0xfef08a })
            );
            tail.rotation.z = Math.PI * 0.75;
            tail.position.set(-0.55, -0.55, 0);
            g.add(tail);
        } else if (kind === 'slow') {
            const top = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.72, 12), mat);
            top.rotation.x = Math.PI;
            top.position.y = 0.34;
            g.add(top);
            const bot = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.72, 12), mat);
            bot.position.y = -0.34;
            g.add(bot);
        } else if (kind === 'ghostShield') {
            const ward = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), mat);
            g.add(ward);
            const crossRing = new THREE.Mesh(
                new THREE.TorusGeometry(0.95, 0.08, 8, 24),
                new THREE.MeshBasicMaterial({ color: 0xfde047 })
            );
            crossRing.rotation.x = Math.PI / 2;
            g.add(crossRing);
        } else if (kind === 'invisibility') {
            const diamond = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.78, 0),
                new THREE.MeshStandardMaterial({
                    color: 0xa5f3fc,
                    emissive: 0x22d3ee,
                    emissiveIntensity: 0.7,
                    transparent: true,
                    opacity: 0.68,
                })
            );
            g.add(diamond);
        } else if (kind === 'ghostFreeze') {
            const starA = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.24, 0.24), mat);
            const starB = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.24), mat);
            const starC = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.35), mat);
            g.add(starA, starB, starC);
        }

        return g;
    }

    function createRescueTarget(colorHex) {
        const g = new THREE.Group();

        const birdColor = new THREE.Color(colorHex || '#38bdf8');
        const bodyMat = new THREE.MeshStandardMaterial({
            color: birdColor,
            emissive: birdColor,
            emissiveIntensity: 0.45,
            roughness: 0.28,
            metalness: 0.3,
        });

        const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), bodyMat);
        body.scale.set(0.9, 0.8, 1.65);
        g.add(body);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10), bodyMat);
        head.position.set(0, 0.24, -0.68);
        g.add(head);

        const beak = new THREE.Mesh(
            new THREE.ConeGeometry(0.12, 0.36, 8),
            new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
        );
        beak.rotation.x = -Math.PI / 2;
        beak.position.set(0, 0.22, -1.04);
        g.add(beak);

        // Articulated flapping wings
        const wingGeom = new THREE.BoxGeometry(1.35, 0.08, 0.58);
        const wingMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: birdColor,
            emissiveIntensity: 0.32,
        });
        const leftWingPivot = new THREE.Group();
        leftWingPivot.position.set(-0.35, 0.08, 0);
        const leftWing = new THREE.Mesh(wingGeom, wingMat);
        leftWing.position.set(-0.62, 0, 0);
        leftWingPivot.add(leftWing);
        g.add(leftWingPivot);

        const rightWingPivot = new THREE.Group();
        rightWingPivot.position.set(0.35, 0.08, 0);
        const rightWing = new THREE.Mesh(wingGeom, wingMat);
        rightWing.position.set(0.62, 0, 0);
        rightWingPivot.add(rightWing);
        g.add(rightWingPivot);

        // Bright rescue beacon ring so players spot them effortlessly!
        const beacon = new THREE.Mesh(
            new THREE.TorusGeometry(1.55, 0.09, 8, 28),
            new THREE.MeshBasicMaterial({
                color: 0x34d399,
                transparent: true,
                opacity: 0.88,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        g.add(beacon);

        const beacon2 = new THREE.Mesh(
            new THREE.RingGeometry(1.65, 1.92, 24),
            new THREE.MeshBasicMaterial({
                color: 0xfef08a,
                transparent: true,
                opacity: 0.45,
                side: THREE.DoubleSide,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        g.add(beacon2);

        g.userData.leftWing = leftWingPivot;
        g.userData.rightWing = rightWingPivot;
        g.userData.beacon = beacon;
        g.userData.beacon2 = beacon2;
        return g;
    }

    function spawn(scene, kind, zPos, rescueColor) {
        const x = (Math.random() - 0.5) * 12.5;
        const y = -1.8 + Math.random() * 4.5;
        let mesh;
        if (kind === 'rescue') {
            mesh = createRescueTarget(rescueColor);
        } else {
            mesh = createPowerupMesh(kind);
        }
        mesh.position.set(x, y, zPos);
        scene.add(mesh);
        items.push({
            kind,
            mesh,
            phase: Math.random() * Math.PI * 2,
            baseY: y,
            baseX: x,
        });
    }

    function spawnRandomPowerup(scene, zPos) {
        const pool = ['shield', 'magnet', 'boost', 'extraFuel', 'slow', 'ghostShield', 'invisibility', 'ghostFreeze'];
        const kind = pool[Math.floor(Math.random() * pool.length)];
        spawn(scene, kind, zPos);
    }

    function update(scene, dt, speed, aircraftPos, onCollect) {
        const t = performance.now() * 0.004;
        for (let i = items.length - 1; i >= 0; i--) {
            const it = items[i];
            it.mesh.position.z += speed * dt;
            it.mesh.position.y = it.baseY + Math.sin(t + it.phase) * 0.45;

            if (it.kind === 'rescue') {
                const flap = Math.sin(t * 3.4 + it.phase) * 0.65;
                it.mesh.userData.leftWing.rotation.z = flap;
                it.mesh.userData.rightWing.rotation.z = -flap;
                it.mesh.userData.beacon.rotation.z += dt * 2.4;
                const s = 1 + Math.sin(t * 2.8 + it.phase) * 0.14;
                it.mesh.userData.beacon2.scale.set(s, s, 1);
                it.mesh.position.x = it.baseX + Math.sin(t * 0.7 + it.phase) * 1.4;
            } else {
                it.mesh.rotation.y += dt * 2.2;
                if (it.mesh.userData.halo) {
                    const hs = 1 + Math.sin(t * 2.5 + it.phase) * 0.12;
                    it.mesh.userData.halo.scale.set(hs, hs, hs);
                }
            }

            const dx = aircraftPos.x - it.mesh.position.x;
            const dy = aircraftPos.y - it.mesh.position.y;
            const dz = aircraftPos.z - it.mesh.position.z;
            const hitRadius = it.kind === 'rescue' ? 9.5 : 6.2;

            if (dx * dx + dy * dy + dz * dz < hitRadius) {
                onCollect(it.kind, it.mesh.position.clone());
                scene.remove(it.mesh);
                items.splice(i, 1);
                continue;
            }

            if (it.mesh.position.z > 20) {
                scene.remove(it.mesh);
                items.splice(i, 1);
            }
        }
    }

    function clear(scene) {
        items.forEach((it) => scene.remove(it.mesh));
        items = [];
    }

    return {
        POWERUP_COLORS,
        spawn,
        spawnRandomPowerup,
        update,
        clear,
    };
})();
