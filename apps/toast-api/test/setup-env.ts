import 'reflect-metadata';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test';
process.env.AZURE_TENANT_ID = '00000000-0000-4000-8000-000000000001';
process.env.AZURE_CLIENT_ID = '00000000-0000-4000-8000-000000000002';
process.env.AZURE_API_AUDIENCE = '00000000-0000-4000-8000-000000000002';
process.env.BOOTSTRAP_ADMIN_EMAILS = 'admin@example.test';
