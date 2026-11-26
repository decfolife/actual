import type { ComponentProps } from 'react';

/**
 * The app's icon. It is the installed app's icon file, so artwork supplied in
 * `branding-local/` at build time shows up here too.
 */
export function AppLogo({
  size,
  style,
  ...props
}: ComponentProps<'img'> & { size: number }) {
  return (
    <img
      alt=""
      {...props}
      src="/android-chrome-192x192.png"
      width={size}
      height={size}
      style={{ flexShrink: 0, ...style }}
    />
  );
}
