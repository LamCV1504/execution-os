import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app';
import { database } from '../src/db';

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'two clients share one timer, reject stale updates and isolate other owners',
  async () => {
    const connectionString = process.env.TEST_DATABASE_URL;
    const pool = new Pool({ connectionString });
    const owner = randomUUID();
    const other = randomUUID();
    const app = createApp(
      database(pool),
      { url: '', key: '' },
      async (token) => (token === 'other' ? other : owner),
    );
    const home = request.agent(app).set('Authorization', 'Bearer home');
    const office = request.agent(app).set('Authorization', 'Bearer office');
    const stranger = request.agent(app).set('Authorization', 'Bearer other');
    const path = '/api/focus-sessions';
    try {
      await pool.query(
        await readFile(
          new URL('../src/assets/001.sql', import.meta.url),
          'utf8',
        ),
      );
      await pool.query(
        await readFile(
          new URL('../src/assets/002.sql', import.meta.url),
          'utf8',
        ),
      );
      await pool.query(
        await readFile(
          new URL('../src/assets/003.sql', import.meta.url),
          'utf8',
        ),
      );
      await request(app).get(path).expect(401);
      const goal = await home
        .post('/api/goals')
        .send({ title: 'Learn' })
        .expect(200);
      const base = '/api/goals/' + goal.body.data.id;
      await home.patch(base).send({ status: 'SCHEDULED' }).expect(400);
      await home
        .patch(base)
        .send({ status: 'SCHEDULED', startDate: '2000-01-01' })
        .expect(200);
      const archived = (
        await home
          .patch(base)
          .send({ archivedAt: new Date().toISOString() })
          .expect(200)
      ).body.data;
      expect(archived.status).toBe('ACTIVE');
      expect(archived.archivedAt).toBeTruthy();
      await home.patch(base).send({ archivedAt: null }).expect(200);
      const plan = base + '/milestones';
      await stranger.delete(base).expect(404);
      await stranger.post(plan).send({ title: 'Forbidden' }).expect(404);
      await home
        .patch(base)
        .send({ targetDate: null, description: 'Plan' })
        .expect(200);
      const m = (await home.post(plan).send({ title: 'First' }).expect(200))
        .body.data;
      await stranger
        .patch(plan + '/' + m.id)
        .send({ title: 'Other' })
        .expect(404);
      await home
        .patch(plan + '/' + m.id)
        .send({ status: 'COMPLETED' })
        .expect(200);
      expect((await office.get(plan)).body.data[0].status).toBe('COMPLETED');
      const tasks = plan + '/' + m.id + '/tasks';
      await stranger.post(tasks).send({ title: 'Invalid' }).expect(404);
      await home
        .post(tasks)
        .send({ title: 'Invalid', estimatedSessions: 0 })
        .expect(400);
      const t = (
        await home
          .post(tasks)
          .send({ title: 'Read', priority: 'HIGH', estimatedSessions: 3 })
          .expect(200)
      ).body.data;
      const urlTask = tasks + '/' + t.id;
      await stranger.patch(urlTask).send({ title: 'Other' }).expect(404);
      await stranger.delete(urlTask).expect(404);
      await office
        .patch(urlTask)
        .send({ status: 'COMPLETED', estimatedSessions: null })
        .expect(200);
      expect((await home.get(plan)).body.data[0].tasks[0]).toMatchObject({
        id: t.id,
        status: 'COMPLETED',
        priority: 'HIGH',
        estimatedSessions: null,
      });
      const units = urlTask + '/working-units';
      await stranger.post(units).send({ title: 'Other' }).expect(404);
      await home
        .post(units)
        .send({ title: 'Bad', estimatedSessions: 0 })
        .expect(400);
      const u = (
        await home
          .post(units)
          .send({ title: 'Study', scheduledAt: '2027-01-01T10:00:00.000Z' })
          .expect(200)
      ).body.data;
      const unitUrl = units + '/' + u.id;
      const early = await home
        .patch(base)
        .send({ status: 'COMPLETED' })
        .expect(409);
      expect(early.body.prompt).toBe('early');
      const cancel = await home
        .patch(urlTask)
        .send({ status: 'CANCELLED' })
        .expect(409);
      expect(cancel.body.prompt).toBe('cancel');
      await home
        .patch(urlTask + '?decision=confirm')
        .send({ status: 'CANCELLED' })
        .expect(200);
      expect(
        (await office.get(plan)).body.data[0].tasks[0].workingUnits[0].status,
      ).toBe('CANCELLED');
      await home.patch(urlTask).send({ status: 'IN_PROGRESS' }).expect(200);
      await home.patch(unitUrl).send({ status: 'TODO' }).expect(200);
      const slot = {
        workingUnitId: u.id,
        day: '2099-01-01',
        clock: null,
        minutes: 25,
      };
      await stranger.post('/api/agenda').send(slot).expect(404);
      const { id: slotId } = (
        await home.post('/api/agenda').send(slot).expect(200)
      ).body.data;
      await stranger.delete('/api/agenda/' + slotId).expect(404);
      await office
        .patch('/api/agenda/' + slotId)
        .send({ ...slot, clock: '20:00' })
        .expect(200);
      expect(
        (await home.get('/api/agenda').expect(200)).body.data.slots,
      ).toContainEqual({ ...slot, id: slotId, clock: '20:00' });
      const week = '/api/weeks/2098-12-29';
      await home.post(week).send({ action: 'commit', revision: 0 }).expect(200);
      await office
        .post(week)
        .send({ action: 'commit', revision: 0 })
        .expect(409);
      expect(
        (await stranger.get(week).expect(200)).body.data.plan.commitment,
      ).toBeUndefined();
      await stranger.delete(unitUrl).expect(404);
      await stranger.patch(unitUrl).send({ title: 'Other' }).expect(404);
      const finished = (
        await office.patch(unitUrl).send({ status: 'COMPLETED' }).expect(200)
      ).body.data;
      expect((await home.get('/api/agenda')).body.data.slots).toEqual([]);
      const committed = (await office.get(week).expect(200)).body.data;
      expect(committed.plan.commitment.slots[0].id).toBe(slotId);
      expect(committed.report.slots).toEqual([]);
      expect(finished.completedAt).toBeTruthy();
      expect(
        (await home.get(plan)).body.data[0].tasks[0].workingUnits[0],
      ).toMatchObject({
        id: u.id,
        estimatedSessions: 1,
        completedAt: finished.completedAt,
      });
      for (const url of [urlTask, plan + '/' + m.id, base]) {
        await home.patch(url).send({ status: 'COMPLETED' }).expect(200);
      }
      const reopen = await home
        .patch(unitUrl)
        .send({ status: 'TODO' })
        .expect(409);
      expect(reopen.body.prompt).toBe('reopen');
      expect(
        (
          await home
            .patch(unitUrl + '?decision=reopenGoal')
            .send({ status: 'TODO', scheduledAt: null })
            .expect(200)
        ).body.data.completedAt,
      ).toBeNull();
      expect((await office.get(plan)).body.data[0]).toMatchObject({
        status: 'IN_PROGRESS',
        tasks: [{ status: 'IN_PROGRESS' }],
      });
      expect((await office.get(base)).body.data.status).toBe('ACTIVE');
      await home
        .patch(plan + '/' + m.id)
        .send({ status: 'TODO' })
        .expect(200);
      await home.patch(urlTask).send({ status: 'TODO' }).expect(200);
      const checklist = '/api/working-units/' + u.id + '/checklist';
      await stranger.get(checklist).expect(404);
      const item = (
        await home.post(checklist).send({ title: 'Review' }).expect(200)
      ).body.data;
      const itemUrl = checklist + '/' + item.id;
      await stranger.delete(itemUrl).expect(404);
      await home.patch(itemUrl).send({ completed: true }).expect(200);
      expect((await office.get(checklist)).body.data[0].completed).toBe(true);
      await home.patch(itemUrl).send({ completed: false }).expect(200);
      const linked = {
        checklistItemId: item.id,
        goalId: goal.body.data.id,
        workingUnitId: u.id,
        task: 'Stale title',
        plannedSeconds: 60,
      };
      await home
        .post(path)
        .send({ ...linked, checklistItemId: randomUUID() })
        .expect(404);
      await stranger.post(path).send(linked).expect(404);
      const otherGoal = (
        await home.post('/api/goals').send({ title: 'Different' })
      ).body.data;
      await home
        .post(path)
        .send({ ...linked, goalId: otherGoal.id })
        .expect(404);
      const first = (await home.post(path).send(linked).expect(200)).body.data;
      expect(first.task).toBe('Study');
      await home.patch(base).send({ status: 'ON_HOLD' }).expect(409);
      await home
        .patch(unitUrl)
        .send({ archivedAt: new Date().toISOString() })
        .expect(409);
      await pool.query(
        "UPDATE execution_os.focus_sessions SET resumed_at=now()-interval '10 seconds' WHERE id=$1",
        [first.id],
      );
      const paused = (
        await office
          .patch(path + '/' + first.id)
          .send({ action: 'pause', reason: 'Meeting', revision: 0 })
          .expect(200)
      ).body.data;
      expect(paused.elapsedMs).toBeGreaterThanOrEqual(9990);
      await home
        .patch(path + '/' + first.id)
        .send({ action: 'complete', revision: 1 })
        .expect(200);
      const second = (
        await office
          .post(path)
          .send({
            ...linked,
            checklistItemId: undefined,
          })
          .expect(200)
      ).body.data;
      expect(second.checklistItemId).toBeNull();
      expect(second.checklistTitle).toBeNull();
      await home
        .patch(path + '/' + second.id)
        .send({ action: 'cancel', revision: 0 })
        .expect(200);
      const logged = (await office.get(path)).body.data;
      expect(logged.unitTotals[u.id]).toEqual({
        count: 1,
        elapsedMs: paused.elapsedMs,
      });
      expect(logged.history[0].workingUnitId).toBe(u.id);
      expect(logged.history[0].pauses[0]).toMatchObject({
        reason: 'Meeting',
        endedAt: expect.any(String),
      });
      await home.delete(itemUrl).expect(409);
      await home.delete(unitUrl).expect(409);
      await home.delete(urlTask).expect(409);
      await home.delete(plan + '/' + m.id).expect(409);
      const extra = (await home.post('/api/goals').send({ title: 'Temporary' }))
        .body.data;
      await home.delete('/api/goals/' + extra.id).expect(200);
      const unlinked = {
        goalId: goal.body.data.id,
        task: 'Review',
        plannedSeconds: 60,
      };
      await home.post(path).send(unlinked).expect(400);
      const input = linked;
      await stranger.post(path).send(input).expect(404);
      const starts = await Promise.all([
        home.post(path).send(input),
        office.post(path).send(input),
      ]);
      expect(starts.map((response) => response.status).sort()).toEqual([
        200, 409,
      ]);
      const { active } = (await home.get(path)).body.data;
      const url = path + '/' + active.id;
      await office
        .patch(url)
        .send({ action: 'pause', reason: 'Meeting', revision: 0 })
        .expect(200);
      await home
        .patch(url)
        .send({ action: 'complete', revision: 0 })
        .expect(409);
      expect((await home.get(path)).body.data.active.status).toBe('PAUSED');
      await home.patch(url).send({ action: 'resume', revision: 1 }).expect(200);
      await pool.query(
        "UPDATE execution_os.focus_sessions SET resumed_at = now() - interval '2 minutes' WHERE id = $1",
        [active.id],
      );
      const snapshot = (await office.get(path)).body.data;
      await home.delete(base).expect(409);
      expect(snapshot.active).toBeNull();
      expect(
        snapshot.history.find((item: { id: string }) => item.id === active.id),
      ).toMatchObject({
        id: active.id,
        elapsedMs: 60000,
      });
      expect((await stranger.get(path)).body.data.history).toEqual([]);
    } finally {
      try {
        await pool.query(
          'DELETE FROM execution_os.focus_sessions WHERE owner = $1',
          [owner],
        );
        await pool.query('DELETE FROM execution_os.goals WHERE owner = $1', [
          owner,
        ]);
      } finally {
        await pool.end();
      }
    }
  },
);
