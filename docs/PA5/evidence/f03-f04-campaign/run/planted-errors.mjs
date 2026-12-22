// Checks that the campaign service unit tests notice wrong code: each planted error is put into a copy of server/src,
// then server/test/campaign-service.unit.test.js runs on that copy. node planted-errors.mjs   (the repository is not changed)
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO = path.resolve(process.env.REPO_DIR || execFileSync('git', ['-C', import.meta.dirname, 'rev-parse', '--show-toplevel']).toString().trim());
const SERVER = path.join(REPO, 'server'), TEST = 'test/campaign-service.unit.test.js';
const S = 'src/services/CampaignService.js', R = 'src/services/CampaignReviewService.js';
// [what is planted, file, code, replacement, which occurrence]
const errors = [
  ['My campaigns lists the campaigns of another user', S, 'listByOrganizer(organizerId)', "listByOrganizer('other')"],
  ['My campaigns does not close expired campaigns first', S, "    await this.closeExpired(this.today());\n    return this.campaignRepository.listByOrganizer", '    return this.campaignRepository.listByOrganizer'],
  ['The public list is read before expired campaigns are closed', S, '    await this.closeExpired(this.today());\n    return this.campaignRepository.listPublic(page);', '    const list = await this.campaignRepository.listPublic(page);\n    await this.closeExpired(this.today());\n    return list;'],
  ['Closing a campaign is not saved', S, "campaign.close(this.clock());\n      await this.campaignRepository.update(campaign, tx);", 'campaign.close(this.clock());'],
  ['Closing a campaign is saved outside the transaction', S, "campaign.close(this.clock());\n      await this.campaignRepository.update(campaign, tx);", 'campaign.close(this.clock());\n      await this.campaignRepository.update(campaign);'],
  ['Submitting a draft is not saved', S, 'campaign.submitForReview(this.today());\n      await this.campaignRepository.update(campaign, tx);', 'campaign.submitForReview(this.today());'],
  ['The automatic close is not saved', S, 'campaign.close(now);\n        await this.campaignRepository.update(campaign, tx);', 'campaign.close(now);'],
  ['An edit is not written to the audit log', S, "        await audit(tx,organizerId,'update_campaign','campaign',current.id,{from:oldStatus,to:current.status});\n", ''],
  ['Another organizer can change the campaign', S, 'if (campaign.organizerId !== organizerId)', 'if (false)'],
  ['An outdated status is accepted', S, 'if (expectedStatus && expectedStatus !== campaign.status)', 'if (false)'],
  ['A guest can open a campaign that is not public', S, 'if (!campaign.isPublic() && campaign.organizerId !== viewerId)', 'if (false)'],
  ['The new cover stays in the storage after a refused edit', S, "      return campaign;\n    } catch (error) {\n      if (cover) await this.#deleteQuietly(cover.publicId);", '      return campaign;\n    } catch (error) {'],
  ['The goal can be lower than the amount raised', S, 'Number(data.goalAmount)<Number(current.amountRaised)', 'false'],
  ['An administrator can review an own campaign', R, 'if(campaign.organizerId===adminId)', 'if(false)'],
  ['A decision is not recorded as a review', R, '      await this.campaignReviewRepository.insert(review, tx);\n', ''],
  ['A decision does not change the campaign', R, '      await this.campaignRepository.update(campaign, tx);\n', ''],
];

const run = (dir) => spawnSync('node', ['--test', '--test-reporter=tap', TEST], { cwd: dir, encoding: 'utf8' });
const failed = (result) => [...result.stdout.matchAll(/^not ok \d+ - (.*)$/gm)].map((match) => match[1]);
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'planted-'));
function copy(name) {
  const dir = path.join(root, name);
  fs.cpSync(path.join(SERVER, 'src'), path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'test'));
  fs.copyFileSync(path.join(SERVER, TEST), path.join(dir, TEST));
  fs.copyFileSync(path.join(SERVER, 'package.json'), path.join(dir, 'package.json'));
  fs.symlinkSync(path.join(SERVER, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  return dir;
}
const clean = run(copy('clean'));
if (clean.status !== 0) { console.log('The tests fail without a planted error:\n' + clean.stdout); process.exit(1); }
console.log(`Commit ${execFileSync('git', ['-C', REPO, 'rev-parse', '--short', 'HEAD']).toString().trim()}. Without a planted error: all ${clean.stdout.match(/^# pass (\d+)/m)[1]} tests of ${TEST} pass.\n`);
let caught = 0;
for (const [i, [name, file, code, replacement]] of errors.entries()) {
  const dir = copy('error-' + (i + 1)), target = path.join(dir, file), source = fs.readFileSync(target, 'utf8');
  if (source.split(code).length !== 2) throw new Error(`Error ${i + 1} does not fit the code of ${file}: ${code}`);
  fs.writeFileSync(target, source.replace(code, () => replacement));
  const tests = failed(run(dir));
  if (tests.length) caught++;
  console.log(`${i + 1}. ${name}\n   ${tests.length ? 'CAUGHT by: ' + tests.join(' | ') : 'NOT CAUGHT'}`);
}
fs.rmSync(root, { recursive: true, force: true });
console.log(`\n${caught} of ${errors.length} planted errors are caught.`);
process.exit(caught === errors.length ? 0 : 1);
