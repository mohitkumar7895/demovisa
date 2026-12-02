import 'dotenv/config';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.error(
      'ADMIN_EMAIL and ADMIN_PASSWORD must be set in environment variables to create the initial Super Admin.'
    );
    process.exit(1);
  }
  if (password.length < 12) {
    console.error('ADMIN_PASSWORD must be at least 12 characters long.');
    process.exit(1);
  }

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'border',
    timezone: 'Z',
  });

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const uuid = crypto.randomUUID();

    const [existing] = await connection.execute<mysql.RowDataPacket[]>(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    let userId: number;
    if (existing.length > 0) {
      userId = Number(existing[0].id);
      await connection.execute(
        `UPDATE users SET password_hash = ?, user_type = 'staff', status = 'active', email_verified_at = NOW() WHERE id = ?`,
        [passwordHash, userId]
      );
      console.log(`Updated existing Super Admin user (${email}).`);
    } else {
      const [res] = await connection.execute<mysql.ResultSetHeader>(
        `INSERT INTO users (uuid, email, password_hash, full_name, user_type, status, email_verified_at)
         VALUES (?, ?, ?, 'Platform Super Admin', 'staff', 'active', NOW())`,
        [uuid, email, passwordHash]
      );
      userId = res.insertId;
      console.log(`Created Super Admin user (${email}) with ID ${userId}.`);
    }

    const [roles] = await connection.execute<mysql.RowDataPacket[]>(
      "SELECT id FROM roles WHERE slug = 'super_admin'"
    );
    if (roles.length === 0) {
      throw new Error('super_admin role not found. Run npm run db:seed first.');
    }

    await connection.execute(
      'INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)',
      [userId, roles[0].id]
    );

    console.log('Super Admin role assignment verified.');
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error('Failed to create Super Admin:', err);
  process.exit(1);
});
