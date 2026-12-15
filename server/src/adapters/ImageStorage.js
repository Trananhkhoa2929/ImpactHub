import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// PA3 ImageStorage adapter: upload(file) → { url, publicId }, delete(publicId).
// Cloudinary is used when CLOUDINARY_URL is set (OE-05). Without it, files are written to server/uploads and served
// by the API at /uploads, so the feature can be run locally without a Cloudinary account. Do not use that in production.

export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');
const EXTENSIONS = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };

class CloudinaryImageStorage {
  constructor(cloudinary) {
    this.cloudinary = cloudinary;
  }

  upload(file) {
    return new Promise((resolve, reject) => {
      const stream = this.cloudinary.uploader.upload_stream(
        { folder: 'impacthub/campaigns', resource_type: 'image' },
        (error, result) => (error ? reject(error) : resolve({ url: result.secure_url, publicId: result.public_id })),
      );
      stream.end(file.buffer);
    });
  }

  async delete(publicId) {
    await this.cloudinary.uploader.destroy(publicId);
  }
}

class LocalImageStorage {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async upload(file) {
    await mkdir(UPLOAD_DIR, { recursive: true });
    const name = `${randomUUID()}${EXTENSIONS[file.mimetype] || ''}`;
    await writeFile(path.join(UPLOAD_DIR, name), file.buffer);
    return { url: `${this.baseUrl}/uploads/${name}`, publicId: `local/${name}` };
  }

  async delete(publicId) {
    // Only files written by this adapter are deleted; seed covers ("seed/…") are left alone.
    if (!publicId?.startsWith('local/')) return;
    const name = path.basename(publicId);
    await unlink(path.join(UPLOAD_DIR, name)).catch(() => {});
  }
}

export async function createImageStorage(env) {
  if (env.cloudinaryUrl) {
    const { v2: cloudinary } = await import('cloudinary');
    cloudinary.config({ secure: true }); // reads CLOUDINARY_URL from the environment
    return new CloudinaryImageStorage(cloudinary);
  }
  return new LocalImageStorage(env.publicApiUrl);
}
