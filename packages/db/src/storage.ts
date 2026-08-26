import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const endpoint =
  process.env.MINIO_ENDPOINT ||
  `http://${process.env.UBUNTU_HOST_IP || 'localhost'}:${process.env.MINIO_PORT || '9000'}`;

const accessKeyId = process.env.MINIO_ACCESS_KEY || process.env.MINIO_ROOT_USER || 'minioadmin';
const secretAccessKey = process.env.MINIO_SECRET_KEY || process.env.MINIO_ROOT_PASSWORD || 'minioadmin';
const bucketName = process.env.MINIO_BUCKET || 'ai-video-gen-assets';
const publicUrlBase =
  process.env.MINIO_PUBLIC_URL ||
  `http://${process.env.UBUNTU_HOST_IP || 'localhost'}:${process.env.MINIO_PORT || '9000'}`;

export const s3Client = new S3Client({
  endpoint,
  region: 'us-east-1',
  credentials: {
    accessKeyId,
    secretAccessKey,
  },
  forcePathStyle: true, // Required for MinIO
});

export class StorageService {
  private bucket: string;

  constructor(bucket = bucketName) {
    this.bucket = bucket;
  }

  async uploadBuffer(key: string, buffer: Buffer, contentType: string): Promise<string> {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      })
    );
    return this.getPublicUrl(key);
  }

  async uploadFile(key: string, filePath: string, contentType: string): Promise<string> {
    const fileStream = fs.createReadStream(filePath);
    await s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: fileStream,
        ContentType: contentType,
      })
    );
    return this.getPublicUrl(key);
  }

  getPublicUrl(key: string): string {
    return `${publicUrlBase}/${this.bucket}/${key}`;
  }

  async getPresignedDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    return getSignedUrl(s3Client, command, { expiresIn });
  }

  async deleteObject(key: string): Promise<void> {
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      })
    );
  }

  async objectExists(key: string): Promise<boolean> {
    try {
      await s3Client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: key,
        })
      );
      return true;
    } catch {
      return false;
    }
  }
}

export const storage = new StorageService();
