// AeroGuard Mission Tracker & Star Evaluator
window.AeroMissions = (function () {
    let activeLevel = null;
    let completedOnce = false;

    function init(levelConfig) {
        activeLevel = levelConfig;
        completedOnce = false;
    }

    function getStatus(stats) {
        if (!activeLevel) {
            return { items: [], allDone: false, progressRatio: 0 };
        }
        const m = activeLevel.mission;
        const items = [
            {
                key: 'distance',
                icon: '🛫',
                label: 'Fly',
                current: Math.min(Math.floor(stats.distance), m.distance),
                target: m.distance,
                suffix: 'm',
                done: stats.distance >= m.distance,
            },
            {
                key: 'coins',
                icon: '🪙',
                label: 'Coins',
                current: Math.min(stats.coins, m.coins),
                target: m.coins,
                suffix: '',
                done: stats.coins >= m.coins,
            },
            {
                key: 'rescues',
                icon: '🕊',
                label: 'Rescue',
                current: Math.min(stats.rescues, m.rescues),
                target: m.rescues,
                suffix: '',
                done: stats.rescues >= m.rescues,
            },
            {
                key: 'rings',
                icon: '⭕',
                label: 'Rings',
                current: Math.min(stats.rings, m.rings),
                target: m.rings,
                suffix: '',
                done: stats.rings >= m.rings,
            },
        ];

        const doneCount = items.filter((i) => i.done).length;
        const avgRatio =
            items.reduce((acc, i) => acc + Math.min(1, i.current / Math.max(1, i.target)), 0) / items.length;

        return {
            items,
            doneCount,
            totalCount: items.length,
            allDone: doneCount === items.length,
            progressRatio: avgRatio,
        };
    }

    function evaluateCompletion(stats) {
        const status = getStatus(stats);
        if (status.allDone && !completedOnce) {
            completedOnce = true;
            return true;
        }
        return false;
    }

    function computeStars(stats, fuel) {
        if (!activeLevel) return 1;
        const thresholds = activeLevel.starScores || [800, 1600, 2600];
        let stars = 1;
        if (stats.score >= thresholds[1] || fuel >= 35) stars = 2;
        if (stats.score >= thresholds[2] || (stats.score >= thresholds[1] && fuel >= 50)) stars = 3;
        return Math.min(3, Math.max(1, stars));
    }

    return {
        init,
        getStatus,
        evaluateCompletion,
        computeStars,
    };
})();
