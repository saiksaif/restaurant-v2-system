"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { BLUE_BLUR_DATA_URL, DUMMY_BLUE_IMAGE } from "../lib/images";

type OptimizedImageProps = Omit<ImageProps, "src" | "placeholder" | "blurDataURL"> & {
  src?: string | null;
};

export function OptimizedImage({ src, alt, ...props }: OptimizedImageProps) {
  const [imageSrc, setImageSrc] = useState(src || DUMMY_BLUE_IMAGE);

  return (
    <Image
      {...props}
      alt={alt}
      src={imageSrc}
      onError={() => setImageSrc(DUMMY_BLUE_IMAGE)}
      placeholder="blur"
      blurDataURL={BLUE_BLUR_DATA_URL}
    />
  );
}
