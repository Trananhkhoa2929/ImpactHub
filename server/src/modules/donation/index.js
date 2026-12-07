import { sandboxConfig } from './sandbox.config.js';
import { VnpayAdapter } from './vnpay.adapter.js';
import { SandboxRepository } from './sandbox.repository.js';
import { SandboxService } from './sandbox.service.js';
import { SandboxController } from './sandbox.controller.js';
import { DonationRepository } from './donation.repository.js';
import { DonationService } from './donation.service.js';
import { DonationController } from './donation.controller.js';
import { createDonationRoutes, createCampaignDonationRoutes } from './donation.routes.js';

// Module composition: reuse the application's pool, authentication, transaction manager and campaign repository.
export function createDonationModule({ pool, auth, campaignRepository, transactionManager, clock, sandboxGateway }) {
  const donationRepository = new DonationRepository(pool);
  const sandboxRepository = new SandboxRepository(pool);
  const sandboxService = new SandboxService({ gateway: sandboxGateway ?? new VnpayAdapter(sandboxConfig()),
    sandboxRepository, donationRepository, campaignRepository, transactionManager, clock });
  const sandboxController = new SandboxController({ sandboxService });
  const donationService = new DonationService({ donationRepository, sandboxRepository, campaignRepository, transactionManager, clock });
  const donationController = new DonationController({ donationService });
  return {
    router: createDonationRoutes({ auth, donationController, sandboxController }),
    campaignRouter: createCampaignDonationRoutes({ auth, donationController, sandboxController }),
  };
}
