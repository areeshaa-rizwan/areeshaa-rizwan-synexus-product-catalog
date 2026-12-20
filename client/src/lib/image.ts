const RESPONSIVE_WIDTHS = [400, 800, 1200] as const;

export function isCloudinaryUrl(url: string | undefined | null): boolean {
  return Boolean(url && url.includes('res.cloudinary.com') && url.includes('/image/upload/'));
}

export function getResponsiveImageUrl(url: string, width: number): string {
  if (!isCloudinaryUrl(url)) return url;
  // Avoid double-transforming if transformations already present
  if (/\/image\/upload\/[^/]*f_auto/.test(url)) return url;
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${width},c_limit/`);
}

export function getResponsiveSrcSet(url: string | undefined | null): string | undefined {
  if (!url || !isCloudinaryUrl(url)) return undefined;
  return RESPONSIVE_WIDTHS.map((w) => `${getResponsiveImageUrl(url, w)} ${w}w`).join(', ');
}
