import app from './server.js';
import { getJwtSecret } from './config/env.js';

// Fail at startup, not on the first login, if the secret is missing in production.
getJwtSecret();

const port = process.env.PORT || 8080;
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});