import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';

async function main() {
  const host = process.env.DB_HOST || 'localhost';
  const port = Number(process.env.DB_PORT || 3306);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const dbName = process.env.DB_NAME || 'border';

  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true,
    timezone: 'Z',
  });

  try {
    console.log(`Connected to MySQL at ${host}:${port}. Applying schema for database "${dbName}"...`);
    const schemaPath = path.resolve(process.cwd(), 'database', 'schema.sql');
    const schemaSql = await fs.readFile(schemaPath, 'utf8');
    await connection.query(schemaSql);

    // Apply any incremental migrations in database/migrations sorted by filename
    const migrationsDir = path.resolve(process.cwd(), 'database', 'migrations');
    try {
      const files = (await fs.readdir(migrationsDir))
        .filter((f) => f.endsWith('.sql'))
        .sort();
      for (const file of files) {
        const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
        if (sql.trim()) {
          console.log(`Applying migration: ${file}`);
          await connection.query(sql);
        }
      }
    } catch {
      // migrations directory optional if empty
    }

    console.log('Database schema and migrations applied successfully.');
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
