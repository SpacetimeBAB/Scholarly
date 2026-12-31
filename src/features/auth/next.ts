// Where to go after signing in. Only these pages, so a crafted link can't send anyone off the site.
export const afterLogin = (next: string | null | undefined) => (next === '/profile' ? '/profile' : '/dashboard');
