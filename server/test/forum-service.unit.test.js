import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ForumService } from '../src/services/ForumService.js';

const POST = '11111111-1111-4111-8111-111111111111';
const AUTHOR = 'author';
const READER = 'reader';
const ADMIN = 'admin';
const status = code => error => error.status === code;
const sample = { id: POST, author_id: AUTHOR, status: 'PUBLISHED' };

function fixture(overrides = {}) {
  const calls = [];
  const tx = { query: async (...args) => { calls.push(['query', ...args]); return { rows: [] }; } };
  const spy = (name, value) => async (...args) => {
    calls.push([name, ...args]);
    return typeof value === 'function' ? value(...args) : value;
  };
  const repository = {
    list: spy('list', [sample]), get: spy('get', sample), lock: spy('lock', sample),
    insert: spy('insert', sample), isOwnActiveCampaign: spy('isOwnActiveCampaign', true), update: spy('update'), setStatus: spy('setStatus'),
    resolveReports: spy('resolveReports', 1), comment: spy('comment'), react: spy('react'),
    hasComment: spy('hasComment', true), reactToComment: spy('reactToComment'),
    report: spy('report', true), listReported: spy('listReported', [sample]),
    getReported: spy('getReported', sample), ...overrides.repository,
  };
  const storage = {
    upload: spy('upload', { url: '/test.png', publicId: 'test-image' }),
    delete: spy('delete'), ...overrides.storage,
  };
  const transactionManager = { run: async fn => { calls.push(['transaction']); return fn(tx); } };
  const service = new ForumService({ forumRepository: repository, transactionManager, imageStorage: storage });
  return { service, calls, tx, repository, storage };
}
const named = (calls, name) => calls.filter(call => call[0] === name);
const png = { mimetype: 'image/png', buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]) };
const jpeg = { mimetype: 'image/jpeg', buffer: Buffer.from([255, 216, 255]) };
const webp = { mimetype: 'image/webp', buffer: Buffer.from('RIFF0000WEBP') };

test('UC-05 guest list uses default page and public query', async () => {
  const { service, calls } = fixture();
  assert.deepEqual(await service.list(null, {}), [sample]);
  assert.deepEqual(named(calls, 'list')[0][1], { userId: null, query: '', page: 1, pageSize: 20 });
});
test('UC-05 rejects invalid page numbers before repository access', () => {
  const { service, calls } = fixture();
  for (const page of [0, -1, 1.5, 'oops', 100001]) assert.throws(() => service.list(null, { page }), status(400));
  assert.equal(calls.length, 0);
});
test('UC-05 valid detail delegates to repository; malformed and unknown IDs are rejected', async () => {
  const { service, calls } = fixture();
  assert.equal(await service.get(POST, null), sample);
  await assert.rejects(service.get('not-a-uuid', null), status(404));
  assert.equal(named(calls, 'get').length, 1);
  await assert.rejects(fixture({ repository: { get: async () => null } }).service.get(POST, null), status(404));
});
test('UC-06 anonymous search is rejected and signed-in search is trimmed', async () => {
  const { service, calls } = fixture();
  assert.throws(() => service.list(null, { q: 'garden' }), status(401));
  await service.list(READER, { q: '  garden  ', page: '2' });
  assert.deepEqual(named(calls, 'list')[0][1], { userId: READER, query: 'garden', page: 2, pageSize: 20 });
});
test('UC-06 search bounds: 200 accepted, blank, NUL and 201 denied', async () => {
  const { service, calls } = fixture();
  await service.list(READER, { q: 'x'.repeat(200) });
  for (const q of ['', ' ', 'a\0b', 'x'.repeat(201)]) assert.throws(() => service.list(READER, { q }), status(400));
  assert.equal(named(calls, 'list').length, 1);
});
test('UC-07 trimmed post and title are inserted and audited in one transaction', async () => {
  const { service, calls, tx } = fixture();
  assert.equal(await service.publish(AUTHOR, '  Hello  ', undefined, '  Title  '), sample);
  assert.deepEqual(named(calls, 'insert')[0], ['insert', tx, AUTHOR, 'Hello', undefined, 'Title', null]);
  assert.deepEqual(named(calls, 'query')[0][2].slice(0, 4), [AUTHOR, 'publish', 'post', POST]);
});
test('UC-07 an approved campaign of the author is attached; any other one is refused before the upload', async () => {
  const { service, calls } = fixture();
  await service.publish(AUTHOR, 'Hello', undefined, '', POST);
  assert.deepEqual(named(calls, 'isOwnActiveCampaign'), [['isOwnActiveCampaign', POST, AUTHOR]]);
  assert.equal(named(calls, 'insert')[0][6], POST);
  await service.publish(AUTHOR, 'Hello', undefined, '', '');
  assert.equal(named(calls, 'insert')[1][6], null);
  const hidden = fixture({ repository: { isOwnActiveCampaign: async () => false } });
  for (const id of [POST, 'not-a-uuid', 7]) {
    await assert.rejects(hidden.service.publish(AUTHOR, 'Hello', png, '', id), error => error.status === 400 && error.fields.campaignId === 'Choose one of your own approved campaigns.');
  }
  assert.equal(hidden.calls.length, 0);
});
test('UC-07 body boundary and invalid types do not reach storage or database', async () => {
  const { service, calls } = fixture();
  for (const body of ['', '  ', null, 2, 'x\0y', 'x'.repeat(5001)]) await assert.rejects(service.publish(AUTHOR, body), error => error.status === 400 && error.message === 'Write between 1 and 5,000 characters.' && error.fields.content === error.message);
  await assert.rejects(service.publish(AUTHOR, 'ok', undefined, 'x'.repeat(161)), status(400));
  assert.equal(calls.length, 0);
  for (const body of ['x', 'x'.repeat(4999), 'x'.repeat(5000), '😀'.repeat(5000)]) {
    await service.publish(AUTHOR, body, undefined, 'x'.repeat(160));
  }
  assert.equal(named(calls, 'insert').length, 4);
});
test('UC-07 PNG and JPEG signatures match accepted MIME types', async () => {
  for (const file of [png, jpeg]) {
    const { service, calls } = fixture();
    await service.publish(AUTHOR, 'Image post', file);
    assert.equal(named(calls, 'upload').length, 1);
    assert.equal(named(calls, 'insert')[0][4].publicId, 'test-image');
  }
});
test('UC-07 invalid signatures and unsupported MIME types are rejected before upload', async () => {
  const { service, calls } = fixture();
  for (const file of [webp, { ...png, mimetype: 'image/gif' }, { ...jpeg, mimetype: 'image/png' }, { mimetype: 'image/webp', buffer: Buffer.from('fake') }]) {
    await assert.rejects(service.publish(AUTHOR, 'Image post', file), status(400));
  }
  assert.equal(calls.length, 0);
});
test('UC-07 image size accepts 2 MiB minus one and exactly 2 MiB, rejects one byte over', async () => {
  const limit = 2 * 1024 * 1024;
  for (const signature of [png, jpeg]) {
    const { service, calls } = fixture();
    for (const size of [limit - 1, limit]) {
      const buffer = Buffer.alloc(size);
      signature.buffer.copy(buffer);
      await service.publish(AUTHOR, 'Image post', { ...signature, buffer });
    }
    const oversized = Buffer.alloc(limit + 1);
    signature.buffer.copy(oversized);
    await assert.rejects(service.publish(AUTHOR, 'Image post', { ...signature, buffer: oversized }),
      error => error.status === 400 && error.fields.image === 'Image must be at most 2 MiB.');
    assert.equal(named(calls, 'upload').length, 2);
    assert.equal(named(calls, 'insert').length, 2);
  }
});
test('UC-19 invalid post body uses PA4 validation message and does not write', () => {
  const { service, calls } = fixture();
  for (const body of ['', 'x'.repeat(5001)]) {
    assert.throws(() => service.update(POST, AUTHOR, body),
      error => error.status === 400 && error.message === 'Write between 1 and 5,000 characters.');
  }
  assert.equal(calls.length, 0);
});
test('UC-07 storage failure prevents insertion', async t => {
  t.mock.method(console, 'error', () => {});
  const { service, calls } = fixture({ storage: { upload: async () => { throw Error('offline'); } } });
  await assert.rejects(service.publish(AUTHOR, 'Image post', png), status(400));
  assert.equal(named(calls, 'insert').length, 0);
});
test('UC-07 database failure cleans uploaded image and preserves original error', async () => {
  const failure = Error('insert failed');
  const { service, calls } = fixture({ repository: { insert: async () => { throw failure; } } });
  await assert.rejects(service.publish(AUTHOR, 'Image post', png), error => error === failure);
  assert.deepEqual(named(calls, 'delete'), [['delete', 'test-image']]);
});
test('UC-08 comment trims text and returns refreshed post', async () => {
  const { service, calls, tx } = fixture();
  assert.equal(await service.comment(POST, READER, '  Nice  '), sample);
  assert.deepEqual(named(calls, 'comment'), [['comment', tx, POST, READER, 'Nice', null]]);
});
test('UC-08 replies and comment reactions need a comment of the same post', async () => {
  const { service, calls, tx } = fixture();
  await service.comment(POST, READER, 'Reply', POST);
  assert.deepEqual(named(calls, 'comment'), [['comment', tx, POST, READER, 'Reply', POST]]);
  for (const type of ['LIKE', 'LOVE', 'SUPPORT', null]) await service.reactToComment(POST, POST, READER, type);
  assert.equal(named(calls, 'reactToComment').length, 4);
  assert.throws(() => service.reactToComment(POST, POST, READER, 'ANGRY'), status(400));
  const missing = fixture({ repository: { hasComment: async () => false } });
  for (const parent of [POST, 'not-a-uuid', 7]) await assert.rejects(missing.service.comment(POST, READER, 'Reply', parent), status(404));
  await assert.rejects(missing.service.reactToComment(POST, POST, READER, 'LIKE'), status(404));
  assert.equal(named(missing.calls, 'comment').length, 0);
});
test('UC-08 comment accepts 1000 characters and rejects blank, NUL and 1001', async () => {
  const { service, calls } = fixture();
  for (const value of ['', ' \t', 'bad\0', 'x'.repeat(1001)]) assert.throws(() => service.comment(POST, READER, value), status(400));
  await service.comment(POST, READER, 'x'.repeat(1000));
  assert.equal(named(calls, 'comment').length, 1);
});
test('UC-08 supported reactions including removal and invalid reaction', async () => {
  const { service, calls, tx } = fixture();
  for (const value of ['LIKE', 'LOVE', 'SUPPORT', null]) await service.react(POST, READER, value);
  assert.throws(() => service.react(POST, READER, 'ANGRY'), status(400));
  assert.deepEqual(named(calls, 'react'), ['LIKE', 'LOVE', 'SUPPORT', null].map(type => ['react', tx, POST, READER, type]));
});
test('UC-08/20 interactions on hidden, removed, deleted or absent posts fail without writes', async () => {
  for (const post of [null, ...['HIDDEN', 'REMOVED', 'DELETED'].map(value => ({ ...sample, status: value }))]) {
    const { service, calls } = fixture({ repository: { lock: async () => post } });
    await assert.rejects(service.comment(POST, READER, 'Hi'), status(404));
    await assert.rejects(service.react(POST, READER, 'LIKE'), status(404));
    await assert.rejects(service.report(POST, READER, 'Spam'), status(404));
    assert.equal(calls.some(x => ['comment', 'react', 'report'].includes(x[0])), false);
  }
});
test('UC-19 author edits a published post; the update is audited and the status does not change', async () => {
  const { service, calls, tx } = fixture();
  assert.equal(await service.update(POST, AUTHOR, '  Revised  ', 'New title'), sample);
  assert.deepEqual(named(calls, 'update'), [['update', tx, POST, 'Revised', 'New title']]);
  assert.equal(named(calls, 'query')[0][2][1], 'edit');
  assert.equal(named(calls, 'setStatus').length, 0);
});
test('UC-19 non-author cannot update/delete and hidden post cannot be edited', async () => {
  const { service, calls } = fixture();
  await assert.rejects(service.update(POST, READER, 'Edit'), status(403));
  await assert.rejects(service.remove(POST, READER), status(403));
  const hidden = fixture({ repository: { lock: async () => ({ ...sample, status: 'HIDDEN' }) } });
  await assert.rejects(hidden.service.update(POST, AUTHOR, 'Edit'), status(409));
  assert.equal(calls.some(x => ['update', 'setStatus', 'resolveReports'].includes(x[0])), false);
});
test('UC-19 author deletion sets DELETED, leaves its reports open and audits', async () => {
  const { service, calls, tx } = fixture();
  await service.remove(POST, AUTHOR);
  assert.deepEqual(named(calls, 'setStatus'), [['setStatus', tx, POST, 'DELETED']]);
  assert.deepEqual(named(calls, 'resolveReports'), []);
  assert.equal(named(calls, 'query')[0][2][1], 'delete');
});
test('UC-19 absent or already deleted post is unavailable', async () => {
  for (const post of [null, { ...sample, status: 'DELETED' }]) {
    const { service } = fixture({ repository: { lock: async () => post } });
    await assert.rejects(service.remove(POST, AUTHOR), status(404));
  }
});
test('UC-20 valid report trims reason, persists details and audits; own report forbidden', async () => {
  const { service, calls, tx } = fixture();
  await assert.rejects(service.report(POST, AUTHOR, 'Spam'), status(403));
  assert.equal(await service.report(POST, READER, '  Spam  ', 'Details'), sample);
  assert.deepEqual(named(calls, 'report'), [['report', tx, POST, READER, 'Spam', 'Details']]);
  assert.equal(named(calls, 'query')[0][2][1], 'report');
});
test('UC-20 a reason of 1, 499 and 500 characters is accepted', async () => {
  for (const length of [1, 499, 500]) {
    const { service, calls } = fixture();
    await service.report(POST, READER, 'x'.repeat(length));
    assert.equal(named(calls, 'report')[0][4].length, length);
  }
});
test('UC-20 report rejects duplicate, blank and overlong reason', async () => {
  const { service, calls } = fixture({ repository: { report: async () => false } });
  assert.throws(() => service.report(POST, READER, ' '), status(400));
  const message = 'Write a reason of up to 500 characters.';
  for (const reason of ['', '   ', 'x'.repeat(501), 'a\0b', undefined, 5]) {
    assert.throws(() => service.report(POST, READER, reason), { status: 400, message });
  }
  await assert.rejects(service.report(POST, READER, 'Spam'), status(409));
  assert.equal(named(calls, 'query').length, 0);
});
test('UC-14 list and detail of reports delegate to repository', async () => {
  const { service, calls, tx } = fixture();
  assert.deepEqual(await service.listReported(), [sample]);
  assert.equal(await service.getReported(POST, ADMIN), sample);
  assert.deepEqual(named(calls, 'getReported'), [['getReported', POST, ADMIN, tx]]);
});
test('UC-14 deleted or no-longer-reported detail is unavailable; deleted reports dismissed', async () => {
  const { service, calls, tx } = fixture({ repository: { lock: async () => ({ ...sample, status: 'DELETED' }) } });
  await assert.rejects(service.getReported(POST, ADMIN), status(404));
  assert.deepEqual(named(calls, 'resolveReports'), [['resolveReports', tx, POST, 'DISMISSED']]);
  await assert.rejects(fixture({ repository: { getReported: async () => null } }).service.getReported(POST, ADMIN), status(404));
});
test('UC-14 keep, hide and remove resolve reports and change status only when needed', async () => {
  for (const action of ['DISMISSED', 'HIDDEN', 'REMOVED']) {
    const { service, calls, tx } = fixture();
    await service.moderate(POST, ADMIN, action);
    assert.deepEqual(named(calls, 'resolveReports'), [['resolveReports', tx, POST, action === 'DISMISSED' ? 'DISMISSED' : 'ACTION_TAKEN', ADMIN]]);
    assert.deepEqual(named(calls, 'setStatus'), action === 'DISMISSED' ? [] : [['setStatus', tx, POST, action]]);
    assert.equal(named(calls, 'query')[0][2][1], 'moderate_' + action.toLowerCase());
  }
});
test('UC-14 rejects invalid decision, self moderation, unavailable post and no open reports', async () => {
  const { service, calls } = fixture();
  assert.throws(() => service.moderate(POST, ADMIN, 'INVALID'), status(400));
  await assert.rejects(service.moderate(POST, AUTHOR, 'HIDDEN'), status(403));
  await assert.rejects(fixture({ repository: { lock: async () => null } }).service.moderate(POST, ADMIN, 'HIDDEN'), status(404));
  await assert.rejects(fixture({ repository: { resolveReports: async () => 0 } }).service.moderate(POST, ADMIN, 'REMOVED'), status(409));
  assert.equal(named(calls, 'setStatus').length, 0);
});
