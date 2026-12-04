import type { AnchorHTMLAttributes, MouseEvent } from 'react';

/** Real link (works with new tab, copy link, no JS) that navigates in-app on a plain click. */
export function Link({ href, onNavigate, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { readonly href: string; readonly onNavigate: () => void }) {
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    rest.onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate();
  }
  return <a href={href} {...rest} onClick={onClick} />;
}
