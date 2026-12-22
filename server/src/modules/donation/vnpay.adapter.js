import { createHmac, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { AppError, badRequest } from '../../shared/errors.js';

const encode = (value) => encodeURIComponent(value).replace(/%20/g, '+');
export const signData = (params) => Object.keys(params).sort().map((key) => `${encode(key)}=${encode(params[key])}`).join('&');
const vietnamTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
function timestamp(now) {
  const p = Object.fromEntries(vietnamTime.formatToParts(now).map((part) => [part.type, part.value]));
  return `${p.year}${p.month}${p.day}${p.hour}${p.minute}${p.second}`;
}

export class VnpayAdapter {
  constructor(config) { Object.assign(this, config); }

  get configured() {
    if (this.enabled === false) return false;
    try {
      const base = new URL(this.baseUrl); const back = new URL(this.returnUrl);
      if (this.hosted) {
        return this.tmnCode === 'IMPHDEMO' && typeof this.hashSecret === 'string' &&
          /^[a-f0-9]{64,}$/i.test(this.hashSecret) && (base.protocol === 'https:' ||
            (this.allowTestLoopback && base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname))) &&
          base.origin === this.baseUrl && back.href === base.origin + '/payments/vnpay/return';
      }
      return Boolean(this.tmnCode && this.hashSecret) && base.protocol === 'http:'
        && ['localhost', '127.0.0.1'].includes(base.hostname) && !base.username && !base.password
        && base.pathname === '/' && !base.search && !base.hash
        && ['http:', 'https:'].includes(back.protocol) && !back.username && !back.password;
    } catch { return false; }
  }

  async available() {
    if (!this.configured) return false;
    if (this.hosted) return true; // Stateless, in-process simulator; no external gateway.
    try {
      const response = await fetch(new URL('/__sandbox/health', this.baseUrl), { signal: AbortSignal.timeout(1500), redirect: 'error' });
      return response.ok && (await response.json()).ok === true;
    } catch { return false; }
  }

  createCheckout(input, now, ipAddress) {
    if (!this.configured) throw new AppError(503, 'The simulated payment gateway is not configured correctly.', { code: 'SANDBOX_NOT_CONFIGURED' });
    if (input.amount * 100n > 999999999999n) throw badRequest('The simulated gateway accepts up to 9,999,999,999 VND.');
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);
    if (this.hosted) return { checkoutUrl: this.hostedCheckoutUrl(input.id), expiresAt };
    let ip = (ipAddress || '').replace(/^::ffff:/, '');
    if (!isIP(ip) || ip === '::1') ip = '127.0.0.1';
    const params = {
      vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: this.tmnCode,
      vnp_Amount: (input.amount * 100n).toString(), vnp_CurrCode: 'VND',
      vnp_TxnRef: input.id.replaceAll('-', ''), vnp_OrderInfo: `ImpactHub demo ${input.id.replaceAll('-', '')}`,
      vnp_OrderType: 'other', vnp_Locale: 'vn', vnp_ReturnUrl: this.returnUrl,
      vnp_IpAddr: ip, vnp_CreateDate: timestamp(now), vnp_ExpireDate: timestamp(expiresAt),
    };
    const query = signData(params);
    const hash = createHmac('sha512', this.hashSecret).update(query).digest('hex');
    return { checkoutUrl: `${new URL('/vnpay/paymentv2/vpcpay.html', this.baseUrl)}?${query}&vnp_SecureHash=${hash}`, expiresAt };
  }

  hostedCheckoutUrl(id) {
    return this.baseUrl + '/payments/vnpay/simulate?ref=' + encodeURIComponent(id);
  }

  // Only the API can sign an outcome. The browser never gets payment keys or
  // controls the amount, transaction reference, or provider transaction number.
  signHostedOutcome(session, outcome) {
    if (!this.hosted || !this.configured) throw new AppError(503, 'The hosted simulator is unavailable.');
    const responseCode = { success: '00', declined: '09', cancelled: '24' }[outcome];
    if (!responseCode) throw badRequest('Choose a valid simulated payment outcome.');
    const reference = session.id.replaceAll('-', '');
    const params = {
      vnp_TmnCode: this.tmnCode, vnp_TxnRef: reference,
      vnp_Amount: (session.amount * 100n).toString(), vnp_CurrCode: 'VND',
      vnp_ResponseCode: responseCode, vnp_TransactionStatus: responseCode === '00' ? '00' : '02',
      vnp_TransactionNo: responseCode === '00' ? (BigInt('0x' + reference) + 1n).toString() : '0',
    };
    return { ...params, vnp_SecureHash: createHmac('sha512', this.hashSecret).update(signData(params)).digest('hex') };
  }

  verifyIpn(query) {
    if (!this.configured || !query || typeof query.vnp_SecureHash !== 'string' || !/^[a-f0-9]{128}$/i.test(query.vnp_SecureHash)) return null;
    const params = {};
    for (const [key, value] of Object.entries(query)) {
      if (key === 'vnp_SecureHash' || key === 'vnp_SecureHashType') continue;
      if (!key.startsWith('vnp_') || typeof value !== 'string') return null;
      params[key] = value;
    }
    const expected = createHmac('sha512', this.hashSecret).update(signData(params)).digest();
    if (!timingSafeEqual(expected, Buffer.from(query.vnp_SecureHash, 'hex')) || params.vnp_TmnCode !== this.tmnCode) return null;
    if (!/^[a-f0-9]{32}$/i.test(params.vnp_TxnRef || '') || !/^\d{1,12}$/.test(params.vnp_Amount || '')
        || !/^\d{2}$/.test(params.vnp_ResponseCode || '') || !/^\d{2}$/.test(params.vnp_TransactionStatus || '')
        || (params.vnp_CurrCode && params.vnp_CurrCode !== 'VND')) return null;
    const ref = params.vnp_TxnRef.toLowerCase();
    const success = params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00';
    if (success && (!/^\d{1,50}$/.test(params.vnp_TransactionNo || '') || /^0+$/.test(params.vnp_TransactionNo))) return null;
    return {
      id: `${ref.slice(0,8)}-${ref.slice(8,12)}-${ref.slice(12,16)}-${ref.slice(16,20)}-${ref.slice(20)}`,
      amount: BigInt(params.vnp_Amount), success, transactionNo: success ? params.vnp_TransactionNo : null,
      responseCode: params.vnp_ResponseCode,
    };
  }
}
