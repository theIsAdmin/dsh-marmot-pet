// 土拨鼠桌宠 · Host 半端（在 DSH Node.js 进程中运行）
// 职责：监听 agent/status 事件统计"任务完成"次数，并向 Client 提供尖叫信号与精灵图。
// 下面一行的占位符由 tools/build.py 替换为 assets/*.webp 的 base64 内容，
// 使发布产物自包含、不依赖任何本地文件路径。
const SPRITES_B64 = __MARMOT_SPRITES_B64__

return {
  apply(ctx) {
    // 任务完成信号：agent 一轮回复结束、状态转为 idle 时计数 +1。
    // 该事件按 scope 过滤分发，只会统计当前会话的 agent。
    let count = 0
    ctx.on('agent/status', (payload) => {
      if (payload && payload.status === 'idle') count += 1
    })

    // Client 每秒轮询尖叫计数，发现增加就播放尖叫动画。
    harness.handle('scream-count', () => ({ count }))

    // Client 启动时拉取精灵图（base64，可直接拼 data URI）。
    harness.handle('sprites', () => SPRITES_B64)
  },
}
