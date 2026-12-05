// Downloads the curated Unsplash photos and uploads them to the CDN bucket.
// Usage: CDN_BUCKET_NAME=... npm run seed:photos [-- --dry-run]
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import {
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { PropertyType } from "@prisma/client";

export const SEED_PHOTO_BASE =
  "https://dte4lj9t9uodb.cloudfront.net/realestate/seed/";

const SEED_PREFIX = "realestate/seed/";

export type SeedPhoto = {
  file: string;
  unsplashId: string;
  photographer: string;
  photographerUrl: string;
  kind: "cover" | "interior";
  fits: PropertyType[];
};

export type PlannedUpload = { key: string; sourceUrl: string };

export const loadManifest = (): SeedPhoto[] =>
  JSON.parse(
    fs.readFileSync(path.join(__dirname, "seedData", "photos.json"), "utf-8")
  );

export const planUploads = (
  manifest: SeedPhoto[],
  existingKeys: Set<string>
): PlannedUpload[] =>
  manifest
    .map((photo) => ({
      key: path.posix.normalize(SEED_PREFIX + photo.file),
      sourceUrl: `https://images.unsplash.com/${photo.unsplashId}?w=2400&q=80&fm=jpg`,
    }))
    .filter(({ key }) => !existingKeys.has(key));

const listExistingKeys = async (s3: S3Client, bucket: string) => {
  const keys = new Set<string>();
  let token: string | undefined;
  do {
    const page = await s3.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: "realestate/",
        ContinuationToken: token,
      })
    );
    page.Contents?.forEach((object) => object.Key && keys.add(object.Key));
    token = page.NextContinuationToken;
  } while (token);
  return keys;
};

const main = async () => {
  dotenv.config();
  const dryRun = process.argv.includes("--dry-run");
  const bucket = process.env.CDN_BUCKET_NAME;
  if (!bucket) throw new Error("Set CDN_BUCKET_NAME to the CDN's S3 bucket.");

  const s3 = new S3Client({ region: process.env.AWS_REGION });
  const plan = planUploads(loadManifest(), await listExistingKeys(s3, bucket));
  console.log(`${plan.length} photo(s) to upload to ${bucket}`);

  for (const { key, sourceUrl } of plan) {
    if (dryRun) {
      console.log(`would upload ${sourceUrl} -> ${key}`);
      continue;
    }
    const response = await fetch(sourceUrl);
    if (!response.ok) throw new Error(`${response.status} for ${sourceUrl}`);
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: Buffer.from(await response.arrayBuffer()),
        ContentType: "image/jpeg",
        CacheControl: "public, max-age=31536000, immutable",
      })
    );
    console.log(`uploaded ${key}`);
  }
};

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
