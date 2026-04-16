import { useState, useEffect } from 'react';

function fmt$(n) {
  return '$' + Math.round(n).toLocaleString();
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function OutreachModal({ row, onClose }) {
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  // Fetch outreach draft on mount
  useEffect(() => {
    fetch('/api/dashboard/outreach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        borrowerName: row.borrower,
        daysLate: row.daysLate,
        balance: row.balance,
        loanName: row.loanName,
        dueDate: row.dueDate,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setMessage(data.message ?? '');
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(message).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.7)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md mx-4 rounded-2xl p-6 flex flex-col gap-4"
        style={{ background: '#13131A', border: '1px solid #FFFFFF18' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-sm font-semibold" style={{ color: '#F5F5F7' }}>Draft Outreach</h3>
            <p className="text-xs mt-0.5" style={{ color: '#86868B' }}>For {row.borrower} · {row.daysLate}d late</p>
          </div>
          <button onClick={onClose} style={{ color: '#86868B', fontSize: 18, lineHeight: 1 }}>×</button>
        </div>

        {loading && (
          <div className="flex items-center gap-2 py-4">
            <span className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: '#1B4F8A', borderTopColor: 'transparent' }} />
            <span className="text-xs" style={{ color: '#86868B' }}>Drafting message…</span>
          </div>
        )}

        {error && (
          <p className="text-xs" style={{ color: '#FF453A' }}>Failed to draft: {error}</p>
        )}

        {!loading && !error && (
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            className="w-full resize-none rounded-xl text-sm p-3"
            style={{ background: '#0A0A0F', border: '1px solid #FFFFFF18', color: '#F5F5F7', outline: 'none' }}
          />
        )}

        <div className="flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium"
            style={{ background: '#FFFFFF0A', color: '#86868B' }}
          >
            Cancel
          </button>
          <button
            onClick={handleCopy}
            disabled={loading || !message}
            className="px-4 py-2 rounded-xl text-xs font-medium"
            style={{ background: '#1B4F8A', color: '#F5F5F7', opacity: loading || !message ? 0.4 : 1 }}
          >
            {copied ? 'Copied!' : 'Copy message'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DelinquencyTable({ rows = [], sfInstanceUrl = '', totalCount = null }) {
  const [sortKey, setSortKey] = useState('daysLate');
  const [sortDir, setSortDir] = useState('desc');
  const [showAll, setShowAll] = useState(false);
  const [outreachRow, setOutreachRow] = useState(null);

  const COLS = [
    { key: 'borrower', label: 'Borrower' },
    { key: 'loanName', label: 'Loan ID' },
    { key: 'balance', label: 'Balance', fmt: fmt$ },
    { key: 'daysLate', label: 'Days Late' },
    { key: 'dueDate', label: 'Due Date', fmt: fmtDate },
  ];

  const totalBalance = rows.reduce((s, r) => s + r.balance, 0);
  const parPct = totalBalance && rows.length ? null : null; // future use

  const sorted = [...rows].sort((a, b) => {
    const av = a[sortKey] ?? '';
    const bv = b[sortKey] ?? '';
    const cmp = av < bv ? -1 : av > bv ? 1 : 0;
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const displayed = showAll ? sorted : sorted.slice(0, 50);
  const hasMore = sorted.length > 50 && !showAll;

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const sfLink = (id) =>
    sfInstanceUrl ? `${sfInstanceUrl}/lightning/r/IvytekTestPkg__Loan__c/${id}/view` : null;

  return (
    <>
      {outreachRow && <OutreachModal row={outreachRow} onClose={() => setOutreachRow(null)} />}

      <div style={{ background: '#13131A', border: '1px solid #FFFFFF10', borderRadius: 16, overflow: 'hidden' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: '1px solid #FFFFFF10' }}>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#86868B' }}>Delinquency</span>
            {rows.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: '#FF453A18', color: '#FF453A' }}>
                {rows.length} loans past due
              </span>
            )}
          </div>
          {rows.length > 0 && (
            <span className="text-sm font-semibold" style={{ color: '#F5F5F7' }}>{fmt$(totalBalance)} at risk</span>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <span className="text-sm" style={{ color: '#30D158' }}>All loans current — no delinquency</span>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" style={{ borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #FFFFFF08' }}>
                    {COLS.map((col) => (
                      <th
                        key={col.key}
                        onClick={() => handleSort(col.key)}
                        className="px-5 py-2.5 text-left cursor-pointer select-none"
                        style={{ color: sortKey === col.key ? '#F5F5F7' : '#86868B', fontWeight: 500, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.07em' }}
                      >
                        {col.label} {sortKey === col.key ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </th>
                    ))}
                    <th className="px-5 py-2.5" style={{ width: 160 }} />
                  </tr>
                </thead>
                <tbody>
                  {displayed.map((row, i) => {
                    const rowColor = row.daysLate >= 30 ? '#FF453A' : '#FF9F0A';
                    const rowBg = row.daysLate >= 30 ? '#FF453A08' : '#FF9F0A06';
                    const link = sfLink(row.id);
                    return (
                      <tr
                        key={i}
                        style={{ borderBottom: '1px solid #FFFFFF06', background: rowBg }}
                        className="group"
                        onMouseEnter={(e) => { e.currentTarget.style.background = row.daysLate >= 30 ? '#FF453A14' : '#FF9F0A10'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = rowBg; }}
                      >
                        <td className="px-5 py-3" style={{ color: '#F5F5F7', fontWeight: 500 }}>{row.borrower}</td>
                        <td className="px-5 py-3" style={{ color: '#86868B', fontFamily: 'monospace', fontSize: 12 }}>{row.loanName}</td>
                        <td className="px-5 py-3" style={{ color: '#F5F5F7' }}>{fmt$(row.balance)}</td>
                        <td className="px-5 py-3">
                          <span className="font-bold tabular-nums" style={{ color: rowColor }}>{row.daysLate}d</span>
                        </td>
                        <td className="px-5 py-3" style={{ color: '#86868B' }}>{fmtDate(row.dueDate)}</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => setOutreachRow(row)}
                              className="text-xs px-2.5 py-1 rounded-lg font-medium"
                              style={{ background: '#1B4F8A22', color: '#1B4F8A', border: '1px solid #1B4F8A44', whiteSpace: 'nowrap' }}
                            >
                              Draft outreach
                            </button>
                            {link && (
                              <a
                                href={link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs px-2.5 py-1 rounded-lg font-medium"
                                style={{ background: '#FFFFFF0A', color: '#86868B', border: '1px solid #FFFFFF10', whiteSpace: 'nowrap', textDecoration: 'none' }}
                              >
                                View loan ↗
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 flex items-center justify-between" style={{ borderTop: '1px solid #FFFFFF08' }}>
              <span className="text-xs" style={{ color: '#86868B' }}>
                Showing {displayed.length} of {rows.length} past due loans
              </span>
              {hasMore && (
                <button
                  onClick={() => setShowAll(true)}
                  className="text-xs font-medium"
                  style={{ color: '#1B4F8A' }}
                >
                  Load all {rows.length} →
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
