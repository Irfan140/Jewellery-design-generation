CREATE TABLE image_upload (
  "objectKey" TEXT PRIMARY KEY,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "image_upload_createdAt_idx" ON image_upload ("createdAt");
