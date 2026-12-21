import { Router } from 'express';
import { and, eq } from 'drizzle-orm';
import * as v from 'valibot';
import { checklistItems as items, units, type Database } from '../db';
import { HttpError, id, route, title } from '../http';

const create = v.strictObject({ title });
const edit = v.partial(v.strictObject({ title, completed: v.boolean() }));
const fields = {
  id: items.id,
  workingUnitId: items.workingUnitId,
  title: items.title,
  completed: items.completed,
};

export function checklist(db: Database): Router {
  const router = Router();
  const path = '/:unitId/checklist';
  const itemPath = path + '/:itemId';
  const scope = (owner: string, params: Record<string, string>) =>
    and(
      eq(items.owner, owner),
      eq(items.workingUnitId, v.parse(id, params.unitId)),
      params.itemId ? eq(items.id, v.parse(id, params.itemId)) : undefined,
    );

  router.get(
    path,
    route(async (req, owner) => {
      const [unit] = await db
        .select({ id: units.id })
        .from(units)
        .where(
          and(
            eq(units.owner, owner),
            eq(units.id, v.parse(id, req.params.unitId)),
          ),
        );
      if (!unit) throw new HttpError(404, 'Working unit not found');
      return db
        .select(fields)
        .from(items)
        .where(scope(owner, req.params))
        .orderBy(items.createdAt, items.id);
    }),
  );
  router.post(
    path,
    route(async (req, owner) => {
      const input = v.parse(create, req.body);
      const [item] = await db
        .insert(items)
        .values({
          ...input,
          owner,
          workingUnitId: v.parse(id, req.params.unitId),
        })
        .returning(fields);
      return item;
    }),
  );
  router.patch(
    itemPath,
    route(async (req, owner) => {
      const changes = v.parse(edit, req.body);
      if (!Object.keys(changes).length) throw new HttpError(400, 'No changes');
      const [item] = await db
        .update(items)
        .set(changes)
        .where(scope(owner, req.params))
        .returning(fields);
      return item;
    }),
  );
  router.delete(
    itemPath,
    route(async (req, owner) => {
      const [item] = await db
        .delete(items)
        .where(scope(owner, req.params))
        .returning(fields);
      return item;
    }),
  );
  return router;
}
