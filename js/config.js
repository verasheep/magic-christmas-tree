/**
 * 全局配置与运行时状态（手机分享通用版）。
 */

export const CONFIG = {
    colors: {
        bg: 0x050d1a,            // 深邃午夜蓝
        fog: 0x050d1a,
        champagneGold: 0xffd966,
        deepGreen: 0x03180a,
        accentRed: 0x990000,
    },

    quality: {
        high:   { count: 1500, dustCount: 2000, snowCount: 1000, pixelRatio: 2 },
        medium: { count: 1000, dustCount: 1200, snowCount: 600,  pixelRatio: 1.5 },
        low:    { count: 750,  dustCount: 800,  snowCount: 420,  pixelRatio: 1.25 },
    },

    particles: {
        treeHeight: 24,
        treeRadius: 8,
    },

    render: {},

    camera: {
        z: 50,
        portraitZ: 64,           // 手机竖屏时拉远一点，让整棵树完整落进画面
        minDistance: 16,
        maxDistance: 125,
    },

    photos: {
        maxCount: 60,            // 手机显存更宝贵，60 张足够丰富又稳
        maxTextureSize: 1024,    // 上传大图自动等比缩到 1024px，防止 iPhone 闪退
        loops: 3,
        placeholderCount: 5,
    },

    gestures: {
        fistExtensionRatio: 1.5,
        openExtensionRatio: 1.7,
        pinchRatio: 0.35,
        minHandSize: 0.02,
    },
};

export const STATE = {
    mode: 'TREE',                  // TREE | SCATTER | FOCUS
    focusTarget: null,
    hand: { detected: false, x: 0, y: 0 },
    rotation: { x: 0, y: 0 },
    userControllingCamera: false,
    gesturesActive: false,
};

export function isPortraitViewport() {
    return window.innerWidth / Math.max(window.innerHeight, 1) < 0.85;
}

export function applyQuality() {
    const forced = new URLSearchParams(location.search).get('quality');
    const valid = forced !== null && Object.prototype.hasOwnProperty.call(CONFIG.quality, forced);
    const tier = valid ? forced : detectTier();

    const { count, dustCount, snowCount, pixelRatio } = CONFIG.quality[tier];
    Object.assign(CONFIG.particles, { count, dustCount, snowCount });
    Object.assign(CONFIG.render, { pixelRatio });
    CONFIG.activeQuality = tier;

    return tier;
}

function detectTier() {
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    const cores = navigator.hardwareConcurrency || 4;
    const narrow = Math.min(window.innerWidth, window.innerHeight) < 500;

    if (isTouch && (narrow || cores <= 4)) return 'low';
    if (isTouch || cores <= 4) return 'medium';
    return 'high';
}
