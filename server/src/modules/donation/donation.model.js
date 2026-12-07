import { badRequest, conflict } from '../../shared/errors.js';

export const isUuid = (value) => typeof value === 'string'
  && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const MAX_AMOUNT = 9223372036854775807n;

// Validate before converting. Arithmetic uses BigInt; JSON money stays a decimal string (PA3 §5.2).
export function parseDonation(body, campaignId) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
  const errors = {};
  if (!isUuid(body.donationId)) errors.donationId = 'Cần mã xác nhận UUID; dùng lại cùng mã khi gửi lại yêu cầu.';
  if (!isUuid(campaignId)) errors.campaignId = 'Chiến dịch không hợp lệ.';
  const raw = typeof body.amount === 'number' && Number.isSafeInteger(body.amount) ? String(body.amount) : body.amount;
  let amount;
  if (typeof raw === 'string' && /^[0-9]{1,19}$/.test(raw)) amount = BigInt(raw);
  if (amount === undefined || amount < 10000n || amount > MAX_AMOUNT) errors.amount = 'Số tiền phải là số nguyên, tối thiểu 10.000 VND.';
  if (body.isAnonymous !== undefined && typeof body.isAnonymous !== 'boolean') errors.isAnonymous = 'Giá trị ẩn danh phải là true hoặc false.';
  if (body.message != null && (typeof body.message !== 'string' || [...body.message].length > 200)) errors.message = 'Lời nhắn tối đa 200 ký tự.';
  if (Object.keys(errors).length) throw badRequest('Thông tin donation không hợp lệ.', errors);
  return {
    id: body.donationId.toLowerCase(), campaignId: campaignId.toLowerCase(), amount,
    message: typeof body.message === 'string' ? body.message.trim() || null : null,
    isAnonymous: body.isAnonymous ?? false,
  };
}

export function assertMatchingDonation(existing, donorId, input) {
  if (existing.donorId !== donorId || existing.campaignId !== input.campaignId
      || BigInt(existing.amount) !== input.amount || existing.message !== input.message
      || existing.isAnonymous !== input.isAnonymous || existing.method !== 'DEMO_WALLET') {
    throw conflict('Mã xác nhận đã được dùng cho yêu cầu khác.', 'IDEMPOTENCY_CONFLICT');
  }
}

export function parsePage(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const pageSize = query.pageSize === undefined ? 12 : Number(query.pageSize);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000
      || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    throw badRequest('page phải là số nguyên dương; pageSize từ 1 đến 50.');
  }
  return { page, pageSize };
}
