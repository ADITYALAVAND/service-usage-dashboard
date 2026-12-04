import { createServer } from 'vite';
import { createApi } from './api.js';

try {
  const api = await createApi();
  const frontend = await createServer({
    plugins: [{
      name: 'local-usage-api',
      configureServer(server) {
        server.middlewares.use(api);
      },
    }],
  });
  await frontend.listen();
  frontend.printUrls();
} catch (error) {
  console.error('Dashboard startup failed:', error.message);
  process.exit(1);
}

