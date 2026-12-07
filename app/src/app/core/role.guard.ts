import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';
import { homeFor } from './home-for';
import type { Role } from './models';

/** Lets the route match only for the given roles; otherwise sends the user to their own home. */
export function roleGuard(...roles: Role[]): CanMatchFn {
  return async () => {
    const auth = inject(AuthStore);
    const router = inject(Router);
    await auth.init();
    const role = auth.role();
    if (role && roles.includes(role)) return true;
    return router.parseUrl(homeFor(role));
  };
}

/** Signed-in users skip the login page. */
export const guestGuard: CanMatchFn = async () => {
  const auth = inject(AuthStore);
  await auth.init();
  return auth.role() ? inject(Router).parseUrl(homeFor(auth.role())) : true;
};
