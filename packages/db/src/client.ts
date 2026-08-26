import postgres from 'postgres';
import { loadEnv, getEnv } from './env';

loadEnv();

function getConnectionString(): string {
  const host = getEnv('UBUNTU_HOST_IP', 'localhost');
  const rawConn = getEnv('DATABASE_URL');
  if (rawConn) return rawConn;

  const user = getEnv('POSTGRES_USER', 'postgres');
  const pass = getEnv('POSTGRES_PASSWORD', 'postgres');
  const port = getEnv('POSTGRES_PORT', '5432');
  const db = getEnv('POSTGRES_DB', 'ai_video_gen');
  return `postgres://${user}:${pass}@${host}:${port}/${db}`;
}

export const sql = postgres(getConnectionString(), {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
  transform: {
    undefined: null,
  },
});

export default sql;
