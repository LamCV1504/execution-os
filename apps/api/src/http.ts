import type { Request, RequestHandler, Response } from 'express';
import * as v from 'valibot';

export const id = v.pipe(v.string(), v.uuid());
export const title = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1),
  v.maxLength(200),
);

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function route(
  handler: (req: Request, owner: string) => Promise<unknown>,
): RequestHandler {
  return (req, res: Response, next) => {
    handler(req, res.locals.owner)
      .then((data) => {
        if (!data) throw new HttpError(404, 'Not found');
        res.json({ data });
      })
      .catch(next);
  };
}
