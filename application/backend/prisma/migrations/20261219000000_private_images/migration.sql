ALTER TABLE designs
  ALTER COLUMN png DROP NOT NULL,
  ADD COLUMN thumbnail BYTEA,
  ADD COLUMN "objectKey" TEXT UNIQUE,
  ADD CONSTRAINT design_image_source CHECK (
    (png IS NOT NULL AND "objectKey" IS NULL) OR
    (png IS NULL AND thumbnail IS NULL AND "objectKey" IS NOT NULL)
  );

-- Include cascade deletes. A failed R2 deletion can be retried after a restart.
CREATE TABLE image_cleanup ("objectKey" TEXT PRIMARY KEY);
CREATE FUNCTION enqueue_image_cleanup() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO image_cleanup ("objectKey") VALUES (OLD."objectKey") ON CONFLICT DO NOTHING;
  RETURN OLD;
END;
$$;
CREATE TRIGGER design_cleanup AFTER DELETE ON designs
FOR EACH ROW WHEN (OLD."objectKey" IS NOT NULL) EXECUTE FUNCTION enqueue_image_cleanup();
