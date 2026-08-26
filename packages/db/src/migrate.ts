import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sql from './client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runMigrations() {
  console.log('🔄 Checking database connection and migrations...');

  try {
    // 1. Ensure schema_migrations table exists
    await sql`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        migration_name VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `;

    // 2. Fetch applied migrations
    const appliedRows = await sql<{ migration_name: string }[]>`
      SELECT migration_name FROM schema_migrations ORDER BY id ASC
    `;
    const appliedSet = new Set(appliedRows.map((r) => r.migration_name));

    // 3. Read migration files
    const migrationsDir = path.resolve(__dirname, '../migrations');
    if (!fs.existsSync(migrationsDir)) {
      console.log('⚠️ Migrations directory not found:', migrationsDir);
      return;
    }

    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    let appliedCount = 0;

    for (const file of files) {
      if (appliedSet.has(file)) {
        continue;
      }

      console.log(`⏳ Applying migration: ${file}...`);
      const filePath = path.join(migrationsDir, file);
      const sqlContent = fs.readFileSync(filePath, 'utf-8');

      await sql.begin(async (trx) => {
        await trx.unsafe(sqlContent);
        await trx`
          INSERT INTO schema_migrations (migration_name)
          VALUES (${file})
        `;
      });

      console.log(`✅ Applied: ${file}`);
      appliedCount++;
    }

    if (appliedCount === 0) {
      console.log('✨ All migrations are already up to date.');
    } else {
      console.log(`🎉 Successfully applied ${appliedCount} migration(s).`);
    }
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Allow standalone execution: npx tsx src/migrate.ts
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(() => sql.end())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
