// AeroGuard Persistence Layer (Flask SQLite API + localStorage fallback)
window.AeroDB = (function () {
    const FALLBACK_KEY = 'aeroguard_progress_v1';

    function defaultState() {
        const levels = [];
        for (let i = 1; i <= 16; i++) {
            levels.push({
                levelId: i,
                unlocked: true,
                completed: false,
                bestScore: 0,
                bestStars: 0,
                bestDistance: 0,
                playCount: 0,
            });
        }
        return {
            profile: {
                totalCoins: 0,
                highScore: 0,
                totalDistance: 0,
                totalRescues: 0,
                totalRings: 0,
                selectedLevel: 1,
                soundEnabled: true,
                musicEnabled: true,
                controlMode: 'both',
                graphicsQuality: 'high',
                selectedCharacter: 'alex',
                selectedAircraft: 'old_plane',
                unlockedAircraft: ['old_plane'],
                storySeen: false,
            },
            levels,
            topRuns: [],
        };
    }

    let state = defaultState();

    function readFallback() {
        try {
            const raw = localStorage.getItem(FALLBACK_KEY);
            if (!raw) return defaultState();
            const parsed = JSON.parse(raw);
            return Object.assign(defaultState(), parsed);
        } catch (e) {
            return defaultState();
        }
    }

    function writeFallback(data) {
        try {
            localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
        } catch (e) {
            // ignore storage errors
        }
    }

    async function load() {
        try {
            const res = await fetch('/api/progress', { cache: 'no-store' });
            if (!res.ok) throw new Error('API unavailable');
            state = await res.json();
            writeFallback(state);
        } catch (e) {
            state = readFallback();
        }
        return state;
    }

    async function saveRun(payload) {
        try {
            const res = await fetch('/api/run', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error('API unavailable');
            state = await res.json();
            writeFallback(state);
            return state;
        } catch (e) {
            // Update local fallback
            const p = state.profile;
            const totalCoinsEarned = (payload.coins || 0) + (payload.bonusCoins || 0);
            p.totalCoins += totalCoinsEarned;
            p.highScore = Math.max(p.highScore, payload.score || 0);
            p.totalDistance += payload.distance || 0;
            p.totalRescues += payload.rescues || 0;
            p.totalRings += payload.rings || 0;
            if (payload.completed && payload.levelId < 16) {
                p.selectedLevel = payload.levelId + 1;
            }
            const lvl = state.levels.find((l) => l.levelId === payload.levelId);
            if (lvl) {
                lvl.playCount += 1;
                lvl.bestScore = Math.max(lvl.bestScore, payload.score || 0);
                lvl.bestDistance = Math.max(lvl.bestDistance, payload.distance || 0);
                if (payload.completed) {
                    lvl.completed = true;
                    lvl.bestStars = Math.max(lvl.bestStars, payload.stars || 1);
                    const next = state.levels.find((l) => l.levelId === payload.levelId + 1);
                    if (next) next.unlocked = true;
                }
            }
            writeFallback(state);
            return state;
        }
    }

    async function saveSettings(patch) {
        Object.assign(state.profile, patch);
        writeFallback(state);
        try {
            const res = await fetch('/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(state.profile),
            });
            if (res.ok) {
                state = await res.json();
                writeFallback(state);
            }
        } catch (e) {
            // local fallback already updated
        }
        return state;
    }

    async function reset() {
        try {
            const res = await fetch('/api/reset', { method: 'POST' });
            if (res.ok) {
                state = await res.json();
                writeFallback(state);
                return state;
            }
        } catch (e) {
            // ignore
        }
        state = defaultState();
        writeFallback(state);
        return state;
    }

    function getState() {
        return state;
    }

    function getLevelProgress(levelId) {
        return state.levels.find((l) => l.levelId === levelId) || {
            levelId,
            unlocked: true,
            completed: false,
            bestScore: 0,
            bestStars: 0,
            bestDistance: 0,
            playCount: 0,
        };
    }

    function getLatestUnlockedLevel() {
        let latest = 1;
        for (const lvl of state.levels) {
            if (lvl.unlocked && lvl.levelId > latest) latest = lvl.levelId;
        }
        return latest;
    }

    return {
        load,
        saveRun,
        saveSettings,
        reset,
        getState,
        getLevelProgress,
        getLatestUnlockedLevel,
    };
})();
