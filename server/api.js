import express from 'express';
import { readFile } from 'node:fs/promises';
import { cleanUsage } from './clean.js';

export async function createApi() {
  const source = await readFile(new URL('../data/service-usage.json', import.meta.url), 'utf8');
  const usage = cleanUsage(JSON.parse(source.replace(/^\uFEFF/, '')));
  const app = express();
  app.get('/api/usage', (_request, response) => response.json(usage));
  return app;
}

