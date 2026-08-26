import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

let envLoaded = false;

function expandVariables(envObj: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(envObj)) {
    if (typeof value === 'string' && value.includes('${')) {
      process.env[key] = value.replace(/\$\{([^}]+)\}/g, (_, varName) => {
        return process.env[varName] || '';
      });
    }
  }
}

export function loadEnv(): void {
  if (envLoaded) return;

  const currentFilePath = typeof __filename !== 'undefined'
    ? __filename
    : fileURLToPath(import.meta.url);
  const currentDir = path.dirname(currentFilePath);

  // Search candidate directories for .env and .env.local
  const candidateDirs = [
    process.cwd(),
    path.resolve(process.cwd(), '..'),
    path.resolve(process.cwd(), '../..'),
    currentDir,
    path.resolve(currentDir, '..'),
    path.resolve(currentDir, '../..'),
    path.resolve(currentDir, '../../..'),
  ];

  const uniqueDirs = Array.from(new Set(candidateDirs));
  const envFiles = ['.env.local', '.env'];

  for (const dir of uniqueDirs) {
    for (const file of envFiles) {
      const envPath = path.join(dir, file);
      if (fs.existsSync(envPath)) {
        const parsed = dotenv.config({ path: envPath }).parsed;
        if (parsed) {
          expandVariables(parsed);
        }
      }
    }
  }

  // Also expand all existing process.env variables with ${...}
  expandVariables(process.env);

  envLoaded = true;
}

export function getEnv(key: string, defaultValue = ''): string {
  loadEnv();
  return process.env[key] || defaultValue;
}

// Auto-run on import
loadEnv();
