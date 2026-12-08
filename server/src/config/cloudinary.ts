import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { env, isCloudinaryConfigured } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
}

export interface UploadedImageResult {
  imageUrl: string;
  publicId: string;
  storageProvider: 'cloudinary' | 'local';
}

export async function uploadImageBuffer(
  buffer: Buffer,
  originalName: string,
  mimeType: string
): Promise<UploadedImageResult> {
  if (isCloudinaryConfigured()) {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'atl-tracker/sessions',
          resource_type: 'image',
        },
        (error, result) => {
          if (error || !result) {
            return reject(error || new Error('Cloudinary upload failed'));
          }
          resolve({
            imageUrl: result.secure_url,
            publicId: result.public_id,
            storageProvider: 'cloudinary',
          });
        }
      );
      uploadStream.end(buffer);
    });
  }

  // Fallback to local uploads directory when Cloudinary keys are not yet configured
  await fs.mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
  const ext = path.extname(originalName) || (mimeType.includes('png') ? '.png' : '.jpg');
  const filename = `atl_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.join(LOCAL_UPLOADS_DIR, filename);
  await fs.writeFile(fullPath, buffer);
  return {
    imageUrl: `/uploads/${filename}`,
    publicId: `local:${filename}`,
    storageProvider: 'local',
  };
}

export async function deleteStoredImage(publicId: string): Promise<void> {
  if (!publicId) return;

  if (publicId.startsWith('local:')) {
    const filename = publicId.slice('local:'.length);
    const fullPath = path.join(LOCAL_UPLOADS_DIR, path.basename(filename));
    try {
      await fs.unlink(fullPath);
    } catch {
      // File may already be deleted
    }
    return;
  }

  if (isCloudinaryConfigured()) {
    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    } catch (err) {
      console.error(`Failed to destroy Cloudinary image ${publicId}:`, err);
    }
  }
}
