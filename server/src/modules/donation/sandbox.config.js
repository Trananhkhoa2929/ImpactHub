// Local pay-sandbox defaults are public test credentials; hosted demos must use a private key.
export function sandboxConfig(e = process.env) {
  if (e.PAY_SANDBOX_HOSTED === 'true') {
    const origin = (e.CLIENT_ORIGIN || '').split(',')[0].trim();
    return {
      enabled: true, hosted: true, baseUrl: origin, tmnCode: 'IMPHDEMO',
      allowTestLoopback: e.NODE_ENV === 'test' && e.VERCEL !== '1',
      hashSecret: e.PAY_SANDBOX_VNPAY_HASH_SECRET || '',
      returnUrl: origin + '/payments/vnpay/return',
    };
  }
  return {
    enabled: e.VERCEL !== '1',
    baseUrl: e.PAY_SANDBOX_URL || 'http://127.0.0.1:4242',
    tmnCode: e.PAY_SANDBOX_VNPAY_TMN_CODE || 'PAYSBX01',
    hashSecret: e.PAY_SANDBOX_VNPAY_HASH_SECRET || 'PAYSANDBOXVNPAYHASHSECRET0000001',
    returnUrl: e.PAY_SANDBOX_RETURN_URL || 'http://127.0.0.1:3001/payments/vnpay/return',
    ipnUrl: e.PAY_SANDBOX_IPN_URL || 'http://127.0.0.1:3002/api/donations/sandbox/ipn',
  };
}
