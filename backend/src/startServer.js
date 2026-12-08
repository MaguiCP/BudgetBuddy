import app from './server.js';
import { getJwtSecret } from './config/env.js';
import { closeDb, databaseFile, getDb } from './db/database.js';

// Fail at startup, not on the first login, if the secret is missing in production.
getJwtSecret();

// Open the database now, so a bad DB_PATH stops the server straight away.
getDb();
console.log(`Database: ${databaseFile()}`);

const port = process.env.PORT || 8080;
const server = app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

// Ctrl+C (SIGINT) or a stop request (SIGTERM): finish open requests and close
// the database so the last writes are saved to the file.
const shutdown = () => {
  server.close(() => {
    closeDb();
    process.exit(0);
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
