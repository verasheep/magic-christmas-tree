/**
 * MediaPipe 隔空手势识别（按需启动，本地内置模型，手机前置镜头适配）。
 */
import { CONFIG, STATE } from './config.js';
import { pickRandomPhoto } from './photos.js';
import { setStatus, setDebug, syncModeButtons, showToast } from './ui.js';

const WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm';
const MODEL_PATH = './models/hand_landmarker.task';

const MODE_LABEL = {
    TREE: '握拳 · 聚成树',
    SCATTER: '张开 · 星云',
    FOCUS: '捏合 · 看照片',
};

const ERROR_LIMIT = 30;

let handLandmarker = null;
let video = null;
let mediaStream = null;
let rafId = 0;
let lastVideoTime = -1;
let consecutiveErrors = 0;
let running = false;

export function isGesturesRunning() {
    return running;
}

/** @returns {Promise<boolean>} */
export async function startGestures() {
    if (running) return true;

    const wrapper = document.getElementById('webcam-wrapper');
    video = document.getElementById('webcam');

    if (!navigator.mediaDevices?.getUserMedia) {
        showToast('当前浏览器不支持摄像头，用底部按钮和手指滑动一样能玩哦～');
        return false;
    }

    if (wrapper) wrapper.hidden = false;
    setStatus('正在启动前置镜头…');

    try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: 'user',
                width: { ideal: 640 },
                height: { ideal: 480 },
                frameRate: { ideal: 30 },
            },
            audio: false,
        });
        video.srcObject = mediaStream;
        await video.play();
    } catch (err) {
        console.warn('[tree] 摄像头不可用', err);
        cleanupStream();
        if (wrapper) wrapper.hidden = true;
        showToast('未能开启摄像头（微信内可点右上角用系统浏览器打开）');
        return false;
    }

    if (!handLandmarker) {
        setStatus('正在加载手势模型…');
        try {
            const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
            const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
            try {
                handLandmarker = await HandLandmarker.createFromOptions(vision, {
                    baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
                    runningMode: 'VIDEO',
                    numHands: 1,
                });
            } catch {
                // 部分手机 WebGL 上下文紧张时回退 CPU delegate
                handLandmarker = await HandLandmarker.createFromOptions(vision, {
                    baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
                    runningMode: 'VIDEO',
                    numHands: 1,
                });
            }
        } catch (err) {
            console.warn('[tree] 手势模型加载失败', err);
            cleanupStream();
            if (wrapper) wrapper.hidden = true;
            showToast('手势模型加载失败，可继续用触控按钮玩～');
            return false;
        }
    }

    running = true;
    STATE.gesturesActive = true;
    consecutiveErrors = 0;
    lastVideoTime = -1;
    setStatus('镜头已开启，伸手试试');
    showToast('隔空手势已开启：✊聚树 · 🖐️散星云 · 🤏抽照片');
    predictWebcam();
    return true;
}

export function stopGestures() {
    running = false;
    STATE.gesturesActive = false;
    STATE.hand.detected = false;

    if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
    }

    cleanupStream();

    const wrapper = document.getElementById('webcam-wrapper');
    if (wrapper) wrapper.hidden = true;
    setDebug('—');
}

function cleanupStream() {
    if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
        mediaStream = null;
    }
    if (video) {
        video.srcObject = null;
    }
}

function predictWebcam() {
    if (!running) return;
    rafId = requestAnimationFrame(predictWebcam);

    if (!handLandmarker || !video || video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;

    try {
        processGestures(handLandmarker.detectForVideo(video, performance.now()));
    } catch (err) {
        if (++consecutiveErrors === ERROR_LIMIT) {
            console.warn(`[tree] 手势识别连续 ${ERROR_LIMIT} 帧出错`, err);
            setStatus('手势识别异常 · 可用触控操作');
        }
        return;
    }

    consecutiveErrors = 0;
}

function processGestures(result) {
    if (!result.landmarks?.length) {
        STATE.hand.detected = false;
        setStatus('未检测到手');
        setDebug('—');
        return;
    }

    const lm = result.landmarks[0];
    const wrist = lm[0];
    const middleMCP = lm[9];

    const handSize = Math.hypot(middleMCP.x - wrist.x, middleMCP.y - wrist.y);
    if (handSize < CONFIG.gestures.minHandSize) {
        STATE.hand.detected = false;
        return;
    }

    STATE.hand.detected = true;
    STATE.hand.x = -(middleMCP.x - 0.5) * 2;
    STATE.hand.y = (middleMCP.y - 0.5) * 2;

    const tips = [lm[8], lm[12], lm[16], lm[20]];
    const avgTipDist =
        tips.reduce((sum, t) => sum + Math.hypot(t.x - wrist.x, t.y - wrist.y), 0) / tips.length;

    const extensionRatio = avgTipDist / handSize;
    const pinchRatio = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / handSize;

    setDebug(`size ${handSize.toFixed(3)} · ext ${extensionRatio.toFixed(2)} · pinch ${pinchRatio.toFixed(2)}`);

    const g = CONFIG.gestures;
    const prevMode = STATE.mode;

    if (extensionRatio < g.fistExtensionRatio) {
        STATE.mode = 'TREE';
        STATE.focusTarget = null;
    } else if (pinchRatio < g.pinchRatio) {
        if (STATE.mode !== 'FOCUS') {
            STATE.mode = 'FOCUS';
            STATE.focusTarget = pickRandomPhoto();
        }
    } else if (extensionRatio > g.openExtensionRatio) {
        STATE.mode = 'SCATTER';
        STATE.focusTarget = null;
    }

    if (STATE.mode !== prevMode) syncModeButtons();
    setStatus(MODE_LABEL[STATE.mode] ?? STATE.mode);
}
