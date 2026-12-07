/**
 * 照片模块：本地祝福卡片占位 + 用户相册上传自动替换 + 螺旋排布。
 */
import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { mainGroup } from './scene.js';
import { Particle, particleSystem } from './particle.js';
import { createPlaceholderTexture, createResizedTexture } from './utils.js';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const photoMeshGroup = new THREE.Group();

const FRAME_GEO = new THREE.BoxGeometry(1.4, 1.4, 0.05);
const FRAME_MAT = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.champagneGold,
    metalness: 1.0,
    roughness: 0.1,
});

let layoutQueued = false;
let hasUserPhotos = false;
let lastPickedMesh = null;

export function initPhotos() {
    mainGroup.add(photoMeshGroup);
}

export function photoCount() {
    return photoMeshGroup.children.length;
}

/** 启动时挂上 5 张本地绘制的节日祝福卡片，零外链、秒加载。 */
export function loadInitialPhotos() {
    for (let i = 0; i < CONFIG.photos.placeholderCount; i++) {
        addPhotoToScene(createPlaceholderTexture(i), { isPlaceholder: true });
    }
}

/** 用户第一次上传自己的照片时，自动清掉默认祝福占位卡，只保留真实照片。 */
function clearPlaceholders() {
    for (let i = particleSystem.length - 1; i >= 0; i--) {
        const p = particleSystem[i];
        if (p.type === 'PHOTO' && p.mesh.userData?.isPlaceholder) {
            if (STATE.focusTarget === p.mesh) STATE.focusTarget = null;
            photoMeshGroup.remove(p.mesh);
            disposePhotoGroup(p.mesh);
            particleSystem.splice(i, 1);
        }
    }
    lastPickedMesh = null;
}

function disposePhotoGroup(group) {
    group.children.forEach((child) => {
        if (child.material && child.material !== FRAME_MAT) {
            child.material.map?.dispose();
            child.material.dispose();
        }
        if (child.geometry && child.geometry !== FRAME_GEO) {
            child.geometry.dispose();
        }
    });
}

export function addPhotoToScene(texture, { isPlaceholder = false } = {}) {
    if (photoCount() >= CONFIG.photos.maxCount) {
        texture.dispose();
        return false;
    }

    let width = 1.2;
    let height = 1.2;
    if (texture.image) {
        const aspect = texture.image.width / texture.image.height;
        if (aspect > 1) height = width / aspect;
        else width = height * aspect;
    }

    const frame = new THREE.Mesh(FRAME_GEO, FRAME_MAT);
    frame.scale.set(width / 1.2, height / 1.2, 1);

    const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
    );
    photo.position.z = 0.04;

    const group = new THREE.Group();
    group.userData.isPlaceholder = isPlaceholder;
    group.add(frame, photo);
    group.scale.setScalar(0.8);

    photoMeshGroup.add(group);
    particleSystem.push(new Particle(group, 'PHOTO'));

    queueLayout();
    return true;
}

function queueLayout() {
    if (layoutQueued) return;
    layoutQueued = true;
    queueMicrotask(() => {
        layoutQueued = false;
        updatePhotoLayout();
    });
}

export function updatePhotoLayout() {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    if (!photos.length) return;

    const fullH = CONFIG.particles.treeHeight;
    const h = fullH * 0.9;
    const stepY = h / photos.length;

    photos.forEach((p, i) => {
        const y = -h / 2 + stepY * i + stepY / 2;
        const normalizedH = (y + fullH / 2) / fullH;

        const r = Math.max(CONFIG.particles.treeRadius * (1.0 - normalizedH), 1.0) + 3.0;
        const angle = normalizedH * Math.PI * 2 * CONFIG.photos.loops + i * GOLDEN_ANGLE;

        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    });
}

/** 随机抽一张照片，尽量不连续重复抽到同一张。 */
export function pickRandomPhoto() {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    if (!photos.length) return null;
    if (photos.length === 1) {
        lastPickedMesh = photos[0].mesh;
        return lastPickedMesh;
    }

    const pool = photos.filter((p) => p.mesh !== lastPickedMesh);
    const chosen = pool[Math.floor(Math.random() * pool.length)].mesh;
    lastPickedMesh = chosen;
    return chosen;
}

/**
 * 处理用户从手机相册/电脑选中的图片，返回成功挂上的数量。
 * @returns {Promise<number>}
 */
export async function handleImageUpload(event) {
    const files = Array.from(event.target.files || []).filter(
        (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name)
    );
    event.target.value = '';

    if (!files.length) return 0;

    if (!hasUserPhotos) {
        clearPlaceholders();
        hasUserPhotos = true;
    }

    const room = CONFIG.photos.maxCount - photoCount();
    if (room <= 0) return -1;

    const batch = files.slice(0, room);
    let added = 0;

    for (const file of batch) {
        try {
            const texture = await createResizedTexture(file, CONFIG.photos.maxTextureSize);
            if (addPhotoToScene(texture)) added++;
        } catch (err) {
            console.warn('[tree] 跳过无法读取的图片:', file.name, err);
        }
    }

    return added;
}
