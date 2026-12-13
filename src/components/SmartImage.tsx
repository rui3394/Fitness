import { useEffect, useRef, useState } from 'react'

interface Props {
  src: string
  alt: string
  /** 宽高比（避免懒加载时布局抖动） */
  ratio?: number
  className?: string
  onClick?: () => void
}

/** 懒加载图片：骨架屏占位 + 加载失败兜底 */
export function SmartImage({ src, alt, ratio, className = '', onClick }: Props) {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const imgRef = useRef<HTMLImageElement>(null)
  const interactive = !!onClick && state === 'ok'

  // 切换 src 时重置状态；命中缓存时浏览器不会再触发 onLoad，需主动检查
  useEffect(() => {
    setState('loading')
    const img = imgRef.current
    if (img?.complete) setState(img.naturalWidth > 0 ? 'ok' : 'error')
  }, [src])

  return (
    <div
      className={`relative overflow-hidden bg-raised ${interactive ? 'group cursor-zoom-in' : ''} ${className}`}
      style={ratio ? { aspectRatio: String(ratio) } : undefined}
      onClick={interactive ? onClick : undefined}
      role={interactive ? 'button' : undefined}
      aria-label={interactive ? `放大查看：${alt}` : undefined}
    >
      {state === 'loading' && <div className="skeleton absolute inset-0" aria-hidden="true" />}
      {state !== 'error' && (
        <img
          ref={imgRef}
          key={src}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setState('ok')}
          onError={() => setState('error')}
          className={`h-full w-full object-cover transition duration-300 ${state === 'ok' ? 'opacity-100' : 'opacity-0'} ${interactive ? 'group-hover:scale-[1.03]' : ''}`}
        />
      )}
      {state === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-3 text-center text-xs text-muted" role="alert">
          <span className="text-base">🖼️</span>
          <span>图片加载失败</span>
        </div>
      )}
      {interactive && (
        <span className="absolute right-2 top-2 rounded bg-black/55 px-1.5 py-0.5 text-[11px] text-white opacity-0 transition group-hover:opacity-100">放大</span>
      )}
    </div>
  )
}

export function ratioOf(width: number, height: number): number | undefined {
  return width > 0 && height > 0 ? width / height : undefined
}
