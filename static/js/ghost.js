// AeroGuard: Ghost Escape — "The Shadow" 3D Chasing Ghost Entity
window.AeroGhost = (function () {
    let group = null;
    let spriteMesh = null;
    let cloakMesh = null;
    let auraLight = null;
    let freezeCage = null;
    let smokePoints = null;
    let smokeVel = [];

    let distance = 74; // 0 = caught (BAD ENDING), 100 = far behind
    let freezeTimer = 0;
    let warnCooldown = 0;
    let breathCooldown = 3.5;
    let lungeTimer = 0;
    let bobTime = 0;

    function create(scene) {
        group = new THREE.Group();

        // Real glowing transparent texture from the uploaded ghost artwork
        const texLoader = new THREE.TextureLoader();
        const ghostTex = texLoader.load('/static/assets/textures/ghost_shadow.png');

        spriteMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(3.4, 4.6),
            new THREE.MeshBasicMaterial({
                map: ghostTex,
                transparent: true,
                opacity: 0.72,
                alphaTest: 0.05,
                side: THREE.DoubleSide,
                depthWrite: false,
            })
        );
        spriteMesh.position.y = 0.2;
        group.add(spriteMesh);

        // Volumetric 3D dark-violet hooded shadow shell behind sprite for real 3D depth
        cloakMesh = new THREE.Mesh(
            new THREE.ConeGeometry(1.5, 3.8, 10, 1, true),
            new THREE.MeshStandardMaterial({
                color: 0x1e1040,
                emissive: 0x581c87,
                emissiveIntensity: 0.45,
                transparent: true,
                opacity: 0.3,
                side: THREE.DoubleSide,
                depthWrite: false,
            })
        );
        cloakMesh.position.set(0, -0.25, -0.45);
        group.add(cloakMesh);

        // Glowing ominous purple point light trailing The Shadow
        auraLight = new THREE.PointLight(0xa855f7, 2.0, 14);
        auraLight.position.set(0, 0.6, 1.0);
        group.add(auraLight);

        // Frost cage shown when Ghost Freeze power-up hits The Shadow!
        freezeCage = new THREE.Mesh(
            new THREE.OctahedronGeometry(2.4, 0),
            new THREE.MeshBasicMaterial({
                color: 0x67e8f9,
                wireframe: true,
                transparent: true,
                opacity: 0.72,
                blending: THREE.AdditiveBlending,
            })
        );
        freezeCage.visible = false;
        group.add(freezeCage);

        // Swirling purple ectoplasm smoke particles
        const count = 42;
        const pos = new Float32Array(count * 3);
        smokeVel = [];
        for (let i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 3.8;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 4.4;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 2.0;
            smokeVel.push({
                vx: (Math.random() - 0.5) * 1.4,
                vy: 1.2 + Math.random() * 1.6,
                vz: (Math.random() - 0.5) * 1.2,
            });
        }
        const sGeom = new THREE.BufferGeometry();
        sGeom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const sCanvas = document.createElement('canvas');
        sCanvas.width = 32;
        sCanvas.height = 32;
        const sc = sCanvas.getContext('2d');
        const sg = sc.createRadialGradient(16, 16, 1, 16, 16, 15);
        sg.addColorStop(0, 'rgba(192,132,252,0.95)');
        sg.addColorStop(0.5, 'rgba(126,34,206,0.55)');
        sg.addColorStop(1, 'rgba(88,28,135,0)');
        sc.fillStyle = sg;
        sc.fillRect(0, 0, 32, 32);

        smokePoints = new THREE.Points(
            sGeom,
            new THREE.PointsMaterial({
                map: new THREE.CanvasTexture(sCanvas),
                size: 1.85,
                transparent: true,
                opacity: 0.72,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        group.add(smokePoints);

        group.position.set(0, 2.2, 6.5);
        group.visible = false;
        scene.add(group);
    }

    function reset(startDist = 74) {
        distance = startDist;
        freezeTimer = 0;
        warnCooldown = 0;
        breathCooldown = 4.0;
        lungeTimer = 0;
        bobTime = 0;
        if (group) {
            group.position.set(0, 2.2, 6.5);
            group.scale.set(1, 1, 1);
            freezeCage.visible = false;
        }
    }

    function pushBack(amount) {
        distance = Math.min(100, distance + amount);
    }

    function pullCloser(amount) {
        if (freezeTimer > 0) return;
        distance = Math.max(0, distance - amount);
        lungeTimer = 0.65;
    }

    function freeze(seconds) {
        freezeTimer = Math.max(freezeTimer, seconds);
    }

    function update(dt, playing, aircraftPos, opts, onCatch, onWarn) {
        if (!group) return { distance, frozen: false, danger: false };
        bobTime += dt;

        if (!playing) {
            // Subtle eerie background silhouette far BEHIND the aircraft & home-screen UI
            group.visible = opts.showOnMenu || false;
            const hoverX = Math.sin(bobTime * 0.48) * 5.2;
            const hoverY = 0.85 + Math.cos(bobTime * 0.72) * 0.55;
            group.position.set(hoverX, hoverY, -14.5);
            group.scale.set(0.95, 0.95, 0.95);
            spriteMesh.material.opacity = 0.62;
            cloakMesh.material.opacity = 0.24;
            cloakMesh.rotation.y += dt * 0.9;
            spriteMesh.rotation.z = Math.sin(bobTime * 1.6) * 0.05;
            return { distance, frozen: false, danger: false };
        }

        group.visible = true;
        // Restore crisp gameplay visibility while keeping aircraft & forward view clear
        spriteMesh.material.opacity = freezeTimer > 0 ? 0.82 : 0.74;
        cloakMesh.material.opacity = 0.28;

        if (freezeTimer > 0) {
            freezeTimer = Math.max(0, freezeTimer - dt);
            freezeCage.visible = true;
            freezeCage.rotation.y += dt * 1.4;
            spriteMesh.material.color.setHex(0x67e8f9);
            auraLight.color.setHex(0x22d3ee);
            // Player gains safe distance while Shadow is frozen!
            distance = Math.min(100, distance + dt * 5.2);
        } else {
            freezeCage.visible = false;
            spriteMesh.material.color.setHex(0xffffff);
            auraLight.color.setHex(0xa855f7);

            // Calculate dynamic chase rate
            const levelPressure = 1.65 + (opts.levelId || 1) * 0.28;
            const fuelPenalty = opts.fuel < 28 ? 2.4 : 0;
            const ghostResist = opts.ghostResist || 1.0;

            if (opts.isInvisible) {
                // Loses target lock! Drifts away safely
                distance = Math.min(100, distance + dt * 9.5);
            } else if (opts.isBoosting) {
                // Speed boost pulls away fast!
                distance = Math.min(100, distance + dt * 11.5);
            } else {
                const netApproach = (levelPressure + fuelPenalty) / ghostResist;
                distance = Math.max(0, distance - netApproach * dt);
            }
        }

        // Keep The Shadow chasing BEHIND/OFF-CENTER of the player's aircraft
        // so it NEVER blocks the forward view, HUD, or covers the entire screen!
        const norm = distance / 100; // 0 = catching up behind tail, 1 = far behind
        const sideOffset = (aircraftPos.x >= 0 ? -1 : 1) * (1.55 + norm * 2.1);
        const targetX = aircraftPos.x * 0.58 + sideOffset + Math.sin(bobTime * 1.8) * 0.65;
        const targetY = aircraftPos.y + 0.55 + Math.cos(bobTime * 2.5) * 0.38 + norm * 0.45;
        // Always stay behind aircraft (z > 0), never right in front of the camera lens (cam z ~ 10.6)
        const targetZ = aircraftPos.z + (1.75 + norm * 2.15);

        group.position.x += (targetX - group.position.x) * Math.min(1, dt * (lungeTimer > 0 ? 9.5 : 3.8));
        group.position.y += (targetY - group.position.y) * Math.min(1, dt * 3.8);
        group.position.z += (targetZ - group.position.z) * Math.min(1, dt * 4.5);

        if (lungeTimer > 0) lungeTimer -= dt;

        // Compact menacing chase scale that grows noticeably only when very close
        const scale = 0.34 + (1 - norm) * 0.28 + (lungeTimer > 0 ? 0.14 : 0);
        group.scale.set(scale, scale, scale);
        cloakMesh.rotation.y += dt * 1.6;
        spriteMesh.rotation.z = Math.sin(bobTime * 2.8) * 0.06;

        // Ectoplasm particle drift
        const arr = smokePoints.geometry.attributes.position.array;
        for (let i = 0; i < smokeVel.length; i++) {
            const ix = i * 3;
            arr[ix] += smokeVel[i].vx * dt;
            arr[ix + 1] += smokeVel[i].vy * dt;
            arr[ix + 2] += smokeVel[i].vz * dt;
            if (arr[ix + 1] > 3.4) {
                arr[ix + 1] = -2.6;
                arr[ix] = (Math.random() - 0.5) * 3.6;
            }
        }
        smokePoints.geometry.attributes.position.needsUpdate = true;

        // Eerie audio cues
        const danger = distance < 30;
        warnCooldown -= dt;
        breathCooldown -= dt;
        if (danger && warnCooldown <= 0 && freezeTimer <= 0) {
            warnCooldown = 3.2;
            if (onWarn) onWarn();
        }
        if (breathCooldown <= 0 && freezeTimer <= 0) {
            breathCooldown = danger ? 4.5 : 10.5;
            if (window.AeroAudio && window.AeroAudio.playGhostBreath) {
                window.AeroAudio.playGhostBreath();
            }
        }

        if (distance <= 0 && freezeTimer <= 0) {
            if (onCatch) onCatch();
        }

        return { distance, frozen: freezeTimer > 0, danger };
    }

    return {
        create,
        reset,
        pushBack,
        pullCloser,
        freeze,
        update,
        getDistance: () => distance,
        isFrozen: () => freezeTimer > 0,
    };
})();
