// AeroGuard Coins & Flying Rings Manager
window.AeroCoins = (function () {
    let coins = [];
    let rings = [];
    let coinGeom = null;
    let coinMat = null;
    let coinRimMat = null;

    function initAssets() {
        if (coinGeom) return;
        coinGeom = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 16);
        coinGeom.rotateX(Math.PI / 2);
        coinMat = new THREE.MeshStandardMaterial({
            color: 0xffd43b,
            metalness: 0.85,
            roughness: 0.18,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.35,
        });
        coinRimMat = new THREE.MeshBasicMaterial({
            color: 0xfff3bf,
            transparent: true,
            opacity: 0.42,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
    }

    function createCoinMesh(x, y, z) {
        initAssets();
        const g = new THREE.Group();
        const mesh = new THREE.Mesh(coinGeom, coinMat);
        g.add(mesh);
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.78, 16), coinRimMat);
        g.add(halo);
        g.position.set(x, y, z);
        return g;
    }

    function spawnPattern(scene, zStart) {
        const pattern = Math.floor(Math.random() * 4);
        const laneX = (Math.random() - 0.5) * 12;
        const baseY = -1.5 + Math.random() * 4.2;

        if (pattern === 0) {
            // Straight line of 5 coins
            for (let i = 0; i < 5; i++) {
                const mesh = createCoinMesh(laneX, baseY, zStart - i * 4.5);
                scene.add(mesh);
                coins.push({ mesh, phase: i * 0.45, collected: false });
            }
        } else if (pattern === 1) {
            // Gentle climbing arc
            for (let i = 0; i < 6; i++) {
                const t = (i / 5) * Math.PI;
                const mesh = createCoinMesh(laneX * 0.7, baseY * 0.5 + Math.sin(t) * 2.4, zStart - i * 4.2);
                scene.add(mesh);
                coins.push({ mesh, phase: i * 0.4, collected: false });
            }
        } else if (pattern === 2) {
            // Horizontal wave
            for (let i = 0; i < 6; i++) {
                const x = Math.max(-7.8, Math.min(7.8, laneX * 0.5 + Math.sin(i * 0.9) * 3.2));
                const mesh = createCoinMesh(x, baseY, zStart - i * 4.4);
                scene.add(mesh);
                coins.push({ mesh, phase: i * 0.35, collected: false });
            }
        } else {
            // Diamond cluster
            const offsets = [
                [0, 0],
                [-1.6, 1.1],
                [1.6, 1.1],
                [-1.6, -1.1],
                [1.6, -1.1],
                [0, 2.0],
            ];
            offsets.forEach(([ox, oy], idx) => {
                const x = Math.max(-7.8, Math.min(7.8, laneX + ox));
                const y = Math.max(-2.6, Math.min(4.2, baseY + oy));
                const mesh = createCoinMesh(x, y, zStart - idx * 0.6);
                scene.add(mesh);
                coins.push({ mesh, phase: idx * 0.5, collected: false });
            });
        }
    }

    function spawnRing(scene, zPos, colorHex) {
        const x = (Math.random() - 0.5) * 10.5;
        const y = -0.8 + Math.random() * 3.5;

        const g = new THREE.Group();
        const torus = new THREE.Mesh(
            new THREE.TorusGeometry(2.75, 0.22, 12, 32),
            new THREE.MeshStandardMaterial({
                color: colorHex || '#ffd43b',
                emissive: colorHex || '#f59e0b',
                emissiveIntensity: 0.72,
                metalness: 0.7,
                roughness: 0.2,
            })
        );
        g.add(torus);

        const innerGlow = new THREE.Mesh(
            new THREE.TorusGeometry(2.25, 0.08, 8, 28),
            new THREE.MeshBasicMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.68,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        g.add(innerGlow);

        const disc = new THREE.Mesh(
            new THREE.CircleGeometry(2.35, 24),
            new THREE.MeshBasicMaterial({
                color: colorHex || '#ffd43b',
                transparent: true,
                opacity: 0.12,
                side: THREE.DoubleSide,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        g.add(disc);

        g.position.set(x, y, zPos);
        scene.add(g);
        rings.push({ mesh: g, innerGlow, passed: false, zPrev: zPos, phase: Math.random() * 6 });

        // Lead-in bonus coin inside ring
        const bonusCoin = createCoinMesh(x, y, zPos);
        scene.add(bonusCoin);
        coins.push({ mesh: bonusCoin, phase: 0, collected: false });
    }

    function update(scene, dt, speed, aircraftPos, hasMagnet, onCoin, onRing) {
        const time = performance.now() * 0.003;

        for (let i = coins.length - 1; i >= 0; i--) {
            const c = coins[i];
            c.mesh.position.z += speed * dt;
            c.mesh.rotation.y += dt * 3.8;
            c.mesh.position.y += Math.sin(time + c.phase) * dt * 0.35;

            const dx = aircraftPos.x - c.mesh.position.x;
            const dy = aircraftPos.y - c.mesh.position.y;
            const dz = aircraftPos.z - c.mesh.position.z;
            const distSq = dx * dx + dy * dy + dz * dz;

            if (hasMagnet && distSq < 150) {
                const pull = Math.min(1, dt * 11);
                c.mesh.position.x += dx * pull;
                c.mesh.position.y += dy * pull;
                c.mesh.position.z += dz * pull;
            }

            if (distSq < 4.4) {
                onCoin(c.mesh.position.clone());
                scene.remove(c.mesh);
                coins.splice(i, 1);
                continue;
            }

            if (c.mesh.position.z > 18) {
                scene.remove(c.mesh);
                coins.splice(i, 1);
            }
        }

        for (let i = rings.length - 1; i >= 0; i--) {
            const r = rings[i];
            r.zPrev = r.mesh.position.z;
            r.mesh.position.z += speed * dt;
            r.innerGlow.rotation.z += dt * 2.2;
            const pulse = 1 + Math.sin(time * 2 + r.phase) * 0.035;
            r.mesh.scale.set(pulse, pulse, 1);

            if (!r.passed && r.zPrev <= aircraftPos.z + 0.8 && r.mesh.position.z >= aircraftPos.z - 0.8) {
                const dx = aircraftPos.x - r.mesh.position.x;
                const dy = aircraftPos.y - r.mesh.position.y;
                if (dx * dx + dy * dy < 11.2) {
                    r.passed = true;
                    onRing(r.mesh.position.clone());
                    scene.remove(r.mesh);
                    rings.splice(i, 1);
                    continue;
                }
            }

            if (r.mesh.position.z > 20) {
                scene.remove(r.mesh);
                rings.splice(i, 1);
            }
        }
    }

    function clear(scene) {
        coins.forEach((c) => scene.remove(c.mesh));
        rings.forEach((r) => scene.remove(r.mesh));
        coins = [];
        rings = [];
    }

    return {
        spawnPattern,
        spawnRing,
        update,
        clear,
    };
})();
