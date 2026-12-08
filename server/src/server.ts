import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { ensureSingleInstructorUser } from './services/seedService.js';

async function start() {
  try {
    await connectDatabase();
    await ensureSingleInstructorUser();

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`ATL TRACKER Server running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
