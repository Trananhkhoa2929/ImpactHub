import { Router } from 'express';

export function createDonationRoutes({ auth, donationController, sandboxController }) {
  const router = Router();
  const donor = [auth.authenticate, auth.requireRole('DONOR')];
  router.get('/health', (_req, res) => res.json({ module: 'donation', status: 'ok' }));
  router.get('/sandbox/settings', sandboxController.settings);
  router.get('/sandbox/ipn', sandboxController.ipn);
  router.get('/sandbox/:id', ...donor, sandboxController.get);
  router.post('/sandbox/:id/simulate', ...donor, sandboxController.simulate);
  router.post('/wallet/top-ups', ...donor, sandboxController.createTopUp);
  router.get('/wallet/top-ups', ...donor, sandboxController.listTopUps);
  router.get('/wallet', ...donor, donationController.getWallet);
  router.get('/', ...donor, donationController.history);
  router.get('/:id', ...donor, donationController.get);
  return router;
}

// PA3 endpoints under /api/campaigns; behavior still belongs entirely to Donation Module.
export function createCampaignDonationRoutes({ auth, donationController, sandboxController }) {
  const router = Router();
  router.post('/:id/sandbox-payments', auth.authenticate, auth.requireRole('DONOR'), sandboxController.create);
  router.post('/:id/donations', auth.authenticate, auth.requireRole('DONOR'), donationController.create);
  router.get('/:id/donors', donationController.donors);
  return router;
}
