import type { CSSProperties, ReactElement, ReactNode } from 'react';

/**
 * Type surface for the ReactBits InfiniteMenu installed as
 * `components/InfiniteMenu.jsx` by the shadcn registry. The source
 * stays untouched so it can be updated from the registry; this
 * declaration only teaches TypeScript the documented props.
 */
export interface InfiniteMenuItem {
  image: string;
  title?: string;
  description?: string;
  link?: string;
}

export interface InfiniteMenuProps {
  items?: InfiniteMenuItem[];
  count?: number;
  tileSize?: number;
  roundness?: number;
  zoom?: number;
  pullBack?: number;
  stretch?: number;
  inertia?: number;
  autoplay?: number;
  grayscale?: boolean;
  dim?: number;
  intro?: boolean;
  showInfo?: boolean;
  renderInfo?: (
    item: InfiniteMenuItem,
    index: number,
    moving: boolean
  ) => ReactNode;
  theme?: 'dark' | 'light';
  accentColor?: string;
  backgroundColor?: string;
  onActiveChange?: (item: InfiniteMenuItem, index: number) => void;
  onItemClick?: (item: InfiniteMenuItem, index: number) => void;
  className?: string;
  style?: CSSProperties;
}

export default function InfiniteMenu(
  props: InfiniteMenuProps
): ReactElement;
