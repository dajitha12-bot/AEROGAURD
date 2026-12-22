// AeroGuard Main UI Controller (Wires All 7 Screens, Touch Joystick, HUD, Audio & Persistence)
(function () {
    const $ = (id) => document.getElementById(id);

    const screens = {
        menu: $('screenMenu'),
        levels: $('screenLevels'),
        pause: $('screenPause'),
        complete: $('screenComplete'),
        gameover: $('screenGameOver'),
        settings: $('screenSettings'),
        instructions: $('screenInstructions'),
        story: $('screenStory'),
        characters: $('screenCharacters'),
        aircraft: $('screenAircraft'),
        goodEnding: $('screenGoodEnding'),
        flight404Ending: $('screenFlight404Ending'),
    };
    const hudLayer = $('screenHud');
    const fxVignette = $('fxVignette');
    const toastContainer = $('toastContainer');
    const touchControls = $('touchControls');

    let activeLevelId = 1;
    let lastHighScoreBeforeRun = 0;
    let charPreviewStage = null;
    let airPreviewStage = null;
    let pendingCharId = 'alex';
    let pendingAirId = 'old_plane';

    function showOnly(name) {
        Object.entries(screens).forEach(([k, el]) => {
            if (el) el.classList.toggle('active', k === name);
        });
        if (charPreviewStage) charPreviewStage.setActive(name === 'characters');
        if (airPreviewStage) airPreviewStage.setActive(name === 'aircraft');
    }

    function updateTouchVisibility() {
        const mode = window.AeroDB.getState().profile.controlMode;
        const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900;
        const show = window.AeroEngine.getMode() === 'playing' && (mode === 'touch' || isTouchDevice);
        touchControls.classList.toggle('visible', show);
    }

    function toast(text, color = '#fde047') {
        const el = document.createElement('div');
        el.className = 'toast-msg';
        el.textContent = text;
        el.style.borderColor = color;
        el.style.color = color;
        toastContainer.appendChild(el);
        setTimeout(() => el.remove(), 1150);
    }

    function refreshMenuInfo() {
        const st = window.AeroDB.getState();
        $('menuTotalCoins').textContent = st.profile.totalCoins.toLocaleString();
        $('menuHighScore').textContent = st.profile.highScore.toLocaleString();
        $('hudHighScore').textContent = st.profile.highScore.toLocaleString();

        const lvl = window.getAeroLevel(activeLevelId);
        $('menuCurrentLevelText').textContent = `Level ${lvl.id} — ${lvl.name}`;

        if (window.AeroHangar) {
            const ch = window.AeroHangar.getCharacter(st.profile.selectedCharacter || 'alex');
            const air = window.AeroHangar.getAircraft(st.profile.selectedAircraft || 'old_plane');
            $('menuCharImg').src = ch.sprite;
            $('menuCharName').textContent = ch.name;
            $('hudPilotImg').src = ch.sprite;
            $('hudPilotName').textContent = ch.name;
            $('menuPlaneImg').src = air.sprite;
            $('menuPlaneName').textContent = air.name;
            $('goodCharImg').src = ch.sprite;
            $('goodPlaneImg').src = air.sprite;
        }

        // Sync audio settings UI
        const snd = st.profile.soundEnabled;
        const mus = st.profile.musicEnabled;
        $('setSoundBtn').textContent = snd ? 'ON' : 'OFF';
        $('setSoundBtn').classList.toggle('on', snd);
        $('setMusicBtn').textContent = mus ? 'ON' : 'OFF';
        $('setMusicBtn').classList.toggle('on', mus);
        $('pauseToggleSound').textContent = snd ? '🔊 SFX ON' : '🔇 SFX OFF';
        $('pauseToggleSound').classList.toggle('on', snd);
        $('pauseToggleMusic').textContent = mus ? '🎵 MUSIC ON' : '🔇 MUSIC OFF';
        $('pauseToggleMusic').classList.toggle('on', mus);
        $('btnHudSound').textContent = snd ? '🔊' : '🔇';
        $('setControlMode').value = st.profile.controlMode || 'both';
        $('setGraphics').value = st.profile.graphicsQuality || 'high';

        window.AeroAudio.setSettings({ sound: snd, music: mus });
        window.AeroEngine.setGraphicsQuality(st.profile.graphicsQuality || 'high');
    }

    function renderLevelsGrid() {
        const grid1 = $('levelsGridCh1');
        const grid2 = $('levelsGridCh2');
        grid1.innerHTML = '';
        grid2.innerHTML = '';

        window.AERO_LEVELS.forEach((lvl) => {
            const prog = window.AeroDB.getLevelProgress(lvl.id);
            const card = document.createElement('div');
            // ALL 16 levels across Chapter 1 & Chapter 2 are ALWAYS unlocked!
            card.className = 'level-card unlocked';
            if (lvl.id === activeLevelId) card.classList.add('selected');

            const starsStr = '★'.repeat(prog.bestStars) + '☆'.repeat(3 - prog.bestStars);
            const statusText = prog.completed ? `✅ ${starsStr}` : starsStr;
            card.innerHTML = `
                <div class="level-thumb-wrap">
                    <img src="${lvl.thumbnail}" alt="${lvl.name}" loading="lazy" />
                    <span class="level-num-pill">LVL ${lvl.id}</span>
                    ${lvl.isNew ? '<span class="card-new-badge">NEW</span>' : ''}
                    <button class="preview-eye-btn" title="Preview 3D World" aria-label="Preview Level ${lvl.id}">👁</button>
                </div>
                <div class="level-info">
                    <div class="level-name">${lvl.name}</div>
                    <div class="level-meta">
                        <span class="level-stars">${statusText}</span>
                        <span>${prog.bestScore > 0 ? prog.bestScore.toLocaleString() : lvl.mission.distance + 'm'}</span>
                    </div>
                </div>
            `;

            const eyeBtn = card.querySelector('.preview-eye-btn');
            eyeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                window.AeroAudio.unlock();
                window.AeroAudio.playClick();
                window.AeroEngine.loadLevel(lvl.id, true);
                $('menuCurrentLevelText').textContent = `Previewing Level ${lvl.id} — ${lvl.name}`;
                showOnly('menu');
                toast(`PREVIEWING: ${lvl.name.toUpperCase()}`, lvl.accent || '#38bdf8');
            });

            card.addEventListener('click', () => {
                window.AeroAudio.unlock();
                window.AeroAudio.playClick();
                activeLevelId = lvl.id;
                startPlay(lvl.id);
            });

            if (lvl.chapter === 2) grid2.appendChild(card);
            else grid1.appendChild(card);
        });
    }

    function startPlay(levelId) {
        activeLevelId = levelId;
        lastHighScoreBeforeRun = window.AeroDB.getState().profile.highScore;
        showOnly(null);
        hudLayer.classList.add('active');
        fxVignette.className = 'fx-vignette';
        window.AeroEngine.startLevel(levelId);
        updateTouchVisibility();
    }

    function handleStateChange(mode, level) {
        if (mode === 'playing') {
            showOnly(null);
            hudLayer.classList.add('active');
            $('pauseLevelName').textContent = `Level ${level.id} — ${level.name}`;
        } else if (mode === 'paused') {
            hudLayer.classList.add('active');
            showOnly('pause');
        } else if (mode === 'menu') {
            hudLayer.classList.remove('active');
            fxVignette.className = 'fx-vignette';
            showOnly('menu');
            refreshMenuInfo();
        }
        updateTouchVisibility();
    }

    function handleHudUpdate(data) {
        const { level, stats, fuel, powerups, aiTier, wind, ghost, chapter2, mission, isBoosting } = data;
        $('hudScore').textContent = stats.score.toLocaleString();
        $('hudCoins').textContent = stats.coins;
        $('hudDistance').textContent = `${stats.distance}m`;
        $('hudLevelBadge').textContent = `LVL ${level.id} • ${level.name.toUpperCase()}`;
        $('hudAiBadge').textContent = `AI: ${aiTier}`;

        // Chapter 2 Signal Fragments counter
        const fragChip = $('hudFragChip');
        if (chapter2 && chapter2.active) {
            fragChip.classList.remove('hidden');
            $('hudFragCount').textContent = `${chapter2.fragments}/${chapter2.target}`;
        } else {
            fragChip.classList.add('hidden');
        }

        // Fuel bar
        const pct = Math.max(0, Math.min(100, Math.round(fuel)));
        const fill = $('hudFuelFill');
        fill.style.width = pct + '%';
        $('hudFuelPct').textContent = pct + '%';
        fill.classList.toggle('warn', pct <= 45 && pct > 22);
        fill.classList.toggle('danger', pct <= 22);
        $('fuelBarWrap').classList.toggle('low', pct <= 22);

        // Ghost Proximity Bar
        if (ghost) {
            const gDist = Math.max(0, Math.min(100, Math.round(ghost.distance)));
            const gFill = $('hudGhostFill');
            gFill.style.width = gDist + '%';
            gFill.classList.toggle('frozen', !!ghost.frozen);
            $('hudGhostPct').textContent = ghost.frozen ? '❄' : `${gDist}m`;
            $('hudGhostWrap').classList.toggle('danger', !!ghost.danger && !ghost.frozen);
        }

        // Screen edge FX (including Chapter 2 Reality Shift / Radio Glitch!)
        fxVignette.className = 'fx-vignette';
        if (chapter2 && chapter2.glitch) fxVignette.classList.add('glitch');
        else if (ghost && ghost.danger && !ghost.frozen) fxVignette.classList.add('ghost-danger');
        else if (pct <= 22) fxVignette.classList.add('low-fuel');
        else if (powerups.invisibility > 0) fxVignette.classList.add('invisible');
        else if (powerups.slow > 0) fxVignette.classList.add('slow');
        else if (isBoosting) fxVignette.classList.add('boost');

        $('hudSpeedBoostTag').classList.toggle('hidden', !isBoosting);

        // Mission pills
        const panel = $('hudMissionPanel');
        panel.innerHTML = mission.items
            .map(
                (i) =>
                    `<div class="mission-chip ${i.done ? 'done' : ''}">${i.done ? '✅' : i.icon} ${i.label} ${i.current}/${i.target}${i.suffix}</div>`
            )
            .join('');

        // Wind banner
        const windAlert = $('hudWindAlert');
        if (Math.abs(wind) > 1.15) {
            windAlert.classList.remove('hidden');
            $('hudWindArrow').textContent = wind > 0 ? '💨 ➡' : '⬅ 💨';
            $('hudWindText').textContent = Math.abs(wind) > 2.8 ? 'STRONG WIND' : 'CROSSWIND';
        } else {
            windAlert.classList.add('hidden');
        }

        // Active power-ups (existing + 3 new horror power-ups)
        const pu = $('hudPowerups');
        const active = [];
        if (powerups.ghostShield > 0) active.push(`<div class="pu-pill" style="border-color:#c084fc">🟣 GHOST SHIELD ${powerups.ghostShield.toFixed(1)}s</div>`);
        if (powerups.invisibility > 0) active.push(`<div class="pu-pill" style="border-color:#67e8f9">👻 INVISIBLE ${powerups.invisibility.toFixed(1)}s</div>`);
        if (powerups.ghostFreeze > 0) active.push(`<div class="pu-pill" style="border-color:#3b82f6">❄ FROZEN ${powerups.ghostFreeze.toFixed(1)}s</div>`);
        if (powerups.shield > 0) active.push(`<div class="pu-pill" style="border-color:#38bdf8">🛡 SHIELD ${powerups.shield.toFixed(1)}s</div>`);
        if (powerups.magnet > 0) active.push(`<div class="pu-pill" style="border-color:#fbbf24">🧲 MAGNET ${powerups.magnet.toFixed(1)}s</div>`);
        if (powerups.boost > 0) active.push(`<div class="pu-pill" style="border-color:#f97316">⚡ BOOST ${powerups.boost.toFixed(1)}s</div>`);
        if (powerups.slow > 0) active.push(`<div class="pu-pill" style="border-color:#a855f7">⏳ SLOW ${powerups.slow.toFixed(1)}s</div>`);
        pu.innerHTML = active.join('');
    }

    async function handleMissionComplete(payload) {
        await window.AeroDB.saveRun(payload);
        refreshMenuInfo();

        const lvl = window.getAeroLevel(payload.levelId);
        $('completeLevelTitle').textContent = `Level ${lvl.id} — ${lvl.name}`;
        $('compScore').textContent = payload.score.toLocaleString();
        $('compDist').textContent = `${payload.distance}m`;
        $('compCoins').textContent = payload.coins;
        $('compBonus').textContent = `+${payload.bonusCoins}`;
        $('compRescues').textContent = payload.rescues;
        $('compRings').textContent = payload.rings;

        const stars = $('completeStars').querySelectorAll('.star');
        stars.forEach((s, idx) => {
            s.classList.remove('earned');
            if (idx < payload.stars) {
                setTimeout(() => s.classList.add('earned'), 180 + idx * 220);
            }
        });

        const DESTINATIONS = {
            1: 'Dark Forest',
            2: 'Haunted Ocean',
            3: 'Abandoned City',
            4: 'Frozen Mountains',
            5: 'Dark Space',
            6: 'Haunted Castle',
            7: 'Burning Volcano',
            8: 'Ghost Kingdom',
            9: 'Final Escape Airport',
            10: 'Chapter 2: Abandoned Airport',
            11: 'Whispering Forest',
            12: 'Forgotten Ocean',
            13: 'Silent City',
            14: 'Frozen Valley',
            15: 'Broken Space Station',
            16: 'Truth of Flight 404',
        };

        const isCh2 = payload.levelId >= 11;
        $('compFragBox').classList.toggle('hidden', !isCh2);
        if (isCh2) {
            $('compFrags').textContent = `${payload.fragments || 0}/${payload.fragmentsTarget || 1}`;
        }

        const hasNext = payload.levelId < 16;
        $('completeUnlockNote').classList.toggle('hidden', !hasNext);
        $('nextDestCard').classList.toggle('hidden', !hasNext);
        $('btnNextLevel').classList.toggle('hidden', !hasNext);
        if (hasNext) {
            const nextLvl = window.getAeroLevel(payload.levelId + 1);
            const destTitle = DESTINATIONS[payload.levelId] || nextLvl.name;
            $('completeUnlockNote').textContent =
                payload.levelId === 10
                    ? '🔓 Chapter 1 Complete! Chapter 2 — The Lost Signal Awaits!'
                    : `🔓 Ready: Level ${nextLvl.id} — ${nextLvl.name}`;
            $('nextDestImg').src = nextLvl.thumbnail;
            $('nextDestLabel').textContent = payload.levelId === 10 ? 'NEXT CHAPTER' : 'NEXT DESTINATION';
            $('nextDestName').textContent = destTitle;
            $('nextDestDesc').textContent = nextLvl.description;
            $('btnNextLevel').textContent = payload.levelId === 10 ? '▶ CONTINUE TO CHAPTER 2' : '▶ CONTINUE';
        }

        hudLayer.classList.remove('active');
        if (payload.levelId === 16) {
            // CINEMATIC FINAL ENDING: FLIGHT 404
            if (window.AeroAudio.playFlight404Ending) window.AeroAudio.playFlight404Ending();
            $('end404Score').textContent = payload.score.toLocaleString();
            $('end404Frags').textContent = `${payload.fragments || 0}/${payload.fragmentsTarget || 3}`;
            showOnly('flight404Ending');
        } else {
            showOnly('complete');
        }
        updateTouchVisibility();
    }

    async function handleGameOver(payload) {
        await window.AeroDB.saveRun(payload);
        refreshMenuInfo();

        const isGhostCatch = payload.reason === 'caught_by_ghost';
        const lvl = window.getAeroLevel(payload.levelId || activeLevelId);
        const prof = window.AeroDB.getState().profile;
        const ch = window.AeroHangar ? window.AeroHangar.getCharacter(payload.characterId || prof.selectedCharacter) : { name: 'Alex' };
        const air = window.AeroHangar ? window.AeroHangar.getAircraft(payload.aircraftId || prof.selectedAircraft) : { name: 'Old Escape Plane' };

        $('gameOverPanel').classList.toggle('caught-mode', isGhostCatch);
        $('goGhostImg').classList.toggle('hidden', !isGhostCatch);
        $('goCaughtMsg').classList.toggle('hidden', !isGhostCatch);
        $('goRescuesBox').classList.toggle('hidden', isGhostCatch);
        $('btnGoLevels').classList.toggle('hidden', isGhostCatch);

        $('gameOverTitle').textContent = isGhostCatch ? 'YOU HAVE BEEN CAUGHT!' : 'GAME OVER';
        $('gameOverReason').textContent = isGhostCatch
            ? '👻 THE SHADOW STRIKES'
            : payload.reason === 'fuel'
            ? '⛽ OUT OF FUEL'
            : '💥 OBSTACLE COLLISION';

        $('goLevel').textContent = `Lvl ${lvl.id} • ${lvl.name}`;
        $('goScore').textContent = payload.score.toLocaleString();
        $('goDist').textContent = `${payload.distance}m`;
        $('goCoins').textContent = payload.coins;
        $('goChar').textContent = ch.name;
        $('goAircraft').textContent = air.name;
        $('goRescues').textContent = payload.rescues;
        $('btnRetry').textContent = '↻ RETRY';
        $('newHighBadge').classList.toggle('hidden', payload.score <= lastHighScoreBeforeRun || payload.score === 0);

        hudLayer.classList.remove('active');
        showOnly('gameover');
        updateTouchVisibility();
    }

    function openCharacterSelect() {
        const prof = window.AeroDB.getState().profile;
        pendingCharId = prof.selectedCharacter || 'alex';
        if (!charPreviewStage) {
            charPreviewStage = window.AeroHangar.createPreviewStage($('charPreviewCanvas'), 'character');
        }
        renderCharactersGrid();
        previewCharacter(pendingCharId);
        showOnly('characters');
    }

    function previewCharacter(charId) {
        pendingCharId = charId;
        const ch = window.AeroHangar.getCharacter(charId);
        $('charPrevName').textContent = ch.name;
        $('charPrevRole').textContent = ch.role;
        $('charPrevDesc').textContent = ch.description;
        $('charPrevPerk').textContent = `✨ ${ch.perk}`;
        if (charPreviewStage) charPreviewStage.showCharacter(charId);
        document.querySelectorAll('#charactersGrid .selector-card').forEach((c) => {
            c.classList.toggle('selected', c.dataset.id === charId);
        });
    }

    function renderCharactersGrid() {
        const grid = $('charactersGrid');
        const equipped = window.AeroDB.getState().profile.selectedCharacter || 'alex';
        grid.innerHTML = '';
        window.AeroHangar.CHARACTERS.forEach((ch) => {
            const card = document.createElement('div');
            card.className = 'selector-card' + (ch.id === pendingCharId ? ' selected' : '');
            card.dataset.id = ch.id;
            card.innerHTML = `
                ${ch.id === equipped ? '<span class="sel-equipped-badge">SELECTED</span>' : ''}
                <img src="${ch.sprite}" alt="${ch.name}" />
                <div class="sel-name">${ch.name}</div>
                <div class="sel-sub">${ch.role}</div>
                <div class="stat-bars">
                    <div class="stat-row"><span>Speed</span><div class="stat-track"><div class="stat-fill" style="width:${ch.perkStats.speed}%"></div></div></div>
                    <div class="stat-row"><span>Focus</span><div class="stat-track"><div class="stat-fill" style="width:${ch.perkStats.focus}%"></div></div></div>
                </div>
            `;
            card.addEventListener('click', () => {
                window.AeroAudio.unlock();
                window.AeroAudio.playClick();
                previewCharacter(ch.id);
            });
            grid.appendChild(card);
        });
    }

    function openAircraftSelect() {
        const prof = window.AeroDB.getState().profile;
        pendingAirId = prof.selectedAircraft || 'old_plane';
        if (!airPreviewStage) {
            airPreviewStage = window.AeroHangar.createPreviewStage($('aircraftPreviewCanvas'), 'aircraft');
        }
        renderAircraftGrid();
        previewAircraft(pendingAirId);
        showOnly('aircraft');
    }

    function previewAircraft(airId) {
        pendingAirId = airId;
        const prof = window.AeroDB.getState().profile;
        const unlockedList = prof.unlockedAircraft || ['old_plane'];
        const isUnlocked = unlockedList.includes(airId);
        const air = window.AeroHangar.getAircraft(airId);
        $('airPrevName').textContent = air.name;
        $('airPrevRole').textContent = air.subtitle;
        $('airPrevDesc').textContent = air.description;
        $('airPrevAbility').textContent = `⚡ ${air.ability}`;
        $('airPrevStats').innerHTML = `
            <div class="stat-row"><span>Speed</span><div class="stat-track"><div class="stat-fill" style="width:${air.stats.speed}%"></div></div></div>
            <div class="stat-row"><span>Handling</span><div class="stat-track"><div class="stat-fill" style="width:${air.stats.handling}%"></div></div></div>
            <div class="stat-row"><span>Fuel Eff.</span><div class="stat-track"><div class="stat-fill" style="width:${air.stats.fuel}%"></div></div></div>
        `;
        const btn = $('btnSelectAircraft');
        if (isUnlocked) {
            btn.disabled = false;
            btn.textContent = prof.selectedAircraft === airId ? '✓ EQUIPPED' : '✓ EQUIP AIRCRAFT';
        } else {
            btn.disabled = true;
            btn.textContent = `🔒 ${air.unlockText}`;
        }
        if (airPreviewStage) airPreviewStage.showAircraft(airId);
        document.querySelectorAll('#aircraftGrid .selector-card').forEach((c) => {
            c.classList.toggle('selected', c.dataset.id === airId);
        });
    }

    function renderAircraftGrid() {
        const grid = $('aircraftGrid');
        const prof = window.AeroDB.getState().profile;
        const unlockedList = prof.unlockedAircraft || ['old_plane'];
        grid.innerHTML = '';
        window.AeroHangar.AIRCRAFT.forEach((air) => {
            const isUnlocked = unlockedList.includes(air.id);
            const card = document.createElement('div');
            card.className = 'selector-card' + (air.id === pendingAirId ? ' selected' : '') + (isUnlocked ? '' : ' locked');
            card.dataset.id = air.id;
            card.innerHTML = `
                ${air.id === prof.selectedAircraft ? '<span class="sel-equipped-badge">EQUIPPED</span>' : ''}
                ${!isUnlocked ? '<span class="sel-lock-badge">🔒 LOCKED</span>' : ''}
                <img src="${air.sprite}" alt="${air.name}" />
                <div class="sel-name">${air.name}</div>
                <div class="sel-sub">${isUnlocked ? air.subtitle : air.unlockText}</div>
            `;
            card.addEventListener('click', () => {
                window.AeroAudio.unlock();
                window.AeroAudio.playClick();
                previewAircraft(air.id);
            });
            grid.appendChild(card);
        });
    }

    function bindJoystick() {
        const joy = $('touchJoystick');
        const knob = $('joystickKnob');
        let dragging = false;
        let centerX = 0;
        let centerY = 0;
        const maxR = 40;

        function start(e) {
            e.preventDefault();
            dragging = true;
            const rect = joy.getBoundingClientRect();
            centerX = rect.left + rect.width / 2;
            centerY = rect.top + rect.height / 2;
            move(e);
        }

        function move(e) {
            if (!dragging) return;
            e.preventDefault();
            const pt = e.touches ? e.touches[0] : e;
            let dx = pt.clientX - centerX;
            let dy = pt.clientY - centerY;
            const dist = Math.hypot(dx, dy);
            if (dist > maxR) {
                dx = (dx / dist) * maxR;
                dy = (dy / dist) * maxR;
            }
            knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
            window.AeroEngine.setJoystick(dx / maxR, -dy / maxR);
        }

        function end() {
            dragging = false;
            knob.style.transform = 'translate(-50%, -50%)';
            window.AeroEngine.setJoystick(0, 0);
        }

        joy.addEventListener('touchstart', start, { passive: false });
        joy.addEventListener('touchmove', move, { passive: false });
        joy.addEventListener('touchend', end);
        joy.addEventListener('touchcancel', end);
        joy.addEventListener('mousedown', start);
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', end);

        const boostBtn = $('btnTouchBoost');
        boostBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            window.AeroEngine.triggerManualBoost(true);
        }, { passive: false });
        boostBtn.addEventListener('touchend', () => window.AeroEngine.triggerManualBoost(false));
        boostBtn.addEventListener('mousedown', () => window.AeroEngine.triggerManualBoost(true));
        boostBtn.addEventListener('mouseup', () => window.AeroEngine.triggerManualBoost(false));
    }

    function wireButtons() {
        const click = () => {
            window.AeroAudio.unlock();
            window.AeroAudio.playClick();
        };

        $('btnPlay').addEventListener('click', () => {
            click();
            startPlay(activeLevelId);
        });
        $('btnCharacters').addEventListener('click', () => { click(); openCharacterSelect(); });
        $('chipCharacter').addEventListener('click', () => { click(); openCharacterSelect(); });
        $('btnCharBack').addEventListener('click', () => { click(); showOnly('menu'); });
        $('btnSelectCharacter').addEventListener('click', async () => {
            click();
            await window.AeroDB.saveSettings({ selectedCharacter: pendingCharId });
            window.AeroEngine.applySelectedLoadout();
            refreshMenuInfo();
            toast(`PILOT: ${window.AeroHangar.getCharacter(pendingCharId).name.toUpperCase()}`, '#e879f9');
            showOnly('menu');
        });

        $('btnAircraft').addEventListener('click', () => { click(); openAircraftSelect(); });
        $('chipAircraft').addEventListener('click', () => { click(); openAircraftSelect(); });
        $('btnAirBack').addEventListener('click', () => { click(); showOnly('menu'); });
        $('btnSelectAircraft').addEventListener('click', async () => {
            const unlocked = window.AeroDB.getState().profile.unlockedAircraft || ['old_plane'];
            if (!unlocked.includes(pendingAirId)) return;
            click();
            await window.AeroDB.saveSettings({ selectedAircraft: pendingAirId });
            window.AeroEngine.applySelectedLoadout();
            refreshMenuInfo();
            toast(`EQUIPPED: ${window.AeroHangar.getAircraft(pendingAirId).name.toUpperCase()}`, '#38bdf8');
            showOnly('menu');
        });

        $('btnStory').addEventListener('click', () => { click(); showOnly('story'); });
        $('btnStorySkip').addEventListener('click', async () => {
            click();
            await window.AeroDB.saveSettings({ storySeen: true });
            showOnly('menu');
        });
        $('btnStoryContinue').addEventListener('click', async () => {
            click();
            await window.AeroDB.saveSettings({ storySeen: true });
            openCharacterSelect();
        });
        $('btnGoodReplay').addEventListener('click', () => { click(); startPlay(1); });
        $('btnGoodMenu').addEventListener('click', () => { click(); window.AeroEngine.setModeMenu(); });
        $('btnLevels').addEventListener('click', () => {
            click();
            renderLevelsGrid();
            showOnly('levels');
        });
        $('btnLevelsBack').addEventListener('click', () => {
            click();
            showOnly('menu');
        });
        $('btnInstructions').addEventListener('click', () => {
            click();
            showOnly('instructions');
        });
        $('btnGuideBack').addEventListener('click', () => {
            click();
            showOnly('menu');
        });
        $('btnGuidePlay').addEventListener('click', () => {
            click();
            startPlay(activeLevelId);
        });
        $('btnSettings').addEventListener('click', () => {
            click();
            refreshMenuInfo();
            showOnly('settings');
        });
        $('btnSettingsBack').addEventListener('click', () => {
            click();
            showOnly('menu');
        });
        $('btnSettingsDone').addEventListener('click', () => {
            click();
            showOnly('menu');
        });

        // Pause menu
        $('btnPause').addEventListener('click', () => {
            click();
            window.AeroEngine.togglePause();
        });
        $('btnResume').addEventListener('click', () => {
            click();
            window.AeroEngine.togglePause();
        });
        $('btnRestart').addEventListener('click', () => {
            click();
            startPlay(activeLevelId);
        });
        $('btnPauseLevels').addEventListener('click', () => {
            click();
            window.AeroEngine.setModeMenu();
            renderLevelsGrid();
            showOnly('levels');
        });
        $('btnPauseMenu').addEventListener('click', () => {
            click();
            window.AeroEngine.setModeMenu();
        });

        // Mission Complete
        $('btnNextLevel').addEventListener('click', () => {
            click();
            const next = Math.min(16, activeLevelId + 1);
            startPlay(next);
        });
        $('btn404Replay').addEventListener('click', () => {
            click();
            startPlay(11);
        });
        $('btn404Levels').addEventListener('click', () => {
            click();
            window.AeroEngine.setModeMenu();
            renderLevelsGrid();
            showOnly('levels');
        });
        $('btn404Menu').addEventListener('click', () => {
            click();
            window.AeroEngine.setModeMenu();
        });
        $('btnEndless').addEventListener('click', () => {
            click();
            showOnly(null);
            hudLayer.classList.add('active');
            window.AeroEngine.continueEndless();
            updateTouchVisibility();
        });
        $('btnCompleteLevels').addEventListener('click', () => {
            click();
            window.AeroEngine.setModeMenu();
            renderLevelsGrid();
            showOnly('levels');
        });

        // Game Over
        $('btnRetry').addEventListener('click', () => {
            click();
            startPlay(activeLevelId);
        });
        $('btnGoLevels').addEventListener('click', () => {
            click();
            window.AeroEngine.setModeMenu();
            renderLevelsGrid();
            showOnly('levels');
        });
        $('btnGoMenu').addEventListener('click', () => {
            click();
            window.AeroEngine.setModeMenu();
        });

        // Audio / Settings toggles
        async function toggleSound() {
            const cur = window.AeroDB.getState().profile.soundEnabled;
            await window.AeroDB.saveSettings({ soundEnabled: !cur });
            refreshMenuInfo();
            if (!cur) window.AeroAudio.playClick();
        }
        async function toggleMusic() {
            const cur = window.AeroDB.getState().profile.musicEnabled;
            await window.AeroDB.saveSettings({ musicEnabled: !cur });
            refreshMenuInfo();
            if (!cur) {
                window.AeroAudio.unlock();
                window.AeroAudio.startMusic(window.AeroEngine.getCurrentLevel().musicMood);
            }
        }

        $('setSoundBtn').addEventListener('click', toggleSound);
        $('pauseToggleSound').addEventListener('click', toggleSound);
        $('btnHudSound').addEventListener('click', toggleSound);
        $('setMusicBtn').addEventListener('click', toggleMusic);
        $('pauseToggleMusic').addEventListener('click', toggleMusic);

        $('setControlMode').addEventListener('change', async (e) => {
            await window.AeroDB.saveSettings({ controlMode: e.target.value });
            updateTouchVisibility();
        });
        $('setGraphics').addEventListener('change', async (e) => {
            await window.AeroDB.saveSettings({ graphicsQuality: e.target.value });
            window.AeroEngine.setGraphicsQuality(e.target.value);
        });
        $('btnResetProgress').addEventListener('click', async () => {
            if (confirm('Reset all scores, coins, and unlocked levels back to Level 1?')) {
                await window.AeroDB.reset();
                activeLevelId = 1;
                window.AeroEngine.loadLevel(1, true);
                refreshMenuInfo();
                toast('PROGRESS RESET', '#f87171');
            }
        });

        window.addEventListener('resize', updateTouchVisibility);
    }

    async function bootstrap() {
        await window.AeroDB.load();
        const latest = window.AeroDB.getLatestUnlockedLevel();
        activeLevelId = latest || 1;

        window.AeroEngine.init($('gameCanvas'), {
            onStateChange: handleStateChange,
            onHudUpdate: handleHudUpdate,
            onMissionComplete: handleMissionComplete,
            onGameOver: handleGameOver,
            onToast: toast,
        });
        window.AeroEngine.loadLevel(activeLevelId, true);

        wireButtons();
        bindJoystick();
        refreshMenuInfo();
        const storySeen = window.AeroDB.getState().profile.storySeen;
        showOnly(storySeen ? 'menu' : 'story');
    }

    document.addEventListener('DOMContentLoaded', bootstrap);
})();
