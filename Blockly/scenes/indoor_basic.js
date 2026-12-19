// ============================================================
// 場內布置：基本場地（無布置）
//   場內布置是放在 3m × 6m 網籠裡的物件組（障礙物、目標物、標記…），可以附碰撞盒。
//   要做新的布置：複製這個檔案改 id、name 與 build()，再在主網頁加一行 <script>。
//
//   build(ctx) 可用的工具（座標一律用「場地座標」：X 西→東 -1.5～1.5、Y 南→北 -3～3，單位公尺）：
//     ctx.addBox({ x, y, w, d, h, z, color, name, collide, opacity })
//         放一個方塊：中心在 (x, y)，寬 w（東西向）、深 d（南北向）、高 h，底部離地 z（預設 0）
//         collide 預設 true：無人機撞到會反彈，並觸發「碰撞」積木（位置名稱＝name）
//     ctx.addCollider({ x, y, w, d, h, z, name })   只加碰撞盒（自己做的造型可搭配使用）
//     ctx.addGate({ name, x, y, z, w, h, heading })  關卡門的穿越偵測區（看不見、不碰撞）：中心 (x, y)、開口底部離地 z、開口寬 w 高 h，
//         heading＝正面朝向（180＝面向南邊起點）。可用「已穿過物件 [name]？」「穿越次數」「重設穿越紀錄」積木判斷
//     ctx.group      自己建立的 THREE 物件請加到這個群組
//     ctx.toWorld(x, y) → { x, z }   場地座標轉成 three.js 世界座標
//     ctx.field      { width: 3, length: 6, height: 3 }
//     ctx.util       { mulberry32, tint, canvasTex, merge }（見 scene_registry.js）
//
//   範例（放進 build 裡即可看到效果）：
//     ctx.addBox({ x: 0, y: 1, w: 0.6, d: 0.6, h: 1.2, color: 0x3b82f6, name: '藍色柱子' });
//     ctx.addBox({ x: -0.8, y: -1, w: 0.4, d: 0.4, h: 0.4, z: 1.6, color: 0xf59e0b, name: '懸空方塊' });
// ============================================================
DroneScenes.registerIndoor({
    id: 'basic',
    name: L('基本場地（無布置）'),
    build(ctx) {
        // 目前沒有放置物件
    }
});
