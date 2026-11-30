export function withBasePath(basePath: string, href: string): string {
  if (!basePath || !href.startsWith('/') || href.startsWith('//')) return href;
  return href === '/' ? basePath : `${basePath}${href}`;
}

export function stripBasePath(basePath: string, pathname: string): string {
  if (!basePath) return pathname;
  if (pathname === basePath) return '/';
  return pathname.startsWith(`${basePath}/`) ? pathname.slice(basePath.length) : pathname;
}

export function isActivePath(pathname: string, href: string, home = '/'): boolean {
  if (href === home) return pathname === home;
  return pathname === href || pathname.startsWith(`${href}/`);
}
