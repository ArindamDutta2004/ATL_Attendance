import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

async function seed() {
  try {
    await connectDatabase();

    if (!env.initialAdminPassword) {
      throw new Error('INITIAL_ADMIN_PASSWORD must be set to seed the instructor account.');
    }

    const existing = await User.findOne({ username: env.initialAdminUsername });
    if (existing) {
      console.log(`Instructor account "${env.initialAdminUsername}" already exists.`);
    } else {
      const totalUsers = await User.countDocuments();
      if (totalUsers > 0) {
        console.log('A user account already exists (single-user system). Skipping creation.');
      } else {
        const passwordHash = await bcrypt.hash(env.initialAdminPassword, 12);
        await User.create({
          username: env.initialAdminUsername,
          passwordHash,
          name: env.initialAdminName,
          profileImage: '',
        });
        console.log(`Created single instructor account: ${env.initialAdminUsername}`);
      }
    }
  } catch (error) {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
