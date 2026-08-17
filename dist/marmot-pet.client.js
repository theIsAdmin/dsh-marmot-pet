// 土拨鼠桌宠 · Client 半端（在浏览器页面中运行）
// 职责：在 shell.overlay 全局悬浮层注册一只可拖拽的土拨鼠，
// 待机呼吸晃动，收到尖叫信号时切换张嘴图 + 震动 + "啊——！！！"气泡，2 秒后恢复。
return {
  inject: ['timer'],
  apply(ctx) {
    const slots = ctx.get('slots')
    if (slots === undefined) return

    styles.insert(`
.marmot-pet {
  position: fixed;
  width: 96px;
  pointer-events: auto;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}
.marmot-pet:active { cursor: grabbing; }
.marmot-pet__img {
  display: block;
  width: 100%;
  filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.26));
  transform-origin: 50% 100%;
  animation: marmot-pet-breathe 3.4s ease-in-out infinite;
  will-change: transform;
}
.marmot-pet--screaming .marmot-pet__img {
  animation: marmot-pet-shake 0.14s linear infinite;
}
.marmot-pet__bubble {
  position: absolute;
  bottom: calc(100% - 4px);
  left: 50%;
  padding: 7px 14px;
  border-radius: 14px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  border: 1px solid var(--dsw-alias-border-l2);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.2);
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 1.5px;
  white-space: nowrap;
  pointer-events: none;
  animation: marmot-pet-bubble-pop 0.32s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}
.marmot-pet__bubble::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  width: 11px;
  height: 11px;
  background: var(--dsw-alias-bg-overlay);
  border-right: 1px solid var(--dsw-alias-border-l2);
  border-bottom: 1px solid var(--dsw-alias-border-l2);
  transform: translate(-50%, -5px) rotate(45deg);
}
@keyframes marmot-pet-breathe {
  0%, 100% { transform: scale(1, 1) rotate(-1.4deg); }
  50% { transform: scale(1.025, 0.982) rotate(1.4deg); }
}
@keyframes marmot-pet-shake {
  0% { transform: translate(0, 0) rotate(-2.2deg) scale(1.07); }
  25% { transform: translate(-2px, 1px) rotate(1.6deg) scale(1.07); }
  50% { transform: translate(2px, -1px) rotate(-1.6deg) scale(1.08); }
  75% { transform: translate(-1px, -1px) rotate(2.2deg) scale(1.07); }
  100% { transform: translate(1px, 1px) rotate(-2.2deg) scale(1.07); }
}
@keyframes marmot-pet-bubble-pop {
  0% { opacity: 0; transform: translateX(-50%) scale(0.3); }
  100% { opacity: 1; transform: translateX(-50%) scale(1); }
}
`)

    // 闭包持有的可变状态（单例桌宠）。
    let isScreaming = false
    let seen = -1
    let drag = null

    function MarmotPet() {
      const [sprites, setSprites] = React.useState(null)
      const [pos, setPos] = React.useState(null)
      const [screaming, setScreaming] = React.useState(false)

      const triggerScream = () => {
        if (isScreaming) return
        isScreaming = true
        setScreaming(true)
        ctx.timeout(() => {
          isScreaming = false
          setScreaming(false)
        }, 2000)
      }

      // 启动时从 Host 拉取精灵图。
      React.useEffect(() => {
        let alive = true
        host.call('sprites').then((res) => {
          if (!alive || res === null || typeof res !== 'object') return
          if (typeof res.idle === 'string' && typeof res.scream === 'string') {
            setSprites({ idle: res.idle, scream: res.scream })
          }
        }).catch(() => {})
        return () => { alive = false }
      }, [])

      // 每秒轮询任务完成计数，增加即尖叫。
      React.useEffect(() => ctx.interval(() => {
        host.call('scream-count').then((res) => {
          const count = res && typeof res.count === 'number' ? res.count : 0
          if (seen === -1) { seen = count; return }
          if (count > seen) {
            seen = count
            triggerScream()
          }
        }).catch(() => {})
      }, 1000), [])

      if (sprites === null) return null

      const style = pos === null
        ? { right: '32px', bottom: '32px' }
        : { left: pos.x + 'px', top: pos.y + 'px' }

      const onPointerDown = (e) => {
        const el = e.currentTarget
        const rect = el.getBoundingClientRect()
        drag = {
          id: e.pointerId,
          dx: e.clientX - rect.left,
          dy: e.clientY - rect.top,
          sx: e.clientX,
          sy: e.clientY,
          moved: false,
        }
        el.setPointerCapture(e.pointerId)
      }
      const onPointerMove = (e) => {
        if (drag === null || e.pointerId !== drag.id) return
        const mx = e.clientX - drag.sx
        const my = e.clientY - drag.sy
        if (!drag.moved && mx * mx + my * my < 25) return
        drag.moved = true
        setPos({ x: e.clientX - drag.dx, y: e.clientY - drag.dy })
      }
      const onPointerUp = (e) => {
        if (drag === null || e.pointerId !== drag.id) return
        const wasClick = !drag.moved
        drag = null
        if (wasClick) triggerScream() // 单击 = 手动触发一次尖叫
      }
      const onPointerCancel = () => { drag = null }

      return React.createElement('div', {
        className: 'marmot-pet' + (screaming ? ' marmot-pet--screaming' : ''),
        style,
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel,
      },
        screaming
          ? React.createElement('div', { className: 'marmot-pet__bubble' }, '啊——！！！')
          : null,
        React.createElement('img', {
          className: 'marmot-pet__img',
          src: 'data:image/webp;base64,' + (screaming ? sprites.scream : sprites.idle),
          draggable: false,
          alt: '土拨鼠',
        }),
      )
    }

    slots.inject('shell.overlay', () => slots.register(
      { name: 'shell.overlay', id: 'marmot-pet', label: '土拨鼠桌宠' },
      () => React.createElement(MarmotPet),
    ))
  },
}
