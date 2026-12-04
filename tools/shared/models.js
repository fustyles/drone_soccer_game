/*
 * 作者：法蘭斯 (台灣高雄)
 * 網站：https://github.com/fustyles
 */
// ============================================================
// 共用模型（MODELS）：無人機護籠、機尾燈、球網貼圖、人工草皮
// 只依賴 THREE，不讀寫遊戲狀態；所有遊戲共用同一份（見 tools/shared/models.js）。
// ============================================================

// 測地線球型護籠：高階細分二十面體的邊線組成細密網格，內部機身清晰可見。回傳 { group, material }
function createDroneCage(radius, colorHex) {
    const group = new THREE.Group();
    group.userData.perfDrone = true;   // 標記為無人機（PERF 烤固定陰影時會暫時隱藏）
    const material = new THREE.MeshStandardMaterial({
        color: colorHex, emissive: colorHex, emissiveIntensity: 0.08,
        metalness: 0.15, roughness: 0.4, transparent: true, opacity: 0.92
    });
    const CAGE_DETAIL = 3;                       // 細分層級：3 = 密集的小三角網格
    const icoGeo = new THREE.IcosahedronGeometry(radius, CAGE_DETAIL);
    const edgesGeo = new THREE.EdgesGeometry(icoGeo, 1);
    const posAttr = edgesGeo.attributes.position;
    const rodRadius = radius * 0.010;            // 桿件很細，形成通透的細網
    const rodGeometries = [];
    const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), mid = new THREE.Vector3();
    const dir = new THREE.Vector3(), quat = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const matrix = new THREE.Matrix4(), unit = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < posAttr.count; i += 2) {
        p1.fromBufferAttribute(posAttr, i);
        p2.fromBufferAttribute(posAttr, i + 1);
        dir.subVectors(p2, p1);
        const len = dir.length();
        if (len < 1e-6) continue;
        mid.addVectors(p1, p2).multiplyScalar(0.5);
        quat.setFromUnitVectors(up, dir.normalize());
        matrix.compose(mid, quat, unit);
        const rodGeo = new THREE.CylinderGeometry(rodRadius, rodRadius, len, 5, 1);
        rodGeo.applyMatrix4(matrix);
        rodGeometries.push(rodGeo);
    }
    // 所有細桿合併為單一網格，避免數百個獨立網格拖累效能；合併工具不可用時逐一建立
    if (THREE.BufferGeometryUtils && rodGeometries.length) {
        const cageMesh = new THREE.Mesh(THREE.BufferGeometryUtils.mergeBufferGeometries(rodGeometries, false), material);
        cageMesh.castShadow = true;
        group.add(cageMesh);
        rodGeometries.forEach(g => g.dispose());
    } else {
        rodGeometries.forEach(g => { const mesh = new THREE.Mesh(g, material); mesh.castShadow = true; group.add(mesh); });
    }
    icoGeo.dispose();
    edgesGeo.dispose();
    return { group, material };
}

// 機尾燈：固定在機身正後方的尾桿末端，燈珠＋三層光暈＋點光源，讓操作者一眼判別機頭／機尾。回傳 { group, beaconMat, beaconLight }
function createTailBeacon() {
    const group = new THREE.Group();
    const finLength = 0.07;   // 尾桿沿 -Z 向後伸出，讓燈座凸出於護籠之外
    const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.014, finLength),
        new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.6, roughness: 0.45 }));
    fin.position.set(0, 0.02, -finLength / 2);
    fin.castShadow = true;
    group.add(fin);

    const beaconPos = new THREE.Vector3(0, 0.02, -finLength);
    const baseColor = new THREE.Color(0xff1a1a);
    const beaconRadius = 0.022 / 3;
    const beaconMat = new THREE.MeshBasicMaterial({ color: baseColor.clone() });
    beaconMat.userData.baseColor = baseColor;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(beaconRadius, 12, 12), beaconMat);
    beacon.position.copy(beaconPos);
    group.add(beacon);

    // 光暈：多層半透明球體＋加成混合，模擬柔光暈染
    const haloMats = [];
    [{ scale: 2.4, opacity: 0.4 }, { scale: 4.0, opacity: 0.2 }, { scale: 6.0, opacity: 0.09 }].forEach(layer => {
        const haloMat = new THREE.MeshBasicMaterial({
            color: baseColor.clone(), transparent: true, opacity: layer.opacity,
            blending: THREE.AdditiveBlending, depthWrite: false
        });
        haloMat.userData.baseOpacity = layer.opacity;
        const halo = new THREE.Mesh(new THREE.SphereGeometry(beaconRadius * layer.scale, 10, 10), haloMat);
        halo.position.copy(beaconPos);
        group.add(halo);
        haloMats.push(haloMat);
    });
    beaconMat.userData.haloMats = haloMats;

    const beaconLight = new THREE.PointLight(0xff1a1a, 2.2, 1.1, 2);
    beaconLight.position.copy(beaconPos);
    group.add(beaconLight);
    return { group, beaconMat, beaconLight };
}

// 機尾燈固定常亮（不閃爍，避免操作者分心）；亮度乘上 setTailBeaconColor 設定的加強倍數
function updateTailBeacon(beaconMat, beaconLight) {
    if (!beaconMat) return;
    beaconMat.color.copy(beaconMat.userData.baseColor);
    if (beaconLight) beaconLight.intensity = 1.2 * (beaconLight.userData.boost || 1);
}

// 變更機尾燈顏色；boost 加強光暈與點光源（藍光在暗場中視覺亮度偏低，藍色尾燈用 2.2 倍）
function setTailBeaconColor(beaconMat, beaconLight, colorHex, boost = 1) {
    if (!beaconMat) return;
    const newColor = new THREE.Color(colorHex);
    beaconMat.userData.baseColor = newColor;
    beaconMat.color.copy(newColor);
    if (beaconMat.userData.haloMats) beaconMat.userData.haloMats.forEach(h => {
        if (h.userData.baseOpacity === undefined) h.userData.baseOpacity = h.opacity;
        h.color.copy(newColor);
        h.opacity = Math.min(1, h.userData.baseOpacity * boost);
    });
    if (beaconLight) { beaconLight.color.copy(newColor); beaconLight.userData.boost = boost; }
}

// 防護格網貼圖：透明底、亮綠色格線，以 RepeatWrapping 鋪滿網面
function createNetTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
}

// 綠色人工草皮材質（w × d 公尺）。草皮主要靠自發光呈現顏色，數值經實測校準：
//   base 草皮底色、diffuse 受場館燈光影響的程度、glow 自發光強度、stripes 每 0.5 公尺一條深淺條紋
//   燈光較強的關卡（白色主燈＋青綠穹頂光會把草皮洗成淡薄荷色）改用低 diffuse ＋較飽和的底色
function createTurfMaterial(w, d, { base = '#156a25', diffuse = 1, glow = 0.8, stripes = false } = {}) {
    const pxPerM = 128;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(64, Math.round(w * pxPerM));
    canvas.height = Math.max(64, Math.round(d * pxPerM));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (stripes) {
        const stripe = pxPerM * 0.5;
        ctx.fillStyle = 'rgba(0,0,0,0.13)';
        for (let y = 0; y < canvas.height; y += stripe * 2) ctx.fillRect(0, y, canvas.width, stripe);
    }
    // 細微草紋雜點
    const dots = Math.round(canvas.width * canvas.height / 115);
    for (let i = 0; i < dots; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,40,0,0.07)';
        ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 1, 2);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 8;
    return new THREE.MeshStandardMaterial({
        map: texture, roughness: 0.85, metalness: 0.0,
        // 部分自發光：場館燈光偏暗時仍維持綠色，同時保留燈光與陰影的明暗變化
        emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: glow,
        color: new THREE.Color(diffuse, diffuse, diffuse),
        side: THREE.DoubleSide
    });
}
