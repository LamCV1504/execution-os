import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app';
import type { Database } from '../src/db';

const app = createApp({} as Database, { url: '', key: '' }, async () =>
  randomUUID(),
);
const agent = request.agent(app).set('Authorization', 'Bearer test');
const path = '/api/focus-sessions';

test('rejects free focus and malformed checklist IDs before querying the database', async () => {
  const free = { goalId: randomUUID(), task: 'Read', plannedSeconds: 60 };
  await agent.post(path).send(free).expect(400);
  await agent
    .post(path)
    .send({ ...free, workingUnitId: randomUUID(), checklistItemId: 'invalid' })
    .expect(400);
});

test('pause requires a nonblank reason; other commands cannot inject reasons', async () => {
  const url = path + '/' + randomUUID();
  await agent.patch(url).send({ action: 'pause', revision: 0 }).expect(400);
  await agent
    .patch(url)
    .send({ action: 'pause', revision: 0, reason: '  ' })
    .expect(400);
  await agent
    .patch(url)
    .send({ action: 'resume', revision: 1, reason: 'Test' })
    .expect(400);
});

test('rejects invalid checklist data', async () => {
  const list = '/api/working-units/' + randomUUID() + '/checklist';
  await agent.post(list).send({ title: ' ' }).expect(400);
  await agent
    .patch(list + '/' + randomUUID())
    .send({ completed: 1 })
    .expect(400);
  await agent
    .patch(list + '/' + randomUUID())
    .send({})
    .expect(400);
});
test('agenda rejects impossible dates, times and durations before writing', async () => {
  const slot = {
    workingUnitId: randomUUID(),
    day: '2027-03-01',
    clock: null,
    minutes: 25,
  };
  for (const invalid of [
    { day: '2027-02-30' },
    { clock: '25:00' },
    { minutes: 0 },
  ]) {
    await agent
      .post('/api/agenda')
      .send({ ...slot, ...invalid })
      .expect(400);
  }
});

test('weekly changes validate the week, and reject client-supplied snapshots', async () => {
  await agent.get('/api/weeks/2026-12-15').expect(400);
  await agent
    .post('/api/weeks/2026-12-14')
    .send({ action: 'commit', revision: 0, commitment: { slots: [] } })
    .expect(400);
  await agent
    .post('/api/weeks/2026-12-14')
    .send({ action: 'capacity', revision: 0, minutes: [25] })
    .expect(400);
});
