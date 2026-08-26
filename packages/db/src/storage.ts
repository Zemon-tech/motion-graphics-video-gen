import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'fs';
import { loadEnv, getEnv } from './env';

loadEnv();

function getS3Config() {
  const host = getEnv('UBUNTU_HOST_IP', 'localhost');
  const endpoint = getEnv('MINIO_ENDPOINT', `http://${host}:${getEnv('MINIO_PORT', '9000')}`);
  const accessKeyId = getEnv('MINIO_ACCESS_KEY', getEnv('MINIO_ROOT_USER', 'minioadmin'));
  const secretAccessKey = getEnv('MINIO_SECRET_KEY', getEnv('MINIO_ROOT_PASSWORD', 'minioadmin'));
  const bucketName = getEnv('MINIO_BUCKET', 'ai-video-gen-assets');
  const publicUrlBase = getEnv('MINIO_PUBLIC_URL', `http://${host}:${getEnv('MINIO_PORT', '9000')}`);

  return { endpoint, accessKeyId, secretAccessKey, bucketName, publicUrlBase };
}

export const s3Client = new S3Client({
  get endpoint() {
    return getS3Config().endpoint;
  },
  region: 'us-east-1',
  credentials: {
    get accessKeyId() {
      return getS3Config().accessKeyId;
    },
    get secretAccessKey() {
      return getS3Config().secretAccessKey;
    },
  },
  forcePathStyle: true, // Required for MinIO
});

export class StorageService {
  private bucketNameOverride?: string;
  private bucketChecked = false;

  constructor(bucket?: string) {
    this.bucketNameOverride = bucket;
  }

  get bucket(): string {
    return this.bucketNameOverride || getS3Config().bucketName;
  }

  async ensureBucket(): Promise<void> {
    if (this.bucketChecked) return;
    try {
      await s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try {
        await s3Client.send(new CreateBucketCommand({ Bucket: this.bucket }));
      } catch {
        // Already exists
      }
    }

    try {
      const publicPolicy = JSON.stringify({
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'PublicRead',
            Effect: 'Allow',
            Principal: '*',
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${this.bucket}/*`],
          },
        ],
      });
      await s3Client.send(
        new PutBucketPolicyCommand({
          Bucket: this.bucket,
          Policy: publicPolicy,
        })
      );
    } catch (err: any) {
      console.warn(`Could not set public policy on bucket ${this.bucket}:`, err.message);
    }

    this.bucketChecked = true;
  }

  async getSignedDownloadUrl(keyOrUrl: string, expiresIn = 86400): Promise<string> {
    if (!keyOrUrl) return '';
    if (keyOrUrl.includes('X-Amz-Signature') || keyOrUrl.startsWith('data:')) {
      return keyOrUrl;
    }

    let bucket = this.bucket;
    let key = keyOrUrl;

    if (keyOrUrl.startsWith('http')) {
      try {
        const parsed = new URL(keyOrUrl);
        const pathParts = parsed.pathname.replace(/^\/+/, '').split('/');
        if (pathParts.length >= 2) {
          bucket = pathParts[0] || this.bucket;
          key = pathParts.slice(1).join('/');
        } else if (pathParts.length === 1 && pathParts[0]) {
          key = pathParts[0];
        }
      } catch {
        return keyOrUrl;
      }
    }

    try {
      const command = new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      });
      return await getSignedUrl(s3Client, command, { expiresIn });
    } catch {
      return keyOrUrl;
    }
  }

  async uploadBuffer(key: string, buffer: Buffer, contentType: string): Promise<string> {
    await this.ensureBucket();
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
    await this.ensureBucket();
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
    return `${getS3Config().publicUrlBase}/${this.bucket}/${key}`;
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
