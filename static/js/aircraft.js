// AeroGuard Detailed Procedural 3D Futuristic Aircraft
window.AeroAircraft = (function () {
    const BOUNDS = { x: 9.2, yMin: -3.9, yMax: 5.0 };

    function create(scene) {
        const group = new THREE.Group();
        const model = new THREE.Group();
        group.add(model);

        let flames = [];
        let activeType = 'old_plane';
        let activeProp = null;
        let isInvisible = false;

        // Build selected 3D aircraft model (default Old Escape Plane or Futuristic Jet)
        function setAircraftType(typeId) {
            activeType = typeId || 'old_plane';
            while (model.children.length > 0) model.remove(model.children[0]);
            if (window.AeroHangar && window.AeroHangar.buildAircraftModel) {
                const built = window.AeroHangar.buildAircraftModel(activeType);
                model.add(built.model);
                flames = built.flames || [];
                activeProp = built.model.userData.propeller || null;
            }
            model.add(engineLight);
        }

        function setInvisible(val) {
            isInvisible = !!val;
            model.traverse((obj) => {
                if (obj.isMesh && obj.material && obj.material !== shieldMesh.material && obj.material !== shieldCore.material) {
                    if (val) {
                        if (obj.userData.origOpacity === undefined) {
                            obj.userData.origOpacity = obj.material.opacity !== undefined ? obj.material.opacity : 1;
                            obj.userData.origTrans = !!obj.material.transparent;
                        }
                        obj.material.transparent = true;
                        obj.material.opacity = 0.34;
                    } else if (obj.userData.origOpacity !== undefined) {
                        obj.material.opacity = obj.userData.origOpacity;
                        obj.material.transparent = obj.userData.origTrans;
                    }
                }
            });
        }

        // Engine glow light
        const engineLight = new THREE.PointLight(0x38bdf8, 1.4, 9);
        engineLight.position.set(0, 0, 2.1);
        setAircraftType('old_plane');

        // Shield energy dome
        const shieldMesh = new THREE.Mesh(
            new THREE.IcosahedronGeometry(2.35, 1),
            new THREE.MeshBasicMaterial({
                color: 0x38bdf8,
                wireframe: true,
                transparent: true,
                opacity: 0.48,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        shieldMesh.visible = false;
        group.add(shieldMesh);

        const shieldCore = new THREE.Mesh(
            new THREE.SphereGeometry(2.28, 18, 14),
            new THREE.MeshBasicMaterial({
                color: 0x0ea5e9,
                transparent: true,
                opacity: 0.14,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        shieldCore.visible = false;
        group.add(shieldCore);

        // Magnet aura rings
        const magnetRing = new THREE.Mesh(
            new THREE.TorusGeometry(2.05, 0.07, 8, 28),
            new THREE.MeshBasicMaterial({
                color: 0xfbbf24,
                transparent: true,
                opacity: 0.72,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            })
        );
        magnetRing.rotation.x = Math.PI / 2;
        magnetRing.visible = false;
        group.add(magnetRing);

        // Soft radial glow sprite texture so exhaust trail is silky-smooth, never boxy squares
        const glowCanvas = document.createElement('canvas');
        glowCanvas.width = 64;
        glowCanvas.height = 64;
        const gCtx = glowCanvas.getContext('2d');
        const grad = gCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.35, 'rgba(125,211,252,0.8)');
        grad.addColorStop(1, 'rgba(56,189,248,0)');
        gCtx.fillStyle = grad;
        gCtx.fillRect(0, 0, 64, 64);
        const glowTex = new THREE.CanvasTexture(glowCanvas);

        // Exhaust trail particles
        const trailCount = 32;
        const trailPositions = new Float32Array(trailCount * 3);
        const trailGeom = new THREE.BufferGeometry();
        trailGeom.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
        const trailMat = new THREE.PointsMaterial({
            color: 0x7dd3fc,
            map: glowTex,
            size: 0.95,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const trailPoints = new THREE.Points(trailGeom, trailMat);
        scene.add(trailPoints);

        const trailHistory = [];
        for (let i = 0; i < trailCount; i++) {
            trailHistory.push({ x: 0, y: 0, z: 1.8 + i * 0.4 });
        }

        group.position.set(0, 0.5, 0);
        scene.add(group);

        const state = {
            vx: 0,
            vy: 0,
            roll: 0,
            pitch: 0,
            invulnTimer: 0,
            bobTime: 0,
        };

        function reset() {
            group.position.set(0, 0.5, 0);
            group.visible = true;
            model.rotation.set(0, 0, 0);
            state.vx = 0;
            state.vy = 0;
            state.roll = 0;
            state.pitch = 0;
            state.invulnTimer = 0;
            for (let i = 0; i < trailCount; i++) {
                trailHistory[i] = { x: 0, y: 0.5, z: 1.8 + i * 0.4 };
            }
        }

        function update(dt, inputX, inputY, windX, speed, isBoosting, hasShield, hasMagnet, autopilot) {
            state.bobTime += dt;

            if (autopilot) {
                const tx = Math.sin(state.bobTime * 0.52) * 3.4;
                const ty = -0.35 + Math.cos(state.bobTime * 0.72) * 0.55;
                const dx = tx - group.position.x;
                const dy = ty - group.position.y;
                state.vx += (dx * 1.8 - state.vx) * Math.min(1, dt * 4);
                state.vy += (dy * 1.8 - state.vy) * Math.min(1, dt * 4);
            } else {
                const responsiveness = isBoosting ? 18 : 15;
                const moveSpeedX = isBoosting ? 16.5 : 14.0;
                const moveSpeedY = isBoosting ? 13.0 : 11.2;
                const targetVx = inputX * moveSpeedX + windX;
                const targetVy = inputY * moveSpeedY;
                state.vx += (targetVx - state.vx) * Math.min(1, dt * responsiveness);
                state.vy += (targetVy - state.vy) * Math.min(1, dt * responsiveness);
            }

            group.position.x += state.vx * dt;
            group.position.y += state.vy * dt;

            // Clamp smoothly to flight corridor
            if (group.position.x > BOUNDS.x) {
                group.position.x = BOUNDS.x;
                state.vx = Math.min(0, state.vx);
            } else if (group.position.x < -BOUNDS.x) {
                group.position.x = -BOUNDS.x;
                state.vx = Math.max(0, state.vx);
            }
            if (group.position.y > BOUNDS.yMax) {
                group.position.y = BOUNDS.yMax;
                state.vy = Math.min(0, state.vy);
            } else if (group.position.y < BOUNDS.yMin) {
                group.position.y = BOUNDS.yMin;
                state.vy = Math.max(0, state.vy);
            }

            // Realistic banking roll & pitch
            const targetRoll = Math.max(-0.72, Math.min(0.72, -state.vx * 0.048));
            const targetPitch = Math.max(-0.42, Math.min(0.45, state.vy * 0.036));
            state.roll += (targetRoll - state.roll) * Math.min(1, dt * 10);
            state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 10);

            const idleBob = Math.sin(state.bobTime * 3.8) * 0.055;
            model.position.y = idleBob;
            model.rotation.z = state.roll;
            model.rotation.x = state.pitch;
            model.rotation.y = state.roll * 0.14;

            // Spin vintage propeller when flying Old Escape Plane
            if (activeProp) activeProp.rotation.z += dt * (isBoosting ? 42 : 26);

            // Animate thruster flames
            const flicker = 0.85 + Math.random() * 0.35;
            const flameLen = (isBoosting ? 1.85 : 1.0) * flicker;
            flames.forEach((f) => {
                const col = isBoosting ? 0xf97316 : (f.baseColor || 0x38bdf8);
                f.outer.scale.set(isBoosting ? 1.25 : 1.0, flameLen, isBoosting ? 1.25 : 1.0);
                f.inner.scale.set(1.0, flameLen * 0.9, 1.0);
                const bz = f.baseZ !== undefined ? f.baseZ : 1.45;
                f.outer.position.z = bz + 0.72 * flameLen;
                f.inner.position.z = bz + 0.42 * flameLen;
                f.outerMat.color.setHex(col);
            });
            engineLight.color.setHex(isBoosting ? 0xf97316 : (flames[0] ? flames[0].baseColor : 0x38bdf8));
            engineLight.intensity = isBoosting ? 3.2 : 1.4 + Math.sin(state.bobTime * 18) * 0.2;

            // Shield visuals
            shieldMesh.visible = hasShield;
            shieldCore.visible = hasShield;
            if (hasShield) {
                shieldMesh.rotation.y += dt * 1.4;
                shieldMesh.rotation.x += dt * 0.7;
                const s = 1 + Math.sin(state.bobTime * 8) * 0.04;
                shieldMesh.scale.set(s, s, s);
            }

            // Magnet aura visuals
            magnetRing.visible = hasMagnet;
            if (hasMagnet) {
                magnetRing.rotation.z += dt * 4.5;
                const pulse = 0.85 + Math.sin(state.bobTime * 9) * 0.22;
                magnetRing.scale.set(pulse, pulse, pulse);
            }

            // Invulnerability blink after shield break
            if (state.invulnTimer > 0) {
                state.invulnTimer -= dt;
                model.visible = Math.floor(state.invulnTimer * 18) % 2 === 0;
            } else {
                model.visible = true;
            }

            // Update exhaust trail particles
            trailMat.color.setHex(isBoosting ? 0xfdba74 : 0x7dd3fc);
            trailMat.size = isBoosting ? 1.45 : 0.92;
            for (let i = trailCount - 1; i > 0; i--) {
                const prev = trailHistory[i - 1];
                trailHistory[i].x = prev.x;
                trailHistory[i].y = prev.y;
                trailHistory[i].z = prev.z + speed * dt * 0.28;
            }
            const sideShift = (Math.random() > 0.5 ? 0.78 : -0.78);
            trailHistory[0] = {
                x: group.position.x + Math.cos(state.roll) * sideShift,
                y: group.position.y + idleBob + Math.sin(state.roll) * sideShift * 0.5,
                z: group.position.z + 1.85,
            };
            const arr = trailGeom.attributes.position.array;
            for (let i = 0; i < trailCount; i++) {
                arr[i * 3] = trailHistory[i].x;
                arr[i * 3 + 1] = trailHistory[i].y;
                arr[i * 3 + 2] = trailHistory[i].z;
            }
            trailGeom.attributes.position.needsUpdate = true;
        }

        return {
            group,
            BOUNDS,
            reset,
            update,
            setAircraftType,
            setInvisible,
            isInvisible: () => isInvisible,
            setInvulnerable(sec) {
                state.invulnTimer = sec;
            },
            isInvulnerable() {
                return state.invulnTimer > 0;
            },
            getPosition() {
                return group.position;
            },
        };
    }

    return { create };
})();
