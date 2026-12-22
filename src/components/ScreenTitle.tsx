import { useRef } from 'react';
import { useScreenTitle } from '../hooks/screen';

/** A screen's title in its top bar; the focus starts there when the screen opens. */
export function ScreenTitle({ id, children }: { id?: string; children: string }) {
  const title = useRef<HTMLHeadingElement>(null);
  useScreenTitle(title);
  return <h1 ref={title} className="topbar-title" id={id} tabIndex={-1}>{children}</h1>;
}
