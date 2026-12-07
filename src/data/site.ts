export const nav = [
  { to: '/your-options', text: 'Your Options' },
  { to: '/how-it-works', text: 'How It Works' },
  { to: '/about', text: 'About' },
  { to: '/faq', text: 'FAQ' },
];

/** Attributes the original site put on links to the page you are on. */
export function current(to: string, path: string) {
  return to === path ? { 'data-status': 'active', 'aria-current': 'page' } : {};
}

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';

/** Button class strings exactly as the original build rendered them. */
export const btn = {
  ghost: `${base.replace('whitespace-nowrap', 'whitespace-nowrap rounded-md text-sm font-medium')} hover:bg-accent hover:text-accent-foreground`,
  review: `${base.replace('whitespace-nowrap', 'whitespace-nowrap rounded-md')} bg-primary text-primary-foreground hover:bg-primary/90 text-[11px] font-semibold h-9 px-4 py-2`,
};
