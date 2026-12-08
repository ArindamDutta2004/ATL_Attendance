import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export async function ensureSingleInstructorUser(): Promise<void> {
  const existingCount = await User.countDocuments();
  if (existingCount > 0) {
    return;
  }

  if (!env.initialAdminPassword) {
    console.warn(
      'No instructor account found and INITIAL_ADMIN_PASSWORD is not set. Run seed script with INITIAL_ADMIN_PASSWORD configured.'
    );
    return;
  }

  const passwordHash = await bcrypt.hash(env.initialAdminPassword, 12);
  await User.create({
    username: env.initialAdminUsername,
    passwordHash,
    name: env.initialAdminName,
    profileImage: '',
  });
  console.log(`Initialized single instructor account: ${env.initialAdminUsername}`);
}
