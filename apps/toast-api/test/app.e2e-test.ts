import { createSign, generateKeyPairSync } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';

import type {
  AssetAttachment,
  AssetHistoryEvent,
  AssetTask,
  AssetType,
  ManagedUser,
  PhysicalAsset,
  Team,
} from '@abritek/toast-shared';

import { AppModule } from '@/app.module';
import { configureApp } from '@/app.setup';

const mockKeys = generateKeyPairSync('rsa', { modulusLength: 2048 });

jest.mock('jwks-rsa', () => ({
  passportJwtSecret:
    () => (_request: unknown, _token: string, done: (error: null, key: string) => void) =>
      done(null, mockKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString()),
}));

const bodyOf = <T>(response: request.Response) => response.body as T;

const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString('base64url');

function tokenFor(email: string): string {
  const body = [
    encode({ alg: 'RS256', typ: 'JWT' }),
    encode({
      iss: `https://login.microsoftonline.com/${process.env.AZURE_TENANT_ID}/v2.0`,
      aud: process.env.AZURE_API_AUDIENCE,
      exp: Math.floor(Date.now() / 1000) + 3600,
      oid: email,
      preferred_username: email,
    }),
  ].join('.');
  const signature = createSign('RSA-SHA256').update(body).sign(mockKeys.privateKey);
  return `${body}.${signature.toString('base64url')}`;
}

const as = (email: string) => ({ Authorization: `Bearer ${tokenFor(email)}` });
const admin = as('admin@example.test');
const technician = as('tech@example.test');

describe('App (e2e)', () => {
  let app: INestApplication<App>;
  let types: AssetType[];
  let techId: string;
  let teamId: string;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    await api().get('/api/auth/me').set(admin).expect(200);
    const tech = await api()
      .post('/api/users')
      .set(admin)
      .send({ email: 'tech@example.test', permissions: ['TASK_READ_OWN'] })
      .expect(201);
    techId = bodyOf<ManagedUser>(tech).id;
    const team = await api().post('/api/teams').set(admin).send({ name: 'Mécanique' }).expect(201);
    teamId = bodyOf<Team>(team).id;
    types = bodyOf<AssetType[]>(await api().get('/api/asset-types').set(admin).expect(200));
  });

  afterAll(() => app.close());

  it('reports the database on the public health check', async () => {
    const health = await api().get('/api/health').expect(200);
    expect(health.body).toMatchObject({ status: 'ok', db: 'connected' });
  });

  it('requires a valid token and an admitted user', async () => {
    await api().get('/api/teams').expect(401);
    await api().get('/api/teams').set(as('stranger@example.test')).expect(403);
  });

  it('enforces admin rights and permissions', async () => {
    await api().get('/api/teams').set(technician).expect(200);
    await api().post('/api/teams').set(technician).send({ name: 'X' }).expect(403);
    await api().get('/api/assets').set(technician).expect(403);
  });

  it('returns domain errors as a French 400 with a code', () =>
    api()
      .post(`/api/asset-types/${types[0].id}/task-templates`)
      .set(admin)
      .send({ name: 'Inspection', recurrenceInterval: 3 })
      .expect(400)
      .expect({
        message: 'Une unité de récurrence est requise lorsqu’un intervalle est défini.',
        error: 'Bad Request',
        statusCode: 400,
        code: 'INVARIANT_VIOLATION',
      }));

  const createAsset = async (identifier: string) => {
    const created = await api()
      .post('/api/assets')
      .set(admin)
      .send({
        identifier,
        typeId: types[0].id,
        teamId,
        brand: 'Rotary',
        model: 'S10',
        purchaseDate: '2026-01-15',
        supplier: 'Rotary',
        priceCents: 950000,
        ownerType: 'SECTOR',
        ownerSector: 'ENTRETIEN',
      })
      .expect(201);
    return `/api/assets/${bodyOf<PhysicalAsset>(created).id}`;
  };

  it('creates an asset, stores a file on it and audits both', async () => {
    const url = await createAsset('PONT-001');

    const uploaded = await api()
      .post(`${url}/attachments`)
      .set(admin)
      .attach('file', Buffer.from('facture'), { filename: 'f.txt', contentType: 'text/plain' })
      .expect(201);
    const { text } = await api()
      .get(`${url}/attachments/${bodyOf<AssetAttachment>(uploaded).id}/download`)
      .set(admin)
      .expect(200);
    expect(text).toBe('facture');

    const history = await api().get(`${url}/history`).set(admin).expect(200);
    const actions = bodyOf<AssetHistoryEvent[]>(history).map((event) => event.action);
    expect(actions.sort()).toEqual(['ATTACHMENT_ADDED', 'CREATED']);
  });

  it('gives a team manager its tasks, and closes one only once its checklist is ticked', async () => {
    const url = await createAsset('PONT-002');
    const created = await api()
      .post(`${url}/tasks`)
      .set(admin)
      .send({ name: 'Graisser', checklist: ['Nettoyer', ' '] })
      .expect(201);
    const task = bodyOf<AssetTask>(created);
    expect(task.checklist.map((item) => item.label)).toEqual(['Nettoyer']);
    const taskUrl = `/api/asset-tasks/${task.id}`;
    const tick = () =>
      api()
        .patch(`${taskUrl}/checklist/${task.checklist[0].id}`)
        .set(technician)
        .send({ done: true });
    const finish = () =>
      api().post(`${taskUrl}/transition`).set(technician).send({ status: 'DONE', followUp: true });

    await tick().expect(403);
    await api().patch(`/api/teams/${teamId}`).set(admin).send({ managerId: techId }).expect(200);
    await finish().expect(400);
    await tick().expect(200);
    const done = await finish().expect(200);
    expect(done.body).toMatchObject({ status: 'DONE', followUp: 'NOT_CONFIGURED' });
  });
});
