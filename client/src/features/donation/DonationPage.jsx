import { useEffect, useRef, useState } from 'react';
import DonationDialog from './DonationDialog';
import { api, confirmationKey, dateTime, money, readStorage, returnSessionId, sandboxKey, SESSION_KEY } from './api';
import './DonationPage.css';
const PAGE_SIZE = 6;

function Pager({ page, total, onChange }) {
  return <div className="dh-pager"><button disabled={page === 1} onClick={() => onChange(page - 1)}>Trước</button><span>Trang {page} · {total} kết quả</span><button disabled={page * PAGE_SIZE >= total} onClick={() => onChange(page + 1)}>Tiếp</button></div>;
}

export default function DonationPage() {
  const [session, setSession] = useState(() => readStorage(SESSION_KEY));
  const [email, setEmail] = useState('donor@impacthub.test');
  const [password, setPassword] = useState('');
  const [wallet, setWallet] = useState(null);
  const [campaigns, setCampaigns] = useState({ items: [], total: 0 });
  const [history, setHistory] = useState({ items: [], total: 0 });
  const [campaignPage, setCampaignPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [tab, setTab] = useState('campaigns');
  const [selected, setSelected] = useState(null);
  const [sandbox, setSandbox] = useState(null);
  const [settings, setSettings] = useState({ available: false });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const opener = useRef(null);
  const selection = useRef(0);
  const token = session?.token;

  useEffect(() => {
    let active = true;
    api(`/campaigns?page=${campaignPage}&pageSize=${PAGE_SIZE}`).then((data) => { if (active) setCampaigns(data); })
      .catch(() => { if (active) setError('Không tải được chiến dịch. Kiểm tra backend rồi tải lại trang.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [campaignPage]);

  useEffect(() => {
    let active = true;
    api('/donations/sandbox/settings').then((data) => { if (active) setSettings(data); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!token) return;
    Promise.all([api('/donations/wallet', { token }), api(`/donations?page=${historyPage}&pageSize=${PAGE_SIZE}`, { token })])
      .then(([w, h]) => { if (active) { setWallet(w); setHistory(h); } })
      .catch((e) => {
        if (!active) return;
        if (e.status === 401) { sessionStorage.removeItem(SESSION_KEY); setSession(null); setWallet(null); }
        setError(e.message || 'Không tải được ví và lịch sử.');
      });
    return () => { active = false; };
  }, [token, historyPage]);

  useEffect(() => {
    let active = true;
    const id = token && (returnSessionId() || readStorage(sandboxKey(session.user.id))?.id);
    if (id) api(`/donations/sandbox/${id}`, { token }).then((data) => { if (active) setSandbox(data); })
      .catch((e) => { if (active) setError(e.message || 'Không tìm thấy phiên thanh toán.'); });
    return () => { active = false; };
  }, [token, session]);

  async function login(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const data = await api('/auth/login', { method: 'POST', body: { email, password } });
      if (!data.user.roles.includes('DONOR')) throw new Error('Tài khoản cần vai trò DONOR.');
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
      generation.current++; setSession(data); setPassword(''); setWallet(null); setHistoryPage(1);
    } catch (e) { setError(e.message || 'Không kết nối được backend.'); }
    finally { setBusy(false); }
  }

  function logout() {
    generation.current++; sessionStorage.removeItem(SESSION_KEY);
    setSession(null); setSelected(null); setSandbox(null); setWallet(null); setHistory({ items: [], total: 0 }); setTab('campaigns'); setError('');
  }

  async function refresh() {
    const version = generation.current;
    try {
      const [w, h, list, detail] = await Promise.all([
        api('/donations/wallet', { token }), api(`/donations?page=1&pageSize=${PAGE_SIZE}`, { token }),
        api(`/campaigns?page=${campaignPage}&pageSize=${PAGE_SIZE}`),
        selected ? api(`/campaigns/${selected.id}`) : Promise.resolve(null),
      ]);
      if (version !== generation.current) return;
      setWallet(w); setHistory(h); setHistoryPage(1); setCampaigns(list);
      if (detail) setSelected((current) => current?.id === detail.id ? detail : current);
    } catch { if (version === generation.current) setError('Chưa cập nhật được dữ liệu mới. Tải lại trang để xem kết quả.'); }
  }

  async function openCampaign(campaign) {
    opener.current = document.activeElement;
    const selectionVersion = ++selection.current;
    const version = generation.current;
    setError('');
    try {
      const pending = session && readStorage(confirmationKey(session.user.id));
      const id = pending?.campaignId || campaign.id;
      const [detail, config] = await Promise.all([api(`/campaigns/${id}`), api('/donations/sandbox/settings')]);
      if (version !== generation.current) return;
      if (selectionVersion !== selection.current) return;
      setSettings(config); setSelected(detail);
    } catch (e) { setError(e.message || 'Không tải được chiến dịch.'); }
  }

  async function checkSandbox() {
    setBusy(true); setError('');
    const version = generation.current;
    try {
      const result = await api(`/donations/sandbox/${sandbox.id}`, { token });
      if (version !== generation.current) return;
      setSandbox(result);
      if (result.status !== 'PENDING') sessionStorage.removeItem(sandboxKey(session.user.id));
      await refresh();
    } catch (e) { if (version === generation.current) setError(e.message || 'Chưa tải được kết quả.'); }
    finally { setBusy(false); }
  }

  function closeDialog(success) {
    selection.current++;
    setSelected(null);
    if (success) setTab('history');
    requestAnimationFrame(() => opener.current?.focus());
  }

  return <div className="dh-app">
    <header className="dh-header"><a href="/" className="dh-brand"><span className="dh-brand-mark">i</span>ImpactHub<span className="dh-badge">THỬ NGHIỆM</span></a>
      <nav aria-label="Điều hướng"><button className={tab === 'campaigns' ? 'active' : ''} onClick={() => setTab('campaigns')}>Chiến dịch</button>{session && <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>Lịch sử ủng hộ</button>}</nav>
      {session && <div className="dh-account"><span>{session.user.fullName}</span><button onClick={logout} disabled={busy}>Đăng xuất</button></div>}</header>
    <main className="dh-main"><section className="dh-intro"><div><p className="dh-eyebrow">CÙNG NHAU TẠO THAY ĐỔI</p><h1>Một hành động nhỏ.<br /><em>Một cơ hội mới.</em></h1><p>Chọn một chiến dịch bạn quan tâm và gửi đi sự ủng hộ.</p></div>
      <aside className="dh-wallet"><span>Số dư ví demo</span><strong>{wallet ? money(wallet.balance) : session ? 'Đang tải…' : '2.500.000 ₫'}</strong><p>{session ? 'Số dư được lưu trong tài khoản của bạn.' : 'Số dư khởi tạo một lần cho mỗi tài khoản.'}</p><small>Tiền mô phỏng · Không nạp, rút hay chuyển tiền thật</small></aside></section>
      {sandbox && <section className="dh-payment-result" role="status"><div><strong>Cổng mô phỏng VNPay · {sandbox.status === 'SUCCESS' ? 'Ủng hộ thành công' : sandbox.status === 'FAILED' ? 'Không ghi nhận donation' : 'Đang chờ xác nhận'}</strong>
        <p>{sandbox.status === 'SUCCESS' ? `${money(sandbox.amount)} đã được ghi nhận. Ví demo không bị trừ.` : sandbox.status === 'FAILED' ? 'Thanh toán thử nghiệm thất bại, bị hủy hoặc chiến dịch đã ngừng nhận donation.' : 'Kết quả được xác nhận từ IPN của cổng mô phỏng, không dựa vào URL trình duyệt.'}</p><small>Mã phiên: {sandbox.id}</small></div>
        <button onClick={checkSandbox} disabled={busy}>{busy ? 'Đang kiểm tra…' : 'Kiểm tra kết quả'}</button></section>}
      {error && <p className="dh-alert" role="alert">{error}</p>}
      {!session && <section className="dh-login"><h2>Đăng nhập để ủng hộ</h2><p>Tài khoản mẫu: donor@impacthub.test · Mật khẩu: Demo@2026</p><form onSubmit={login}>
        <label>Email<input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label><label>Mật khẩu<input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label><button className="dh-primary" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button></form></section>}
      {tab === 'campaigns' ? <section><div className="dh-section-title"><div><p className="dh-eyebrow">NƠI SỰ QUAN TÂM BẮT ĐẦU</p><h2>Chiến dịch cộng đồng</h2></div><span>{campaigns.total} chiến dịch</span></div>
        {loading ? <p role="status">Đang tải chiến dịch…</p> : <div className="dh-grid">{campaigns.items.map((c) => <article className="dh-card" key={c.id}><div className="dh-image">{c.coverImageUrl && <img src={c.coverImageUrl} alt="" loading="lazy" />}<span>{c.status === 'ACTIVE' ? 'Đang gây quỹ' : 'Đã kết thúc'}</span></div>
          <div className="dh-card-body"><p className="dh-organizer">{c.organizerName}</p><h3>{c.title}</h3><p className="dh-summary">{c.summary}</p><progress max="100" value={c.progressPercent} aria-label={`Tiến độ ${c.title}`} /><p className="dh-funding"><strong>{money(c.amountRaised)}</strong><span>/ {money(c.goalAmount || '0')}</span></p><div className="dh-card-footer"><span>Hạn: {c.deadline}</span><button onClick={() => openCampaign(c)}>Xem chiến dịch ↗</button></div></div></article>)}</div>}
        {!loading && !campaigns.items.length && <p>Chưa có chiến dịch công khai.</p>}<Pager page={campaignPage} total={campaigns.total} onChange={(page) => { setLoading(true); setCampaignPage(page); }} /></section>
      : <section><div className="dh-section-title"><div><p className="dh-eyebrow">NHỮNG ĐÓNG GÓP CỦA BẠN</p><h2>Lịch sử ủng hộ</h2></div><span>{history.total} lần ủng hộ</span></div>
        {!history.items.length ? <p className="dh-empty">Bạn chưa có donation thành công.</p> : <div className="dh-table-wrap"><table><thead><tr><th>Chiến dịch / thời gian</th><th>Số tiền</th><th>Phương thức</th><th>Kết quả</th></tr></thead><tbody>{history.items.map((d) => <tr key={d.id}><td><strong>{d.campaignTitle}</strong><small>{dateTime(d.createdAt)}</small>{d.message && <p>{d.message}</p>}</td><td>{money(d.amount)}</td><td>{d.method === 'SANDBOX_GATEWAY' ? 'Cổng mô phỏng VNPay' : 'Ví demo'}<small>{d.isAnonymous ? 'Ẩn danh' : 'Công khai'}</small></td><td><span className="dh-success-pill">Thành công</span></td></tr>)}</tbody></table></div>}
        <Pager page={historyPage} total={history.total} onChange={setHistoryPage} /></section>}
    </main><footer className="dh-footer">ImpactHub · Kết nối sự quan tâm với hành động.<span>Đồ án học phần · Toàn bộ thanh toán là mô phỏng.</span></footer>
    {selected && <DonationDialog key={selected.id} campaign={selected} session={session} wallet={wallet} sandboxAvailable={settings.available} onClose={closeDialog} onRefresh={refresh} onSandbox={setSandbox} />}
  </div>;
}
