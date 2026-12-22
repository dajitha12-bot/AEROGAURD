// AeroGuard: Chapter 2 — "The Lost Signal" Special Gameplay Module
// Signal Fragments, Hidden Clues, Radio Messages, Screen Glitch, Shadow Mirror Aircraft & Reality Shift
window.AeroChapter2 = (function () {
    let fragments = [];
    let clues = [];
    let shadowPlaneGroup = null;
    let shadowProp = null;
    let portalMesh = null;
    let active = false;
    let levelCfg = null;

    let fragTimer = 4.2;
    let clueTimer = 8.5;
    let radioTimer = 4.5;
    let radioIdx = 0;
    let shiftTimer = 9.0;
    let shiftActive = 0;
    let collectedFragments = 0;
    let collectedClues = 0;
    let secretAwarded = false;
    let bobTime = 0;

    function createFragmentMesh() {
        const g = new THREE.Group();
        const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.92, 0),
            new THREE.MeshStandardMaterial({
                color: 0x22d3ee,
                emissive: 0xa855f7,
                emissiveIntensity: 0.9,
                metalness: 0.7,
                roughness: 0.15,
            })
        );
        g.add(core);
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(1.45, 0.09, 8, 28),
            new THREE.MeshBasicMaterial({
                color: 0x22d3ee,
                transparent: true,
                opacity: 0.85,
                blending: THREE.AdditiveBlending,
            })
        );
        g.add(ring);
        g.userData.ring = ring;
        return g;
    }

    function createClueMesh() {
        const g = new THREE.Group();
        const box = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 0.75, 0.75),
            new THREE.MeshStandardMaterial({
                color: 0xfbbf24,
                emissive: 0xf59e0b,
                emissiveIntensity: 0.75,
                metalness: 0.65,
                roughness: 0.25,
            })
        );
        g.add(box);
        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(1.25, 0.08, 8, 24),
            new THREE.MeshBasicMaterial({
                color: 0xfde047,
                transparent: true,
                opacity: 0.75,
                blending: THREE.AdditiveBlending,
            })
        );
        g.add(halo);
        g.userData.ring = halo;
        return g;
    }

    function ensureShadowPlane(scene) {
        if (shadowPlaneGroup) return;
        shadowPlaneGroup = new THREE.Group();
        if (window.AeroHangar && window.AeroHangar.buildAircraftModel) {
            const built = window.AeroHangar.buildAircraftModel('shadow_aircraft');
            built.model.scale.set(0.82, 0.82, 0.82);
            // Make it look like an eerie spectral echo copying the player
            built.model.traverse((obj) => {
                if (obj.isMesh && obj.material) {
                    obj.material = obj.material.clone();
                    obj.material.transparent = true;
                    obj.material.opacity = 0.68;
                }
            });
            shadowPlaneGroup.add(built.model);
            shadowProp = built.model;
        }
        shadowPlaneGroup.visible = false;
        scene.add(shadowPlaneGroup);
    }

    function initLevel(scene, level) {
        clear(scene);
        levelCfg = level;
        active = level && level.chapter === 2;
        collectedFragments = 0;
        collectedClues = 0;
        secretAwarded = false;
        radioIdx = 0;
        fragTimer = 3.8;
        clueTimer = 9.0;
        radioTimer = 3.5;
        shiftTimer = 10.0;
        shiftActive = 0;
        bobTime = 0;

        if (!active) return;

        ensureShadowPlane(scene);
        shadowPlaneGroup.visible = !!level.shadowAircraftActive;
        shadowPlaneGroup.position.set(-4, 1.5, -26);

        // Glowing cyan-purple wormhole portal ahead on Level 16
        if (level.theme === 'brokenStation') {
            portalMesh = new THREE.Group();
            const outer = new THREE.Mesh(
                new THREE.TorusGeometry(22, 1.6, 12, 48),
                new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.78 })
            );
            const inner = new THREE.Mesh(
                new THREE.CircleGeometry(20.5, 42),
                new THREE.MeshBasicMaterial({
                    color: 0x22d3ee,
                    transparent: true,
                    opacity: 0.24,
                    side: THREE.DoubleSide,
                })
            );
            portalMesh.add(outer, inner);
            portalMesh.position.set(0, 8, -175);
            scene.add(portalMesh);
        }
    }

    function update(scene, dt, speed, aircraftPos, skyMesh, cbs) {
        if (!active || !levelCfg) {
            return {
                active: false,
                fragments: 0,
                target: 0,
                clues: 0,
                glitch: false,
            };
        }
        bobTime += dt;

        // Spawn glowing Signal Fragments
        fragTimer -= dt;
        if (fragTimer <= 0 && collectedFragments < (levelCfg.fragmentsTarget || 1) + 2) {
            fragTimer = 6.2 + Math.random() * 2.8;
            const mesh = createFragmentMesh();
            mesh.position.set((Math.random() - 0.5) * 12, -1.5 + Math.random() * 4.2, -142);
            scene.add(mesh);
            fragments.push({ mesh, phase: Math.random() * 6 });
        }

        // Spawn Hidden Flight 404 Clues
        clueTimer -= dt;
        if (clueTimer <= 0 && collectedClues < 1) {
            clueTimer = 14.0;
            const mesh = createClueMesh();
            mesh.position.set((Math.random() - 0.5) * 11, -1.0 + Math.random() * 3.8, -145);
            scene.add(mesh);
            clues.push({ mesh, phase: Math.random() * 6 });
        }

        // Move & collect Signal Fragments
        for (let i = fragments.length - 1; i >= 0; i--) {
            const f = fragments[i];
            f.mesh.position.z += speed * dt;
            f.mesh.rotation.y += dt * 2.6;
            f.mesh.userData.ring.rotation.z -= dt * 3.2;
            const dx = aircraftPos.x - f.mesh.position.x;
            const dy = aircraftPos.y - f.mesh.position.y;
            const dz = aircraftPos.z - f.mesh.position.z;
            if (dx * dx + dy * dy + dz * dz < 8.5) {
                collectedFragments++;
                scene.remove(f.mesh);
                fragments.splice(i, 1);
                if (cbs && cbs.onFragment) {
                    const target = levelCfg.fragmentsTarget || 1;
                    const secretNow = collectedFragments >= target && !secretAwarded;
                    if (secretNow) secretAwarded = true;
                    cbs.onFragment(collectedFragments, target, secretNow);
                }
                continue;
            }
            if (f.mesh.position.z > 20) {
                scene.remove(f.mesh);
                fragments.splice(i, 1);
            }
        }

        // Move & collect Hidden Clues
        for (let i = clues.length - 1; i >= 0; i--) {
            const cl = clues[i];
            cl.mesh.position.z += speed * dt;
            cl.mesh.rotation.y += dt * 2.0;
            const dx = aircraftPos.x - cl.mesh.position.x;
            const dy = aircraftPos.y - cl.mesh.position.y;
            const dz = aircraftPos.z - cl.mesh.position.z;
            if (dx * dx + dy * dy + dz * dz < 8.5) {
                collectedClues++;
                scene.remove(cl.mesh);
                clues.splice(i, 1);
                if (cbs && cbs.onClue) cbs.onClue(levelCfg.clueText || 'Flight 404 Clue Found!');
                continue;
            }
            if (cl.mesh.position.z > 20) {
                scene.remove(cl.mesh);
                clues.splice(i, 1);
            }
        }

        // Shadow Aircraft mirror movement (flies ahead/off-side copying player's exact path!)
        if (shadowPlaneGroup && shadowPlaneGroup.visible) {
            const targetX = -aircraftPos.x * 0.85 + Math.sin(bobTime * 1.4) * 1.6;
            const targetY = aircraftPos.y + 0.65 + Math.cos(bobTime * 1.8) * 0.45;
            shadowPlaneGroup.position.x += (targetX - shadowPlaneGroup.position.x) * Math.min(1, dt * 3.8);
            shadowPlaneGroup.position.y += (targetY - shadowPlaneGroup.position.y) * Math.min(1, dt * 3.8);
            shadowPlaneGroup.position.z = -24 + Math.sin(bobTime * 0.7) * 5.0;
            if (shadowProp) {
                shadowProp.rotation.z = (targetX - shadowPlaneGroup.position.x) * -0.18;
            }
        }

        if (portalMesh) {
            portalMesh.rotation.z += dt * 0.55;
        }

        // Periodic mysterious radio transmissions + brief screen distortion glitch
        radioTimer -= dt;
        let triggerGlitch = false;
        if (radioTimer <= 0 && levelCfg.radioLines && levelCfg.radioLines.length > 0) {
            radioTimer = 11.5 + Math.random() * 4.5;
            const msg = levelCfg.radioLines[radioIdx % levelCfg.radioLines.length];
            radioIdx++;
            if (cbs && cbs.onRadio) cbs.onRadio(msg);
            shiftActive = 0.65;
            triggerGlitch = true;
        }

        // Reality Shift atmospheric pulse
        shiftTimer -= dt;
        if (shiftTimer <= 0) {
            shiftTimer = 14.0 + Math.random() * 5.0;
            shiftActive = 1.1;
            triggerGlitch = true;
        }

        if (shiftActive > 0 && skyMesh) {
            shiftActive = Math.max(0, shiftActive - dt);
            skyMesh.material.uniforms.flash.value = Math.max(skyMesh.material.uniforms.flash.value, shiftActive * 0.28);
        }

        return {
            active: true,
            fragments: collectedFragments,
            target: levelCfg.fragmentsTarget || 1,
            clues: collectedClues,
            glitch: shiftActive > 0.15 || triggerGlitch,
        };
    }

    function clear(scene) {
        fragments.forEach((f) => scene.remove(f.mesh));
        clues.forEach((c) => scene.remove(c.mesh));
        fragments = [];
        clues = [];
        if (portalMesh) {
            scene.remove(portalMesh);
            portalMesh = null;
        }
        if (shadowPlaneGroup) shadowPlaneGroup.visible = false;
    }

    return {
        initLevel,
        update,
        clear,
        getCollectedFragments: () => collectedFragments,
        getTargetFragments: () => (levelCfg ? levelCfg.fragmentsTarget || 1 : 0),
    };
})();
