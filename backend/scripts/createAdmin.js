// Makes an existing account an administrator: npm run create-admin -- <username>
// It uses the same database as the server (DB_PATH in .env, or the default file).
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const { closeDb, databaseFile } = await import('../src/db/database.js');
const { promoteToAdmin } = await import('../src/services/userService.js');

const username = process.argv[2];

if (!username) {
  console.error('Usage: npm run create-admin -- <username>');
  process.exit(1);
}

try {
  const { user, changed } = promoteToAdmin(username);
  if (changed) {
    console.log(`${user.username} is now an admin (database: ${databaseFile()}).`);
    console.log('They must log in again for the new role to show in the app.');
  } else {
    console.log(`${user.username} was already an admin.`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  closeDb();
}
