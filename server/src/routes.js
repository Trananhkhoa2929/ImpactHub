import { createForumRoutes } from './controllers/ForumController.js';
import { Router } from 'express';
import multer from 'multer';
import { Messages } from './domain/Campaign.js';
import { badRequest } from './shared/errors.js';

// One cover image per request: PNG or JPG (BR-02), at most 2 MB like the Web App form.
const MAX_COVER_BYTES = 2 * 1024 * 1024;
const coverUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_COVER_BYTES, files: 1 },
  fileFilter: (_req, file, done) => {
    if (['image/png', 'image/jpeg'].includes(file.mimetype)) return done(null, true);
    return done(badRequest(Messages.cover, { cover: Messages.cover }));
  },
}).single('cover');

function cover(req, res, next) {
  coverUpload(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE' ? 'Choose a cover image smaller than 2 MB.' : Messages.cover;
      return next(badRequest(message, { cover: message }));
    }
    return next(error);
  });
}

export function createRoutes({
  authMiddleware: auth,
  authController,
  campaignController,
  campaignReviewController,
  donationModule,
  forumService,
}) {
  const router = Router();
  router.use('/donations', donationModule.router);
  router.use('/campaigns', donationModule.campaignRouter);
  const organizer = [auth.authenticate, auth.requireRole('ORGANIZER')];
  const admin = [auth.authenticate, auth.requireRole('ADMIN')];

  router.post('/auth/login', authController.login);

  // Campaign Module (CP-CAMPAIGN)
  router.get('/campaigns', campaignController.list);
  router.get('/campaigns/:id', auth.optional, campaignController.get);
  router.post('/campaigns', ...organizer, cover, campaignController.create);
  router.patch('/campaigns/:id', ...organizer, cover, campaignController.update);
  router.post('/campaigns/:id/submit', ...organizer, campaignController.submit);
  router.post('/campaigns/:id/close', ...organizer, campaignController.close);
  router.get('/my/campaigns', ...organizer, campaignController.listMine);

  // Campaign Review Module (CP-REVIEW)
  router.get('/admin/campaigns/pending', ...admin, campaignReviewController.listPending);
  router.get('/admin/campaigns/:id', ...admin, campaignReviewController.get);
  router.post('/admin/campaigns/:id/decision', ...admin, campaignReviewController.decide);

  if (forumService) router.use(createForumRoutes(forumService, auth));
  return router;
}
