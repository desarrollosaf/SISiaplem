// Proxy del servidor de desarrollo: el front llama a /seaplem/backend/... (igual que en
// producción) y aquí se reenvía al backend de Nest quitando ese prefijo.
const backendHost = process.env.BACKEND_HOST || 'localhost';
const backendPort = process.env.BACKEND_PORT || '3050';

module.exports = {
  '/seaplem/backend': {
    target: `http://${backendHost}:${backendPort}`,
    changeOrigin: true,
    pathRewrite: { '^/seaplem/backend': '' },
  },
};
