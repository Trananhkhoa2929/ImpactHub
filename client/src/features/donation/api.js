export async function api(path, { token, body, ...options } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`/api${path}`, { ...options, signal: controller.signal,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data.message || 'Không hoàn tất được yêu cầu.');
      error.status = response.status; error.code = data.code; throw error;
    }
    return data;
  } finally { clearTimeout(timer); }
}
export const money = (amount = '0') => `${BigInt(amount).toLocaleString('vi-VN')} ₫`;
export const dateTime = (value) => new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
export function readStorage(key, fallback = null) {
  try { return JSON.parse(sessionStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export const SESSION_KEY = 'impacthub:donation-session';
export const confirmationKey = (userId) => `impacthub:donation-confirmation:${userId}`;
export const sandboxKey = (userId) => `impacthub:donation-sandbox:${userId}`;
export function returnSessionId() {
  const ref = new URLSearchParams(window.location.search).get('vnp_TxnRef');
  if (window.location.pathname !== '/payments/vnpay/return' || !/^[a-f0-9]{32}$/i.test(ref || '')) return null;
  return `${ref.slice(0,8)}-${ref.slice(8,12)}-${ref.slice(12,16)}-${ref.slice(16,20)}-${ref.slice(20)}`;
}
