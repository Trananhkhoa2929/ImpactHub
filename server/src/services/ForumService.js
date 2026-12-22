import { audit } from '../db.js';
import { badRequest, conflict, forbidden, notFound, unauthorized } from '../shared/errors.js';

const unavailable = () => notFound('This post is no longer available.');

function requiredText(value, field, max) {
  const content = typeof value === 'string' ? value.trim() : '';
  if (!content || [...content].length > max || content.includes('\0')) {
    const verb = field === 'content' && max === 5000 ? 'Write' : 'Enter';
    const message = `${verb} between 1 and ${max.toLocaleString('en-US')} characters.`;
    throw badRequest(message, { [field]: message });
  }
  return content;
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function validId(id) {
  if (!uuid.test(id)) throw unavailable();
}

export class ForumService {
  constructor({ forumRepository, transactionManager, imageStorage }) {
    Object.assign(this, { forumRepository, transactionManager, imageStorage });
  }

  list(userId, { q, page }) {
    if (q !== undefined && !userId) throw unauthorized('Log in to search forum posts.');
    const query = q === undefined ? '' : requiredText(q, 'q', 200);
    const pageNumber = page === undefined ? 1 : Number(page);
    if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || pageNumber > 100000) {
      throw badRequest('Choose a valid page number.');
    }
    return this.forumRepository.list({ userId, query, page: pageNumber, pageSize: 20 });
  }

  async get(id, userId) {
    validId(id);
    const post = await this.forumRepository.get(id, userId);
    if (!post) throw unavailable();
    return post;
  }

  async publish(userId, value, file, title = '', campaignId = null) {
    const content = requiredText(value, 'content', 5000);
    if (title) title = requiredText(title, 'title', 160);
    if (
      campaignId &&
      !(
        typeof campaignId === 'string' &&
        uuid.test(campaignId) &&
        (await this.forumRepository.isOwnActiveCampaign(campaignId, userId))
      )
    ) {
      const message = 'Choose one of your own approved campaigns.';
      throw badRequest(message, { campaignId: message });
    }
    let image;
    if (file) {
      if (file.buffer.length > 2 * 1024 * 1024) {
        const message = 'Image must be at most 2 MiB.';
        throw badRequest(message, { image: message });
      }
      const png = file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const jpeg = file.buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
      if (!(file.mimetype === 'image/png' && png) && !(file.mimetype === 'image/jpeg' && jpeg)) {
        throw badRequest('Choose a PNG or JPEG image.', { image: 'Choose a PNG or JPEG image.' });
      }
      try {
        image = await this.imageStorage.upload(file);
      } catch (error) {
        console.error(error);
        const message = 'The image could not be uploaded. Try again or publish without an image.';
        throw badRequest(message, { image: message });
      }
    }
    try {
      return await this.transactionManager.run(async (tx) => {
        const post = await this.forumRepository.insert(tx, userId, content, image, title, campaignId || null);
        await audit(tx, userId, 'publish', 'post', post.id);
        return post;
      });
    } catch (error) {
      if (image) {
        await this.imageStorage.delete(image.publicId).catch((cleanupError) => console.error(cleanupError));
      }
      throw error;
    }
  }

  #change(id, action) {
    validId(id);
    return this.transactionManager.run(async (tx) => {
      const post = await this.forumRepository.lock(tx, id);
      if (post?.status !== 'PUBLISHED') throw unavailable();
      return action(tx, post.author_id);
    });
  }

  update(id, userId, value, title) {
    validId(id);
    const content = requiredText(value, 'content', 5000);
    if (title) title = requiredText(title, 'title', 160);
    return this.transactionManager.run(async (tx) => {
      const post = await this.forumRepository.lock(tx, id);
      if (!post) throw unavailable();
      if (post.author_id !== userId) throw forbidden('Only the author can edit this post.');
      if (post.status !== 'PUBLISHED') throw conflict('This post cannot be edited.');
      await this.forumRepository.update(tx, id, content, title);
      await audit(tx, userId, 'edit', 'post', id);
      return this.forumRepository.get(id, userId, tx);
    });
  }

  remove(id, userId) {
    validId(id);
    return this.transactionManager.run(async (tx) => {
      const p = await this.forumRepository.lock(tx, id);
      if (!p || p.status === 'DELETED') throw unavailable();
      if (p.author_id !== userId) throw forbidden('Only the author can delete this post.');
      // PA3 Figure 4.5.2: open reports stay in the list until an administrator opens the post (getReported).
      await this.forumRepository.setStatus(tx, id, 'DELETED');
      await audit(tx, userId, 'delete', 'post', id);
    });
  }

  async #checkComment(tx, id, commentId) {
    if (
      typeof commentId !== 'string' ||
      !uuid.test(commentId) ||
      !(await this.forumRepository.hasComment(tx, id, commentId))
    ) {
      throw notFound('This comment is unavailable.');
    }
  }

  reactToComment(id, commentId, userId, type) {
    if (![null, 'LIKE', 'LOVE', 'SUPPORT'].includes(type)) throw badRequest('Choose a valid reaction.');
    return this.#change(id, async (tx) => {
      await this.#checkComment(tx, id, commentId);
      await this.forumRepository.reactToComment(tx, commentId, userId, type);
      return this.forumRepository.get(id, userId, tx);
    });
  }

  comment(id, userId, value, parentId = null) {
    const content = requiredText(value, 'content', 1000);
    return this.#change(id, async (tx) => {
      if (parentId !== null) await this.#checkComment(tx, id, parentId);
      await this.forumRepository.comment(tx, id, userId, content, parentId);
      return this.forumRepository.get(id, userId, tx);
    });
  }

  react(id, userId, type) {
    if (![null, 'LIKE', 'LOVE', 'SUPPORT'].includes(type)) throw badRequest('Choose a valid reaction.');
    return this.#change(id, async (tx) => {
      await this.forumRepository.react(tx, id, userId, type);
      return this.forumRepository.get(id, userId, tx);
    });
  }

  report(id, userId, value, details = '') {
    const reason = typeof value === 'string' ? value.trim() : '';
    if (!reason || [...reason].length > 500 || reason.includes('\0')) {
      const message = 'Write a reason of up to 500 characters.';
      throw badRequest(message, { reason: message });
    }
    return this.#change(id, async (tx, authorId) => {
      if (authorId === userId) throw forbidden('You cannot report your own post.');
      if (!(await this.forumRepository.report(tx, id, userId, reason, details))) {
        throw conflict('You have already reported this post.');
      }
      await audit(tx, userId, 'report', 'post', id);
      return this.forumRepository.get(id, userId, tx);
    });
  }

  listReported() {
    return this.forumRepository.listReported();
  }

  async getReported(id, userId) {
    validId(id);
    const post = await this.transactionManager.run(async (tx) => {
      const stored = await this.forumRepository.lock(tx, id);
      if (stored?.status === 'DELETED') {
        await this.forumRepository.resolveReports(tx, id, 'DISMISSED');
        return null;
      }
      return this.forumRepository.getReported(id, userId, tx);
    });
    if (!post) throw notFound('This reported post is unavailable or has already been reviewed.');
    return post;
  }

  moderate(id, adminId, action) {
    if (!['HIDDEN', 'REMOVED', 'DISMISSED'].includes(action)) throw badRequest('Choose a moderation decision.');
    validId(id);
    return this.transactionManager.run(async (tx) => {
      const post = await this.forumRepository.lock(tx, id);
      if (post?.status !== 'PUBLISHED') throw unavailable();
      if (post.author_id === adminId) throw forbidden('You cannot moderate reports about your own post.');
      const reportStatus = action === 'DISMISSED' ? 'DISMISSED' : 'ACTION_TAKEN';
      if (!(await this.forumRepository.resolveReports(tx, id, reportStatus, adminId))) {
        throw conflict('This post has no open reports.');
      }
      if (action !== 'DISMISSED') await this.forumRepository.setStatus(tx, id, action);
      await audit(tx, adminId, 'moderate_' + action.toLowerCase(), 'post', id);
    });
  }
}
