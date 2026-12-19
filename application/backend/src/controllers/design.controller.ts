import type { Request, Response } from 'express'
import type { DesignService } from '../services/design.service'
import { ApiError } from '../lib/error'
import {
  createDesignSchema,
  favoriteSchema,
  idSchema,
  imageSchema,
  listSchema,
} from '../schemas/design.schema'

export function designController(service: DesignService) {
  return {
    async create(req: Request, res: Response) {
      if (!req.is('application/json')) throw new ApiError(415, 'JSON_REQUIRED')
      const data = await service.create(res.locals.userId, createDesignSchema.parse(req.body))
      res
        .status(201)
        .location('/api/designs/' + data.id)
        .json(data)
    },
    async list(req: Request, res: Response) {
      res.json(await service.list(res.locals.userId, listSchema.parse(req.query)))
    },
    async get(req: Request, res: Response) {
      res.json(await service.get(res.locals.userId, idSchema.parse(req.params).id))
    },
    async image(req: Request, res: Response) {
      const { id } = idSchema.parse(req.params)
      const { download, view, direct } = imageSchema.parse(req.query)
      const small = view === 'thumbnail'
      const png = await service.image(res.locals.userId, id, small, !!direct)
      if (typeof png === 'string') {
        res.set('Referrer-Policy', 'no-referrer').redirect(302, png)
        return
      }
      if (download) res.attachment('jdg-' + id + '.png')
      res
        .set('Cross-Origin-Resource-Policy', 'cross-origin')
        .type(small ? 'webp' : 'png')
        .send(Buffer.from(png))
    },
    async favorite(req: Request, res: Response) {
      await service.favorite(
        res.locals.userId,
        idSchema.parse(req.params).id,
        favoriteSchema.parse(req.body).favorite,
      )
      res.sendStatus(204)
    },
    async remove(req: Request, res: Response) {
      await service.remove(res.locals.userId, idSchema.parse(req.params).id)
      res.sendStatus(204)
    },
  }
}
