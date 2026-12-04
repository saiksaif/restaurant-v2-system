import { useEffect, useRef, useState } from "react";

export const DUMMY_BLUE_IMAGE = "/dummy-blue-blur.svg";

export function ProgressiveImage({ src, alt = "", className = "", imgClassName = "", ...props }) {
  const imageSrc = src || DUMMY_BLUE_IMAGE;
  const imageRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [src]);

  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) setLoaded(true);
  }, [imageSrc]);

  const visibleSrc = failed ? DUMMY_BLUE_IMAGE : imageSrc;

  return (
    <span
      className={`relative block overflow-hidden bg-cover bg-center ${className}`}
      style={{ backgroundImage: `url("${DUMMY_BLUE_IMAGE}")` }}
    >
      <img
        {...props}
        ref={imageRef}
        alt={alt}
        className={`h-full w-full object-cover transition-opacity duration-200 ${loaded ? "opacity-100" : "opacity-0"} ${imgClassName}`}
        src={visibleSrc}
        onLoad={(event) => {
          setLoaded(true);
          props.onLoad?.(event);
        }}
        onError={(event) => {
          setFailed(true);
          setLoaded(true);
          props.onError?.(event);
        }}
      />
    </span>
  );
}
