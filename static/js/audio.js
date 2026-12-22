// AeroGuard Procedural Web Audio Synthesizer (SFX + Music + Engine Hum)
window.AeroAudio = (function () {
    let ctx = null;
    let masterGain = null;
    let musicGain = null;
    let sfxGain = null;
    let engineOsc = null;
    let engineOsc2 = null;
    let engineGain = null;
    let engineFilter = null;

    let soundEnabled = true;
    let musicEnabled = true;
    let unlocked = false;
    let musicTimer = null;
    let musicStep = 0;
    let currentMood = 'heroic';
    let coinPitchStreak = 0;
    let lastCoinTime = 0;

    const SCALES = {
        heroic: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0],
        breezy: [293.66, 369.99, 440.0, 587.33, 493.88, 440.0, 369.99, 329.63],
        adventure: [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66],
        space: [196.0, 246.94, 293.66, 392.0, 369.99, 293.66, 246.94, 220.0],
        cyber: [146.83, 220.0, 261.63, 329.63, 293.66, 220.0, 174.61, 261.63],
        intense: [164.81, 196.0, 246.94, 329.63, 293.66, 246.94, 220.0, 196.0],
        horror: [110.0, 116.54, 146.83, 130.81, 110.0, 155.56, 130.81, 103.83],
    };

    function ensureContext() {
        if (!ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            ctx = new AudioCtx();
            masterGain = ctx.createGain();
            masterGain.gain.value = 0.65;
            masterGain.connect(ctx.destination);

            sfxGain = ctx.createGain();
            sfxGain.gain.value = soundEnabled ? 0.85 : 0;
            sfxGain.connect(masterGain);

            musicGain = ctx.createGain();
            musicGain.gain.value = musicEnabled ? 0.22 : 0;
            musicGain.connect(masterGain);

            // Subtle jet turbine engine drone
            engineOsc = ctx.createOscillator();
            engineOsc.type = 'sawtooth';
            engineOsc.frequency.value = 68;

            engineOsc2 = ctx.createOscillator();
            engineOsc2.type = 'triangle';
            engineOsc2.frequency.value = 136;

            engineFilter = ctx.createBiquadFilter();
            engineFilter.type = 'lowpass';
            engineFilter.frequency.value = 260;

            engineGain = ctx.createGain();
            engineGain.gain.value = 0;

            engineOsc.connect(engineFilter);
            engineOsc2.connect(engineFilter);
            engineFilter.connect(engineGain);
            engineGain.connect(sfxGain);

            engineOsc.start();
            engineOsc2.start();
        }
        if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        unlocked = true;
        return ctx;
    }

    function setSettings({ sound, music }) {
        if (typeof sound === 'boolean') {
            soundEnabled = sound;
            if (sfxGain && ctx) {
                sfxGain.gain.setTargetAtTime(soundEnabled ? 0.85 : 0, ctx.currentTime, 0.04);
            }
        }
        if (typeof music === 'boolean') {
            musicEnabled = music;
            if (musicGain && ctx) {
                musicGain.gain.setTargetAtTime(musicEnabled ? 0.22 : 0, ctx.currentTime, 0.08);
            }
            if (musicEnabled && unlocked && !musicTimer) {
                startMusic(currentMood);
            } else if (!musicEnabled && musicTimer) {
                stopMusic();
            }
        }
    }

    function updateEngine(active, speedRatio, boosting) {
        if (!ctx || !engineGain) return;
        const t = ctx.currentTime;
        const targetGain = active && soundEnabled ? (boosting ? 0.14 : 0.075) : 0;
        engineGain.gain.setTargetAtTime(targetGain, t, 0.08);
        const freq = 58 + speedRatio * 55 + (boosting ? 35 : 0);
        engineOsc.frequency.setTargetAtTime(freq, t, 0.08);
        engineOsc2.frequency.setTargetAtTime(freq * 2.02, t, 0.08);
        engineFilter.frequency.setTargetAtTime(220 + speedRatio * 340 + (boosting ? 450 : 0), t, 0.08);
    }

    function playTone(freq, duration, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
        const c = ensureContext();
        if (!c || !soundEnabled) return;
        const t = c.currentTime + delay;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + duration);
        osc.connect(g);
        g.connect(sfxGain);
        osc.start(t);
        osc.stop(t + duration + 0.03);
    }

    function playNoise(duration, vol = 0.35, filterFreq = 800, slideDown = 120) {
        const c = ensureContext();
        if (!c || !soundEnabled) return;
        const bufferSize = Math.floor(c.sampleRate * duration);
        const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const noise = c.createBufferSource();
        noise.buffer = buffer;

        const filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq, c.currentTime);
        filter.frequency.exponentialRampToValueAtTime(slideDown, c.currentTime + duration);

        const g = c.createGain();
        g.gain.setValueAtTime(vol, c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);

        noise.connect(filter);
        filter.connect(g);
        g.connect(sfxGain);
        noise.start();
    }

    function playCoin() {
        const now = performance.now();
        if (now - lastCoinTime < 650) {
            coinPitchStreak = Math.min(coinPitchStreak + 1, 8);
        } else {
            coinPitchStreak = 0;
        }
        lastCoinTime = now;
        const mult = Math.pow(1.06, coinPitchStreak);
        playTone(760 * mult, 0.11, 'triangle', 0.24, 1140 * mult);
        playTone(1140 * mult, 0.14, 'sine', 0.16, 1520 * mult, 0.04);
    }

    function playFuel() {
        playTone(320, 0.14, 'triangle', 0.24, 480);
        playTone(480, 0.18, 'triangle', 0.24, 680, 0.07);
        playTone(680, 0.22, 'sine', 0.18, 920, 0.14);
    }

    function playRing() {
        playTone(523.25, 0.16, 'sine', 0.24, 659.25);
        playTone(659.25, 0.18, 'triangle', 0.24, 783.99, 0.06);
        playTone(1046.5, 0.32, 'sine', 0.22, 1318.5, 0.12);
    }

    function playRescue() {
        playTone(587.33, 0.14, 'triangle', 0.26);
        playTone(783.99, 0.16, 'triangle', 0.26, null, 0.08);
        playTone(1046.5, 0.24, 'sine', 0.28, null, 0.16);
        playTone(1318.5, 0.36, 'sine', 0.22, 1567.98, 0.24);
    }

    function playPowerup(kind) {
        if (kind === 'slow') {
            playTone(700, 0.36, 'sine', 0.28, 220);
            playTone(520, 0.4, 'triangle', 0.2, 180, 0.08);
        } else if (kind === 'boost') {
            playNoise(0.35, 0.25, 1800, 420);
            playTone(260, 0.28, 'sawtooth', 0.18, 860);
        } else {
            playTone(440, 0.12, 'square', 0.14);
            playTone(554.37, 0.14, 'triangle', 0.22, null, 0.06);
            playTone(659.25, 0.16, 'triangle', 0.22, null, 0.12);
            playTone(880, 0.28, 'sine', 0.25, null, 0.18);
        }
    }

    function playShieldBreak() {
        playNoise(0.28, 0.3, 3200, 300);
        playTone(900, 0.18, 'triangle', 0.26, 200);
        playTone(620, 0.24, 'sine', 0.2, 140, 0.05);
    }

    function playExplosion() {
        playNoise(0.65, 0.55, 950, 75);
        playTone(140, 0.55, 'sawtooth', 0.32, 32);
    }

    function playThunder() {
        playNoise(1.25, 0.42, 420, 65);
        playTone(85, 0.9, 'triangle', 0.18, 38, 0.08);
    }

    function playCloseCall() {
        playTone(480, 0.09, 'sine', 0.16, 820);
    }

    function playClick() {
        playTone(620, 0.055, 'triangle', 0.15, 860);
    }

    function playVictory() {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        notes.forEach((n, idx) => {
            playTone(n, idx === notes.length - 1 ? 0.55 : 0.18, 'triangle', 0.24, null, idx * 0.095);
        });
    }

    function playGameOver() {
        playTone(392, 0.24, 'sawtooth', 0.18, 349.23, 0);
        playTone(349.23, 0.24, 'sawtooth', 0.18, 293.66, 0.18);
        playTone(261.63, 0.55, 'triangle', 0.22, 164.81, 0.36);
    }

    function playGhostBreath() {
        playNoise(0.95, 0.14, 520, 180);
        playTone(105, 0.85, 'sine', 0.08, 72, 0.05);
    }

    function playGhostScream() {
        playNoise(0.75, 0.32, 2200, 320);
        playTone(980, 0.68, 'sawtooth', 0.24, 190, 0);
        playTone(720, 0.72, 'triangle', 0.22, 125, 0.06);
    }

    function playGhostFreeze() {
        playTone(1320, 0.18, 'sine', 0.22, 1760);
        playTone(1760, 0.28, 'triangle', 0.2, 2093, 0.07);
        playNoise(0.24, 0.16, 4200, 1400);
    }

    function playWarning() {
        playTone(340, 0.13, 'square', 0.12, 280);
        playTone(280, 0.16, 'square', 0.12, 220, 0.16);
    }

    function playRadioStatic() {
        playNoise(0.45, 0.16, 1800, 620);
        playTone(880, 0.08, 'square', 0.06, 620, 0.08);
        playTone(620, 0.1, 'square', 0.06, 940, 0.2);
    }

    function playFragment() {
        playTone(659.25, 0.14, 'sine', 0.24, 987.77);
        playTone(987.77, 0.18, 'triangle', 0.22, 1318.5, 0.06);
        playTone(1567.98, 0.34, 'sine', 0.22, 1760, 0.12);
    }

    function playFlight404Ending() {
        playNoise(1.1, 0.2, 1400, 180);
        playTone(130.81, 1.4, 'sawtooth', 0.16, 65.41, 0.1);
        playTone(246.94, 1.1, 'sine', 0.18, 123.47, 0.4);
        playTone(155.56, 1.5, 'triangle', 0.16, 77.78, 0.9);
    }

    function startMusic(mood = 'heroic') {
        currentMood = mood || 'heroic';
        if (musicTimer) {
            clearInterval(musicTimer);
            musicTimer = null;
        }
        if (!musicEnabled) return;
        const c = ensureContext();
        if (!c) return;
        musicStep = 0;
        const tempoMs = currentMood === 'cyber' || currentMood === 'intense' ? 210 : currentMood === 'space' ? 320 : 250;

        musicTimer = setInterval(() => {
            if (!musicEnabled || !ctx || ctx.state !== 'running') return;
            const scale = SCALES[currentMood] || SCALES.heroic;
            const note = scale[musicStep % scale.length];
            const t = ctx.currentTime;

            // Arpeggio synth voice
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = currentMood === 'cyber' ? 'sawtooth' : currentMood === 'space' ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(note, t);

            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = currentMood === 'cyber' ? 1400 : 1000;

            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.18, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, t + tempoMs / 1000 * 0.92);

            osc.connect(filter);
            filter.connect(g);
            g.connect(musicGain);
            osc.start(t);
            osc.stop(t + tempoMs / 1000 + 0.04);

            // Bass pulse on beat 0 and 4
            if (musicStep % 4 === 0) {
                const bass = ctx.createOscillator();
                const bg = ctx.createGain();
                bass.type = 'sine';
                bass.frequency.setValueAtTime(note * 0.5, t);
                bg.gain.setValueAtTime(0.001, t);
                bg.gain.linearRampToValueAtTime(0.28, t + 0.03);
                bg.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
                bass.connect(bg);
                bg.connect(musicGain);
                bass.start(t);
                bass.stop(t + 0.5);
            }

            musicStep++;
        }, tempoMs);
    }

    function stopMusic() {
        if (musicTimer) {
            clearInterval(musicTimer);
            musicTimer = null;
        }
    }

    return {
        unlock: ensureContext,
        setSettings,
        updateEngine,
        playCoin,
        playFuel,
        playRing,
        playRescue,
        playPowerup,
        playShieldBreak,
        playExplosion,
        playThunder,
        playCloseCall,
        playClick,
        playVictory,
        playGameOver,
        playGhostBreath,
        playGhostScream,
        playGhostFreeze,
        playWarning,
        playRadioStatic,
        playFragment,
        playFlight404Ending,
        startMusic,
        stopMusic,
    };
})();
