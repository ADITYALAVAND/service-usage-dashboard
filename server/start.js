import express from 'express';
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createApi } from './api.js';

const frontend = new URL('../dist/', import.meta.url);
await access(new URL('index.html', frontend));

const app = await createApi();
app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API endpoint not found' });
});
app.use(express.static(fileURLToPath(frontend)));

const port = Number(process.env.PORT ?? 3000);
app.listen(port, '0.0.0.0', () => console.log('ServicePulse listening on port ' + port));
