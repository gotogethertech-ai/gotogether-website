"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

/**
 * next/image with two upgrades used across all photo surfaces:
 *  - a soft shimmer while the photo loads, then a quick fade-in, so cards
 *    never flash blank;
 *  - an automatic fallback (default: illustrated placeholder) if the
 *    remote image fails, so a removed or blocked photo never shows a
 *    broken-image icon.
 */
export function SmartImage({
  fallbackSrc = "/placeholders/scenic-alt.svg",
  className = "",
  alt,
  src,
  ...props
}: ImageProps & { fallbackSrc?: string }) {
  const [failedSrc, setFailedSrc] = useState<ImageProps["src"] | null>(null);
  const [loaded, setLoaded] = useState(false);
  const failed = failedSrc === src;
  const effectiveSrc = failed ? fallbackSrc : src;

  return (
    <Image
      {...props}
      src={effectiveSrc}
      alt={alt}
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (!failed) setFailedSrc(src);
      }}
      // Priority (above-the-fold / LCP) images are never hidden behind the
      // fade — they must paint as soon as the bytes arrive, before hydration.
      className={`${className} transition-opacity duration-500 ${
        props.preload || props.loading === "eager" || loaded || failed ? "opacity-100" : "opacity-0"
      }`}
    />
  );
}
