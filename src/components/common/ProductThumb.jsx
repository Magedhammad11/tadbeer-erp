import { Laptop, Headphones, Printer, PenTool, Armchair, Router, Coffee, SprayCan, Package } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Maps the `icon` key stored on categories to a lucide icon. */
export const CATEGORY_ICONS = {
  laptop: Laptop,
  headphones: Headphones,
  printer: Printer,
  'pen-tool': PenTool,
  armchair: Armchair,
  router: Router,
  coffee: Coffee,
  'spray-can': SprayCan,
  package: Package,
};

export const CATEGORY_ICON_KEYS = Object.keys(CATEGORY_ICONS);

/** Colored tile with the category icon - used as the product "image". */
export function ProductThumb({ color = '#2549eb', icon = 'package', size = 'md', className }) {
  const Icon = CATEGORY_ICONS[icon] ?? Package;
  const sizes = { sm: 'h-8 w-8 rounded-lg', md: 'h-10 w-10 rounded-xl', lg: 'h-14 w-14 rounded-2xl', xl: 'h-20 w-20 rounded-2xl' };
  const iconSize = { sm: 16, md: 20, lg: 26, xl: 36 }[size];
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center', sizes[size], className)}
      style={{ backgroundColor: `${color}1a`, color }}
      aria-hidden="true"
    >
      <Icon size={iconSize} />
    </span>
  );
}
