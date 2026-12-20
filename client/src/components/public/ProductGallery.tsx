import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Package } from 'lucide-react';
import type { MediaAssetDTO } from '../../types/api';
import { getResponsiveImageUrl, getResponsiveSrcSet } from '../../lib/image';

export function ProductGallery({
  images,
  productTitle
}: {
  images: Array<MediaAssetDTO & { order: number; isCover: boolean }>;
  productTitle: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [images]);

  const count = images.length;
  const goPrev = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((idx) => (idx - 1 + count) % count);
  }, [count]);

  const goNext = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((idx) => (idx + 1) % count);
  }, [count]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIndex(Math.max(0, count - 1));
    }
  };

  if (count === 0) {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-lg border border-line bg-surface text-ink-muted">
        <Package className="h-12 w-12" strokeWidth={1.25} />
      </div>
    );
  }

  const active = images[activeIndex] ?? images[0];

  return (
    <div
      className="space-y-3 focus:outline-none"
      tabIndex={0}
      onKeyDown={onKeyDown}
      role="region"
      aria-roledescription="carousel"
      aria-label={`${productTitle} image gallery`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-line bg-surface">
        <img
          src={getResponsiveImageUrl(active.url, 1200)}
          srcSet={getResponsiveSrcSet(active.url)}
          sizes="(max-width: 1024px) 100vw, 50vw"
          alt={active.altText || productTitle}
          className="h-full w-full object-cover"
        />

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md border border-line bg-sidebar/90 text-ink transition-colors hover:border-line-strong hover:bg-elevated cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md border border-line bg-sidebar/90 text-ink transition-colors hover:border-line-strong hover:bg-elevated cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="absolute bottom-3 right-3 rounded border border-line bg-sidebar/90 px-2 py-0.5 font-mono text-[11px] text-ink tabular-nums">
              {activeIndex + 1} / {count}
            </div>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Product thumbnails">
          {images.map((img, idx) => (
            <button
              key={`${img.id}-${idx}`}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              aria-label={`View image ${idx + 1}: ${img.altText || productTitle}`}
              onClick={() => setActiveIndex(idx)}
              className={`h-16 w-20 shrink-0 overflow-hidden rounded-md border-2 transition-all cursor-pointer ${
                idx === activeIndex
                  ? 'border-accent opacity-100'
                  : 'border-line opacity-60 hover:opacity-100'
              }`}
            >
              <img
                src={getResponsiveImageUrl(img.url, 400)}
                alt={img.altText || `${productTitle} thumbnail ${idx + 1}`}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
