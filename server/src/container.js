import { getSecret } from './auth.js';
import { ForumRepository } from './repositories/ForumRepository.js';
import { ForumService } from './services/ForumService.js';
import { env } from './config/env.js';
import { getPool } from './config/database.js';
import { createImageStorage } from './adapters/ImageStorage.js';
import { TransactionManager } from './repositories/TransactionManager.js';
import { UserRepository } from './repositories/UserRepository.js';
import { CampaignRepository } from './repositories/CampaignRepository.js';
import { CampaignReviewRepository } from './repositories/CampaignReviewRepository.js';
import { TokenService } from './services/TokenService.js';
import { PasswordHasher } from './services/PasswordHasher.js';
import { AuthService } from './services/AuthService.js';
import { CampaignService } from './services/CampaignService.js';
import { CampaignReviewService } from './services/CampaignReviewService.js';
import { AuthMiddleware } from './middleware/AuthMiddleware.js';
import { AuthController } from './controllers/AuthController.js';
import { CampaignController } from './controllers/CampaignController.js';
import { CampaignReviewController } from './controllers/CampaignReviewController.js';
import { createDonationModule } from './modules/donation/index.js';

/** Composition root: wires the PA3 layers (controller → service → repository / adapter). */
export async function createModules({ pool = getPool(), imageStorage, clock, sandboxGateway } = {}) {
  const transactionManager = new TransactionManager(pool);
  const userRepository = new UserRepository(pool);
  const campaignRepository = new CampaignRepository(pool);
  const campaignReviewRepository = new CampaignReviewRepository(pool);
  const tokenService = new TokenService({ secret: env.jwtSecret, expiresIn: env.jwtExpiresIn, db:pool });
  const passwordHasher = new PasswordHasher(12);
  imageStorage ??= await createImageStorage(env);

  const authService = new AuthService({ userRepository, passwordHasher, tokenService });
  const campaignService = new CampaignService({ campaignRepository, transactionManager, imageStorage, clock });
  const campaignReviewService = new CampaignReviewService({
    campaignRepository, campaignReviewRepository, transactionManager, clock,
  });

  const authMiddleware = new AuthMiddleware({
    tokenService,
    userRepository,
  });

  const donationModule = createDonationModule({
    pool,
    auth: authMiddleware,
    sandboxGateway,
    campaignRepository,
    transactionManager,
    clock,
  });

  return {
    pool,
    db: {query:(sql,args)=>pool.query(sql,args),transaction:fn=>transactionManager.run(fn),kind:pool.kind||'postgresql'},
    sessionSecret: await getSecret(),
    tokenService,
    campaignRepository,
    campaignReviewService,
    campaignService,
    authMiddleware,
    donationModule,
    forumService: new ForumService({ forumRepository: new ForumRepository(pool), transactionManager, imageStorage }),
    authController: new AuthController({ authService }),
    campaignController: new CampaignController({ campaignService }),
    campaignReviewController: new CampaignReviewController({ campaignReviewService }),
  };
}
