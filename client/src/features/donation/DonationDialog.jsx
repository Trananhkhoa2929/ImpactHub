import { useEffect, useRef, useState } from 'react';
import { api, confirmationKey, dateTime, money, readStorage, sandboxKey } from './api';

export default function DonationDialog({ campaign, session, wallet, sandboxAvailable, onClose, onRefresh, onSandbox }) {
  const storageKey = confirmationKey(session?.user.id);
  const [saved] = useState(() => session ? readStorage(storageKey) : null);
  const [method, setMethod] = useState(saved?.method || 'DEMO_WALLET');
  const [amount, setAmount] = useState(saved?.body.amount || '10000');
  const [message, setMessage] = useState(saved?.body.message || '');
  const [anonymous, setAnonymous] = useState(saved?.body.isAnonymous || false);
  const [pending, setPending] = useState(saved);
  const [stage, setStage] = useState(saved ? 'unknown' : 'edit');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [donors, setDonors] = useState({ items: [], total: 0 });
  const [donorPage, setDonorPage] = useState(1);
  const [donorVersion, setDonorVersion] = useState(0);
  const [today] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()));
  const focusTarget = useRef(null);
  const inFlight = useRef(false);
  const parsed = /^\d{1,19}$/.test(amount) ? BigInt(amount) : 0n;
  const valid = parsed >= 10000n && parsed <= 9223372036854775807n && [...message].length <= 200;
  const remaining = wallet ? BigInt(wallet.balance) - parsed : null;

  useEffect(() => { focusTarget.current?.focus(); }, [stage]);
  useEffect(() => {
    let active = true;
    api(`/campaigns/${campaign.id}/donors?page=${donorPage}&pageSize=6`)
      .then((data) => { if (active) setDonors(data); })
      .catch(() => { if (active) setError('Không tải được danh sách người ủng hộ.'); });
    return () => { active = false; };
  }, [campaign.id, donorPage, donorVersion]);

  function review(event) {
    event.preventDefault(); setError('');
    if (!valid) { setError('Nhập số nguyên tối thiểu 10.000 ₫ và lời nhắn tối đa 200 ký tự.'); return; }
    if (method === 'DEMO_WALLET' && (!wallet || remaining < 0n)) { setError('Không đủ số dư ví demo. Hãy nhập số tiền nhỏ hơn.'); return; }
    if (method === 'SANDBOX_GATEWAY' && !sandboxAvailable) { setError('Cổng mô phỏng chưa chạy. Khởi động pay-sandbox rồi tải lại trang.'); return; }
    setPending({ campaignId: campaign.id, method,
      body: { donationId: crypto.randomUUID(), amount: parsed.toString(), message, isAnonymous: anonymous } });
    setStage('confirm');
  }

  async function confirm() {
    if (inFlight.current || !pending) return;
    inFlight.current = true; setBusy(true); setError('');
    const request = pending;
    let sent = false;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(request));
      sent = true;
      const sandbox = request.method === 'SANDBOX_GATEWAY';
      const data = await api(`/campaigns/${request.campaignId}/${sandbox ? 'sandbox-payments' : 'donations'}`, {
        method: 'POST', token: session.token, body: request.body,
      });
      if (sandbox && data.status === 'PENDING') {
        sessionStorage.setItem(sandboxKey(session.user.id), JSON.stringify({ id: data.id }));
        sessionStorage.removeItem(storageKey); onSandbox(data);
        if (data.checkoutUrl) { window.location.assign(data.checkoutUrl); return; }
        setStage('waiting'); setPending(null);
        setError('Link đã hết hạn. Kiểm tra kết quả phiên trước khi tạo một donation khác.'); return;
      }
      sessionStorage.removeItem(storageKey); setPending(null);
      if (data.status !== 'SUCCESS') {
        setStage('edit'); setError('Thanh toán thử nghiệm không thành công; ví demo không bị trừ.'); return;
      }
      setResult(data); setStage('success'); setDonorPage(1); setDonorVersion((v) => v + 1); await onRefresh();
    } catch (e) {
      if (sent && [400,401,403,404,409,503].includes(e.status)) {
        sessionStorage.removeItem(storageKey); setPending(null); setStage('edit'); setError(e.message);
      } else if (!sent) {
        setError('Trình duyệt chưa lưu được mã xác nhận. Chưa gửi donation.');
      } else {
        setPending(request); setStage('unknown');
        setError('Chưa xác định được kết quả. Kiểm tra lại bằng cùng mã xác nhận để tránh trừ tiền hai lần.');
      }
    } finally { inFlight.current = false; setBusy(false); }
  }
  function close() { if (!busy) onClose(stage === 'success'); }

  return <div className="dh-overlay"><section className="dh-dialog" role="dialog" aria-modal="true" aria-labelledby="donation-title"
    onKeyDown={(e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') {
        const controls = [...e.currentTarget.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href]')];
        if (e.shiftKey && document.activeElement === controls[0]) { e.preventDefault(); controls.at(-1)?.focus(); }
        else if (!e.shiftKey && document.activeElement === controls.at(-1)) { e.preventDefault(); controls[0]?.focus(); }
      }
    }}>
    <button className="dh-close" aria-label="Đóng chi tiết chiến dịch" onClick={close} disabled={busy}>×</button>
    <p className="dh-eyebrow">ỦNG HỘ THỬ NGHIỆM</p><h2 id="donation-title">{campaign.title}</h2><p className="dh-story">{campaign.story}</p>
    <progress max="100" value={campaign.progressPercent} aria-label="Tiến độ chiến dịch" />
    <p className="dh-funding"><strong>{money(campaign.amountRaised)}</strong> / {money(campaign.goalAmount || '0')} · {campaign.progressPercent}%</p>
    {error && <p className="dh-alert" role="alert">{error}</p>}
    {stage === 'success' ? <div className="dh-success" role="status"><span aria-hidden="true">✓</span><h3>Ủng hộ thành công!</h3>
      <p>{money(result.amount)} qua {result.method === 'SANDBOX_GATEWAY' ? 'cổng mô phỏng VNPay' : 'ví demo'}.</p>
      <small>Mã xác nhận: {result.id}</small><button ref={focusTarget} className="dh-primary" onClick={close}>Xem lịch sử ủng hộ</button></div>
      : stage === 'waiting' ? <p className="dh-note">Đóng cửa sổ này để xem trạng thái phiên thanh toán trên trang chính.</p>
      : !session ? <p className="dh-note">Đăng nhập ở trang chính để bắt đầu ủng hộ.</p>
      : stage === 'confirm' || stage === 'unknown' ? <div className="dh-review"><h3>{stage === 'unknown' ? 'Kiểm tra lại kết quả' : 'Xác nhận ủng hộ'}</h3>
        <dl><div><dt>Số tiền</dt><dd>{money(pending.body.amount)}</dd></div><div><dt>Phương thức</dt><dd>{pending.method === 'SANDBOX_GATEWAY' ? 'Cổng mô phỏng VNPay' : 'Ví demo'}</dd></div>
          <div><dt>Hiển thị</dt><dd>{pending.body.isAnonymous ? 'Ẩn danh' : session.user.fullName}</dd></div></dl>
        {pending.body.message && <blockquote>{pending.body.message}</blockquote>}
        <p className="dh-note">Giao dịch thử nghiệm, không chuyển tiền thật. Donation thành công không thể hủy.</p>
        <div className="dh-actions">{stage === 'confirm' && <button onClick={() => setStage('edit')} disabled={busy}>Quay lại</button>}
          <button ref={focusTarget} className="dh-primary" onClick={confirm} disabled={busy}>{busy ? 'Đang xử lý…' : stage === 'unknown' ? 'Kiểm tra lại' : pending.method === 'SANDBOX_GATEWAY' ? 'Đến cổng mô phỏng' : 'Xác nhận ủng hộ'}</button></div></div>
      : campaign.status !== 'ACTIVE' || campaign.deadline < today ? <p className="dh-note">Chiến dịch đã ngừng nhận donation. Lịch sử và tiến độ vẫn được giữ lại.</p>
      : <form className="dh-donate-form" onSubmit={review}>
        <fieldset className="dh-methods"><legend>Phương thức ủng hộ</legend>
          <label><input type="radio" name="method" checked={method === 'DEMO_WALLET'} onChange={() => setMethod('DEMO_WALLET')} />Ví demo</label>
          <label><input type="radio" name="method" checked={method === 'SANDBOX_GATEWAY'} onChange={() => setMethod('SANDBOX_GATEWAY')} />Cổng mô phỏng VNPay</label></fieldset>
        {method === 'SANDBOX_GATEWAY' && <p className="dh-note">{sandboxAvailable ? 'Chọn kết quả thành công, hủy, thiếu số dư hoặc hết hạn trên trang pay-sandbox. Ví demo không bị trừ.' : 'Cổng mô phỏng chưa chạy. Bạn vẫn có thể sử dụng ví demo.'}</p>}
        <label>Số tiền ủng hộ (VND)<input ref={focusTarget} type="text" inputMode="numeric" pattern="[0-9]+" required value={amount} onChange={(e) => setAmount(e.target.value)} aria-describedby="amount-help" /></label>
        <small id="amount-help">Tối thiểu 10.000 ₫</small><div className="dh-presets">{['10000','50000','100000','500000'].map((v) => <button key={v} type="button" className={amount === v ? 'chosen' : ''} onClick={() => setAmount(v)}>{money(v)}</button>)}</div>
        <label>Lời nhắn (không bắt buộc)<textarea rows="3" value={message} onChange={(e) => setMessage(e.target.value)} aria-describedby="message-help" /></label>
        <small id="message-help">{[...message].length}/200 ký tự · Lời nhắn được hiển thị công khai.</small>
        <label className="dh-checkbox"><input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />Ủng hộ ẩn danh</label>
        {method === 'DEMO_WALLET' && <div className="dh-balance"><span>Số dư: {wallet ? money(wallet.balance) : 'Đang tải…'}</span><strong>Sau ủng hộ: {remaining === null ? 'Đang tải…' : remaining < 0n ? 'Không đủ số dư' : money(remaining)}</strong></div>}
        <button className="dh-primary" disabled={!valid || (method === 'DEMO_WALLET' ? !wallet : !sandboxAvailable)}>Tiếp tục</button>
      </form>}
    <section className="dh-donors"><h3>Những người đồng hành <span>({donors.total})</span></h3>
      {!donors.items.length ? <p>Hãy là người đầu tiên gửi sự ủng hộ.</p> : donors.items.map((d) => <article key={d.id}><div><strong>{d.donorName === 'Anonymous' ? 'Người ủng hộ ẩn danh' : d.donorName}</strong><small>{dateTime(d.createdAt)}</small>{d.message && <p>{d.message}</p>}</div><strong>{money(d.amount)}</strong></article>)}
      {donors.total > 6 && <div className="dh-pager"><button disabled={donorPage === 1} onClick={() => setDonorPage(donorPage - 1)}>Trước</button><span>Trang {donorPage}</span><button disabled={donorPage * 6 >= donors.total} onClick={() => setDonorPage(donorPage + 1)}>Tiếp</button></div>}
    </section>
  </section></div>;
}
