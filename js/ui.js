/**
 * 界面交互：底部悬浮控制栏、照片上传、按需手势开关、隐藏 UI、长按存图弹窗、首次引导。
 */
import { STATE } from './config.js';
import { handleImageUpload, pickRandomPhoto, photoCount } from './photos.js';
import { captureImage } from './capture.js';
import { startGestures, stopGestures, isGesturesRunning } from './gestures.js';
import { isDemoMode } from './demo.js';

const SEEN_KEY = 'magic-christmas-tree-mobile:onboarded';

let statusEl = null;
let debugEl = null;
let onboardingEl = null;
let toastEl = null;
let toastTimer = null;
let gestureBtn = null;
let restoreUiBtn = null;
let saveModalEl = null;
let savePreviewImg = null;
let saveDownloadLink = null;
let modeButtons = [];

export function initUI() {
    statusEl = document.getElementById('status-info');
    debugEl = document.getElementById('debug-info');
    onboardingEl = document.getElementById('onboarding');
    toastEl = document.getElementById('toast');
    gestureBtn = document.getElementById('gesture-btn');
    restoreUiBtn = document.getElementById('restore-ui-btn');
    saveModalEl = document.getElementById('save-modal');
    savePreviewImg = document.getElementById('save-preview-img');
    saveDownloadLink = document.getElementById('save-download-link');
    modeButtons = Array.from(document.querySelectorAll('.dock-btn[data-mode]'));

    // 底部模式切换按钮
    document.getElementById('mode-tree-btn').addEventListener('click', () => setMode('TREE'));
    document.getElementById('mode-scatter-btn').addEventListener('click', () => setMode('SCATTER'));
    document.getElementById('mode-focus-btn').addEventListener('click', () => {
        STATE.mode = 'FOCUS';
        STATE.focusTarget = pickRandomPhoto();
        syncModeButtons();
    });

    // 挂照片
    document.getElementById('file-input').addEventListener('change', onPhotoSelect);

    // 隔空手势开关
    gestureBtn.addEventListener('click', onToggleGestures);

    // 顶部工具按钮
    document.getElementById('save-btn').addEventListener('click', onSave);
    document.getElementById('hide-ui-btn').addEventListener('click', () => toggleHideUI(true));
    restoreUiBtn.addEventListener('click', () => toggleHideUI(false));
    document.getElementById('help-btn').addEventListener('click', () => toggleOnboarding(true));
    document.getElementById('onboarding-close').addEventListener('click', () => toggleOnboarding(false));

    // 保存图片弹窗关闭
    document.getElementById('save-modal-close').addEventListener('click', () => {
        saveModalEl.hidden = true;
    });
    saveModalEl.addEventListener('click', (e) => {
        if (e.target === saveModalEl) saveModalEl.hidden = true;
    });

    window.addEventListener('keydown', onKeyDown);

    syncModeButtons();
    if (!isDemoMode() && !hasSeenOnboarding()) toggleOnboarding(true);
}

export function setMode(mode) {
    STATE.mode = mode;
    STATE.focusTarget = mode === 'FOCUS' ? pickRandomPhoto() : null;
    syncModeButtons();
}

export function syncModeButtons() {
    modeButtons.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.mode === STATE.mode);
    });
}

async function onPhotoSelect(event) {
    showToast('正在挂上照片…');
    const added = await handleImageUpload(event);
    if (added > 0) {
        showToast(`已挂上 ${added} 张照片（共 ${photoCount()} 张），点「抽照片」可放大看 ✨`, 3200);
    } else if (added === -1) {
        showToast('树上已经挂满 60 张照片啦 ✨');
    } else {
        showToast('未读取到可用图片，试试 JPG / PNG 照片～');
    }
}

async function onToggleGestures() {
    if (isGesturesRunning()) {
        stopGestures();
        updateGestureBtn(false);
        showToast('已关闭隔空手势');
        return;
    }

    gestureBtn.disabled = true;
    const ok = await startGestures();
    gestureBtn.disabled = false;
    updateGestureBtn(ok);
}

function updateGestureBtn(active) {
    gestureBtn.classList.toggle('is-active', active);
    gestureBtn.setAttribute('aria-pressed', String(active));
    const label = gestureBtn.querySelector('.dock-label');
    if (label) label.textContent = active ? '关手势' : '开手势';
}

function toggleHideUI(hide) {
    document.body.classList.toggle('ui-hidden-all', hide);
    restoreUiBtn.hidden = !hide;
}

/* ---------- 首次引导 ---------- */

function hasSeenOnboarding() {
    try {
        return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
        return false;
    }
}

function toggleOnboarding(show) {
    if (!onboardingEl) return;
    onboardingEl.hidden = !show;
    if (show) return;
    try {
        localStorage.setItem(SEEN_KEY, '1');
    } catch {}
}

/* ---------- 保存高清图 ---------- */

function onSave() {
    try {
        const result = captureImage();
        if (!result) {
            showToast('截图生成失败，请重试');
            return;
        }
        savePreviewImg.src = result.dataUrl;
        saveDownloadLink.href = result.dataUrl;
        saveDownloadLink.download = result.filename;
        saveModalEl.hidden = false;
    } catch (err) {
        console.error('[tree] 保存图片失败', err);
        showToast('截图失败，请直接用手机截屏～');
    }
}

/* ---------- 桌面快捷键 ---------- */

function onKeyDown(e) {
    if (e.target instanceof HTMLInputElement) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isDemoMode()) return;

    if (e.key === 'Escape') {
        toggleOnboarding(false);
        saveModalEl.hidden = true;
        return;
    }

    switch (e.key.toLowerCase()) {
        case 'h':
            toggleHideUI(!document.body.classList.contains('ui-hidden-all'));
            break;
        case 'd':
            document.body.classList.toggle('debug-visible');
            break;
        case 't':
            setMode('TREE');
            break;
        case 's':
            setMode('SCATTER');
            break;
    }
}

/* ---------- Toast & 状态 ---------- */

export function showToast(text, duration = 2600) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toastEl.classList.remove('is-visible');
    }, duration);
}

export function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
}

export function setDebug(text) {
    if (debugEl) debugEl.textContent = text;
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 650);
}
