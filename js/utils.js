import * as THREE from 'three';

export function damp(k, dt) {
    return 1 - Math.exp(-k * dt);
}

/** 生成拐杖糖的红白斜条纹贴图。 */
export function createCaneTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#880000';
    ctx.beginPath();
    for (let i = -128; i < 256; i += 32) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 32, 128);
        ctx.lineTo(i + 16, 128);
        ctx.lineTo(i - 16, 0);
    }
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
}

/** 生成一个软边圆点，用作雪花贴图。 */
export function createSnowflakeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');

    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.5, 'rgba(255,255,255,0.6)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);

    return new THREE.CanvasTexture(canvas);
}

const WISH_CARDS = [
    { top: 'MERRY CHRISTMAS', main: '冬日好运', sub: '点底部「挂照片」换上你的回忆', c1: '#1d3557', c2: '#0b1829' },
    { top: 'STARLIGHT WISH', main: '岁岁平安', sub: '愿每个闪光的瞬间都被珍藏', c1: '#4a1c24', c2: '#1f0b10' },
    { top: 'WINTER MAGIC', main: '星河常伴', sub: '单指滑旋转 · 点「散星云」看星海', c1: '#153a30', c2: '#091b16' },
    { top: 'WARM MOMENTS', main: '所愿皆成', sub: '照片只在本地渲染，安全不上传', c1: '#3d2c14', c2: '#1a1208' },
    { top: 'JOY & PEACE', main: '平安喜乐', sub: '把重要的人和风景挂上这棵树', c1: '#2b2448', c2: '#120f24' },
];

/**
 * 生成精致的节日祝福卡片贴图，作为用户上传自己照片前的默认展示。
 * 纯本地 Canvas 绘制，零外链依赖，国内手机秒开。
 */
export function createPlaceholderTexture(index) {
    const card = WISH_CARDS[index % WISH_CARDS.length];
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // 背景渐变
    const gradient = ctx.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, card.c1);
    gradient.addColorStop(1, card.c2);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    // 细金内框
    ctx.strokeStyle = 'rgba(255, 224, 150, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, size - 48, size - 48);

    // 中心雪花装饰
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 228, 160, 0.65)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.translate(size / 2, 178);
    for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -68);
        ctx.moveTo(0, -42);
        ctx.lineTo(-18, -58);
        ctx.moveTo(0, -42);
        ctx.lineTo(18, -58);
        ctx.stroke();
    }
    ctx.restore();

    // 顶部英文小字
    ctx.fillStyle = 'rgba(255, 224, 150, 0.72)';
    ctx.font = '500 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(card.top, size / 2, 72);

    // 主祝福语
    ctx.fillStyle = '#fff5d6';
    ctx.font = '600 54px "PingFang SC", "Songti SC", "Microsoft YaHei", serif';
    ctx.fillText(card.main, size / 2, 348);

    // 底部引导副文案
    ctx.fillStyle = 'rgba(255, 232, 180, 0.78)';
    ctx.font = '400 22px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(card.sub, size / 2, 424);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

/**
 * 将用户上传的手机大图等比缩放到 maxSize 以内再转成 Three.js Texture，
 * 避免一次选十几张 1200 万像素照片直接把手机浏览器显存撑爆。
 */
export function createResizedTexture(file, maxSize = 1024) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();

        img.onload = () => {
            URL.revokeObjectURL(url);
            const naturalW = img.naturalWidth || img.width;
            const naturalH = img.naturalHeight || img.height;
            const scale = Math.min(1, maxSize / Math.max(naturalW, naturalH));
            const w = Math.max(1, Math.round(naturalW * scale));
            const h = Math.max(1, Math.round(naturalH * scale));

            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);

            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.needsUpdate = true;
            resolve(texture);
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error(`无法读取 ${file.name}`));
        };

        img.src = url;
    });
}
