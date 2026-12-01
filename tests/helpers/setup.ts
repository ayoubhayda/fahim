// Dummy values so that nothing can reach a real service from a test, even by mistake.
process.env.DATABASE_URL = "postgres://test:test@127.0.0.1:1/never-used";
process.env.DATABASE_URL_UNPOOLED = process.env.DATABASE_URL;
process.env.BETTER_AUTH_SECRET = "test-secret-test-secret-test-secret-0000";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.ANTHROPIC_API_KEY = "test-key-not-real";
delete process.env.ANTHROPIC_WORKSPACE_ID;
delete process.env.ELEVENLABS_API_KEY;
delete process.env.ARCJET_KEY;
delete process.env.BLOB_READ_WRITE_TOKEN;
