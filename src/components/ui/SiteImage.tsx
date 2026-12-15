import { createContext, useContext } from 'react';
import type { ImgHTMLAttributes } from 'react';
import { imageProps } from '../../data/imageProps';

/**
 * `sizes` defaults to the full viewport: a browser never picks a variant too small to be sharp. Pass a
 * narrower `sizes` wherever the image is laid out smaller, so it downloads less.
 */

/** Lets a parent start loading the images under it ahead of time, however deep they are rendered. */
export const EagerImagesContext = createContext(false);

export function SiteImage({ src = '', sizes = '100vw', loading = 'lazy', decoding = 'async', ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const eager = useContext(EagerImagesContext);
  return <img {...imageProps(src)} sizes={sizes} loading={eager ? 'eager' : loading} decoding={decoding} {...props} />;
}
