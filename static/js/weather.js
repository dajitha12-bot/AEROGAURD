// AeroGuard Dynamic 3D Weather System (Rain, Snow, Sandstorm, Embers, Lightning, Wind)
window.AeroWeather = (function () {
    let particles = null;
    let particleType = 'clear';
    let lightningBolts = [];
    let lightningTimer = 3.0;
    let flashIntensity = 0;
    let windCurrent = 0;
    let windTarget = 0;
    let windChangeTimer = 0;
    let baseFogDensity = 0.0046;

    const COUNT = 700;

    function configure(scene, level) {
        clear(scene);
        particleType = level.weather || 'clear';
        baseFogDensity = level.fogDensity || 0.0046;
        windCurrent = 0;
        windTarget = 0;
        windChangeTimer = 1.5;
        lightningTimer = 2.8 + Math.random() * 2.5;
        flashIntensity = 0;

        if (particleType === 'clear') return;

        let color = 0xffffff;
        let size = 0.35;
        let opacity = 0.65;

        if (particleType === 'snow') {
            color = 0xf0f9ff;
            size = 0.42;
            opacity = 0.85;
        } else if (particleType === 'sandstorm') {
            color = 0xfdba74;
            size = 0.58;
            opacity = 0.52;
        } else if (particleType === 'embers') {
            color = 0xff6b2b;
            size = 0.44;
            opacity = 0.92;
        } else if (particleType === 'storm') {
            color = 0xbae6fd;
            size = 0.34;
            opacity = 0.68;
        } else if (particleType === 'cyberRain') {
            color = 0x22d3ee;
            size = 0.32;
            opacity = 0.72;
        } else if (particleType === 'magicSparkle') {
            color = 0xfef08a;
            size = 0.42;
            opacity = 0.85;
        } else if (particleType === 'spaceDust') {
            color = 0xc4b5fd;
            size = 0.34;
            opacity = 0.75;
        } else if (particleType === 'seaSpray' || particleType === 'mist') {
            color = 0xe0f2fe;
            size = 0.55;
            opacity = 0.42;
        }

        const geom = new THREE.BufferGeometry();
        const pos = new Float32Array(COUNT * 3);
        for (let i = 0; i < COUNT; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 65;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 32 + 2;
            pos[i * 3 + 2] = -Math.random() * 140 + 18;
        }
        geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));

        const wCanvas = document.createElement('canvas');
        wCanvas.width = 32;
        wCanvas.height = 32;
        const wCtx = wCanvas.getContext('2d');
        const wGrad = wCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
        wGrad.addColorStop(0, 'rgba(255,255,255,1)');
        wGrad.addColorStop(0.55, 'rgba(255,255,255,0.55)');
        wGrad.addColorStop(1, 'rgba(255,255,255,0)');
        wCtx.fillStyle = wGrad;
        wCtx.fillRect(0, 0, 32, 32);
        const wTex = new THREE.CanvasTexture(wCanvas);

        const mat = new THREE.PointsMaterial({
            color,
            map: wTex,
            size: size * 1.45,
            transparent: true,
            opacity,
            blending:
                particleType === 'embers' || particleType === 'magicSparkle' || particleType === 'cyberRain'
                    ? THREE.AdditiveBlending
                    : THREE.NormalBlending,
            depthWrite: false,
        });

        particles = new THREE.Points(geom, mat);
        scene.add(particles);
    }

    function spawnLightningBolt(scene) {
        const x = (Math.random() - 0.5) * 46;
        const z = -40 - Math.random() * 75;
        const points = [];
        let curX = x;
        let curY = 28;
        points.push(new THREE.Vector3(curX, curY, z));
        for (let i = 0; i < 8; i++) {
            curX += (Math.random() - 0.5) * 3.8;
            curY -= 4.5 + Math.random() * 1.4;
            points.push(new THREE.Vector3(curX, curY, z + (Math.random() - 0.5) * 2));
        }
        const geom = new THREE.BufferGeometry().setFromPoints(points);
        const mat = new THREE.LineBasicMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 1.0,
        });
        const bolt = new THREE.Line(geom, mat);
        scene.add(bolt);
        lightningBolts.push({ mesh: bolt, mat, life: 0.28 });

        flashIntensity = 1.0;
        if (window.AeroAudio) window.AeroAudio.playThunder();
    }

    function update(scene, dt, speed, level, playing) {
        // Dynamic wind gusts
        if (level.windStrength > 0 && playing) {
            windChangeTimer -= dt;
            if (windChangeTimer <= 0) {
                windChangeTimer = 2.6 + Math.random() * 2.8;
                windTarget = (Math.random() * 2 - 1) * level.windStrength;
            }
            windCurrent += (windTarget - windCurrent) * Math.min(1, dt * 1.5);
        } else {
            windCurrent += (0 - windCurrent) * Math.min(1, dt * 2.0);
        }

        // Update particles
        if (particles) {
            const arr = particles.geometry.attributes.position.array;
            const isRain = particleType === 'storm' || particleType === 'cyberRain';
            const isSnow = particleType === 'snow';
            const isSand = particleType === 'sandstorm';
            const isEmber = particleType === 'embers';

            for (let i = 0; i < COUNT; i++) {
                const ix = i * 3;
                let vx = windCurrent * 2.6;
                let vy = 0;
                let vz = speed * 0.9;

                if (isRain) {
                    vy = -38;
                    vx += -5.5;
                    vz = speed * 1.15;
                } else if (isSnow) {
                    vy = -5.5;
                    vx += Math.sin(performance.now() * 0.002 + i) * 2.2;
                } else if (isSand) {
                    vx = -22 - level.windStrength * 2;
                    vy = (Math.random() - 0.5) * 2.5;
                    vz = speed * 0.7;
                } else if (isEmber) {
                    vy = 7.5;
                    vx += Math.sin(performance.now() * 0.003 + i) * 3.0;
                } else if (particleType === 'magicSparkle') {
                    vy = Math.sin(performance.now() * 0.002 + i) * 1.8;
                } else if (particleType === 'spaceDust') {
                    vz = speed * 1.35;
                }

                arr[ix] += vx * dt;
                arr[ix + 1] += vy * dt;
                arr[ix + 2] += vz * dt;

                if (arr[ix + 2] > 18) arr[ix + 2] = -125 - Math.random() * 15;
                if (arr[ix + 1] < -12) arr[ix + 1] = 20 + Math.random() * 8;
                if (arr[ix + 1] > 28) arr[ix + 1] = -8;
                if (arr[ix] < -36) arr[ix] = 36;
                if (arr[ix] > 36) arr[ix] = -36;
            }
            particles.geometry.attributes.position.needsUpdate = true;
        }

        // Dynamic fog pulsing slightly in sandstorm/storm
        if (scene.fog) {
            const pulse =
                particleType === 'sandstorm' || particleType === 'storm'
                    ? 1 + Math.sin(performance.now() * 0.0012) * 0.14
                    : 1;
            scene.fog.density = baseFogDensity * pulse;
        }

        // Lightning bolts in Storm Sky
        if (particleType === 'storm') {
            lightningTimer -= dt;
            if (lightningTimer <= 0) {
                lightningTimer = 3.2 + Math.random() * 4.2;
                spawnLightningBolt(scene);
            }
        }

        for (let i = lightningBolts.length - 1; i >= 0; i--) {
            const b = lightningBolts[i];
            b.life -= dt;
            b.mat.opacity = Math.max(0, b.life / 0.28);
            if (b.life <= 0) {
                scene.remove(b.mesh);
                b.mesh.geometry.dispose();
                b.mat.dispose();
                lightningBolts.splice(i, 1);
            }
        }

        if (flashIntensity > 0) {
            flashIntensity = Math.max(0, flashIntensity - dt * 3.8);
        }

        return { wind: windCurrent, flash: flashIntensity };
    }

    function clear(scene) {
        if (particles) {
            scene.remove(particles);
            particles.geometry.dispose();
            particles.material.dispose();
            particles = null;
        }
        lightningBolts.forEach((b) => {
            scene.remove(b.mesh);
            b.mesh.geometry.dispose();
            b.mat.dispose();
        });
        lightningBolts = [];
        flashIntensity = 0;
    }

    return {
        configure,
        update,
        clear,
    };
})();
