// Public demo credentials of nhan7tuoi/pay-sandbox, not real banking credentials.
export function sandboxConfig() {
  return {
    enabled: process.env.VERCEL !== '1',
    baseUrl: process.env.PAY_SANDBOX_URL || 'http://127.0.0.1:4242',
    tmnCode: process.env.PAY_SANDBOX_VNPAY_TMN_CODE || 'PAYSBX01',
    hashSecret: process.env.PAY_SANDBOX_VNPAY_HASH_SECRET || 'PAYSANDBOXVNPAYHASHSECRET0000001',
    returnUrl: process.env.PAY_SANDBOX_RETURN_URL || 'http://127.0.0.1:3001/payments/vnpay/return',
    ipnUrl: process.env.PAY_SANDBOX_IPN_URL || 'http://127.0.0.1:3002/api/donations/sandbox/ipn',
  };
}
