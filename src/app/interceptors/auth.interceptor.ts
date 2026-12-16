import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.getToken();
  if (!token) return next(req);

  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })).pipe(
    tap({
      error: (e: unknown) => {
        // Sesión vencida. Se compara el token por si el usuario ya entró de nuevo.
        const vencida = e instanceof HttpErrorResponse && e.status === 401;
        if (vencida && !req.url.endsWith('/auth/login') && auth.getToken() === token) auth.logout();
      },
    }),
  );
};
