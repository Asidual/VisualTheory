import { Fragment, type ReactNode } from 'react';

/** Renders the "_ref" of "π_ref" as a real subscript: plain text strings never carry underscores to the reader. */
export function withSub(text: string): ReactNode {
  const parts = text.split('_ref');
  return parts.map((part, i) => (
    <Fragment key={i}>
      {part}
      {i < parts.length - 1 && <sub>ref</sub>}
    </Fragment>
  ));
}
