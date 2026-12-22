import { Router } from 'express';
import multer from 'multer';
import { badRequest } from '../shared/errors.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 3 },
}).single('image');

function postImage(req, res, next) {
  upload(req, res, error => {
    if (error instanceof multer.MulterError) {
      const message = 'Attach at most one PNG or JPEG image up to 2 MB.';
      return next(badRequest(message, { image: message }));
    }
    return next(error);
  });
}

export function createForumRoutes(service, auth) {
  const router = Router();
  const admin = [auth.authenticate, auth.requireRole('ADMIN')];

  router.get('/posts', auth.optional, async (req, res) => res.json(await service.list(req.user?.id, req.query)));
  router.get('/posts/:id', auth.optional, async (req, res) => res.json(await service.get(req.params.id, req.user?.id)));
  router.post('/posts', auth.authenticate, postImage, async (req, res) => {
    res.status(201).json(await service.publish(req.user.id, req.body?.content, req.file, req.body?.title, req.body?.campaignId));
  });
  router.patch('/posts/:id', auth.authenticate, async (req, res) => {
    res.json(await service.update(req.params.id, req.user.id, req.body?.content,req.body?.title));
  });
  router.delete('/posts/:id', auth.authenticate, async (req, res) => {
    await service.remove(req.params.id, req.user.id);
    res.sendStatus(204);
  });
  router.post('/posts/:id/comments', auth.authenticate, async (req, res) => {
    res.status(201).json(await service.comment(req.params.id, req.user.id, req.body?.content, req.body?.parentId));
  });
  router.put('/posts/:id/comments/:commentId/reaction', auth.authenticate, async (req, res) => {
    res.json(await service.reactToComment(req.params.id, req.params.commentId, req.user.id, req.body?.type));
  });
  router.put('/posts/:id/reaction', auth.authenticate, async (req, res) => {
    res.json(await service.react(req.params.id, req.user.id, req.body?.type));
  });
  router.post('/posts/:id/reports', auth.authenticate, async (req, res) => {
    res.status(201).json(await service.report(req.params.id, req.user.id, req.body?.reason));
  });
  router.get('/admin/reports', ...admin, async (_req, res) => res.json(await service.listReported()));
  router.get('/admin/reports/:id', ...admin, async (req, res) => {
    res.json(await service.getReported(req.params.id, req.user.id));
  });
  router.post('/admin/reports/:id/decision', ...admin, async (req, res) => {
    await service.moderate(req.params.id, req.user.id, req.body?.action);
    res.sendStatus(204);
  });
  return router;
}
