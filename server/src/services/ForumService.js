import { badRequest, conflict, forbidden, notFound, unauthorized } from '../shared/errors.js';

const unavailable = () => notFound('This post is no longer available.');

function requiredText(value, field, max) {
  const content = typeof value === 'string' ? value.trim() : '';
  if (!content || [...content].length > max || content.includes('\0')) {
    const message = `Enter between 1 and ${max.toLocaleString('en-US')} characters.`;
    throw badRequest(message, { [field]: message });
  }
  return content;
}

function validId(id) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw unavailable();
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

  async publish(userId, value, file) {
    const content = requiredText(value, 'content', 5000);
    let image;
    if (file) {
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
      return await this.transactionManager.run(tx => this.forumRepository.insert(tx, userId, content, image));
    } catch (error) {
      if (image) {
        await this.imageStorage.delete(image.publicId).catch(cleanupError => console.error(cleanupError));
      }
      throw error;
    }
  }

  #change(id, action) {
    validId(id);
    return this.transactionManager.run(async tx => {
      const post = await this.forumRepository.lock(tx, id);
      if (post?.status !== 'PUBLISHED') throw unavailable();
      return action(tx, post.author_id);
    });
  }

  update(id, userId, value) {
    const content = requiredText(value, 'content', 5000);
    return this.#change(id, async (tx, authorId) => {
      if (authorId !== userId) throw forbidden('Only the author can edit this post.');
      await this.forumRepository.update(tx, id, content);
      return this.forumRepository.get(id, userId, tx);
    });
  }

  remove(id, userId) {
    return this.#change(id, async (tx, authorId) => {
      if (authorId !== userId) throw forbidden('Only the author can delete this post.');
      await this.forumRepository.setStatus(tx, id, 'DELETED');
    });
  }

  comment(id, userId, value) {
    const content = requiredText(value, 'content', 1000);
    return this.#change(id, async tx => {
      await this.forumRepository.comment(tx, id, userId, content);
      return this.forumRepository.get(id, userId, tx);
    });
  }

  react(id, userId, type) {
    if (![null, 'LIKE', 'LOVE', 'SUPPORT'].includes(type)) throw badRequest('Choose a valid reaction.');
    return this.#change(id, async tx => {
      await this.forumRepository.react(tx, id, userId, type);
      return this.forumRepository.get(id, userId, tx);
    });
  }

  report(id, userId, value) {
    const reason = requiredText(value, 'reason', 500);
    return this.#change(id, async (tx, authorId) => {
      if (authorId === userId) throw forbidden('You cannot report your own post.');
      if (!await this.forumRepository.report(tx, id, userId, reason)) {
        throw conflict('You have already reported this post.');
      }
      return this.forumRepository.get(id, userId, tx);
    });
  }

  listReported() {
    return this.forumRepository.listReported();
  }

  async getReported(id, userId) {
    validId(id);
    const post = await this.transactionManager.run(async tx => {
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
    return this.#change(id, async tx => {
      const reportStatus = action === 'DISMISSED' ? 'DISMISSED' : 'ACTION_TAKEN';
      if (!await this.forumRepository.resolveReports(tx, id, reportStatus, adminId)) {
        throw conflict('This post has no open reports.');
      }
      if (action !== 'DISMISSED') await this.forumRepository.setStatus(tx, id, action);
    });
  }
}
