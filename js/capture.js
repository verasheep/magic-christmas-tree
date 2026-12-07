/**
 * 将当前 3D 画面导出成干净的高清 PNG（支持电脑直接下载 + 手机/微信内弹窗长按保存）。
 */
import { composer, renderer } from './scene.js';

const TITLE = 'Merry Christmas';
const WATERMARK = '3D Magic Christmas Tree';

/**
 * 渲染并返回高清 PNG DataURL 与文件名。
 * @returns {{ dataUrl: string, filename: string } | null}
 */
export function captureImage() {
    const gl = renderer.domElement;

    composer.render();

    const canvas = document.createElement('canvas');
    canvas.width = gl.width;
    canvas.height = gl.height;
    const ctx = canvas.getContext('2d');

    ctx.drawImage(gl, 0, 0);
    drawTitle(ctx, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/png');
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    return {
        dataUrl,
        filename: `christmas-tree-${stamp}.png`,
    };
}

function drawTitle(ctx, width, height) {
    const base = Math.min(width, height);
    const scale = base / 900;

    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(252, 238, 167, 0.5)';
    ctx.shadowBlur = 32 * scale;

    const size = Math.round(52 * scale);
    ctx.font = `400 ${size}px Georgia, "Songti SC", "Times New Roman", serif`;

    const topY = Math.round(56 * scale);
    const gradient = ctx.createLinearGradient(0, topY, 0, topY + size);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(1, '#eebb66');
    ctx.fillStyle = gradient;
    ctx.fillText(TITLE, width / 2, topY + size);

    ctx.shadowBlur = 0;
    ctx.font = `400 ${Math.round(14 * scale)}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.fillStyle = 'rgba(212, 175, 55, 0.42)';
    ctx.textAlign = 'right';
    ctx.fillText(WATERMARK, width - 24 * scale, height - 22 * scale);
}
