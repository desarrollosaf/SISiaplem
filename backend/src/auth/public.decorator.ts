import { SetMetadata } from '@nestjs/common';

export const PUBLIC_KEY = 'public';

/** Deja una ruta fuera del inicio de sesión obligatorio. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);
