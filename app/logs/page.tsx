'use client';
import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { List } from '@astryxdesign/core/List';
import { Item as Row } from '@astryxdesign/core/Item';
import { PageHead } from '@/components/CharacterCard';
import LoadingView from '@/components/LoadingView';
import { useTheme } from '@/components/ThemeProvider';
import '../status.css';
import { getSession } from '@/lib/auth';
import { Item } from '@/types';

interface LogEntry {
  id: string;
  created_at: string;
  item_name: string;
  field: 'stock' | 'pantry_stock' | 'office_stock' | 'bulk_reset' | string;
  old_value: number;
  new_value: number;
  user_name: string;
}

type DateRange = 'today' | '7d' | '30d' | 'all';
type FieldFilter = 'all' | 'stock' | 'pantry_stock' | 'office_stock' | 'bulk_reset';

const FIELD_LABEL: Record<string, string> = {
  stock: '매장',
  pantry_stock: '팬트리',
  office_stock: '사무실',
  bulk_reset: '초기화',
};

const DATE_OPTIONS: { key: DateRange; label: string }[] = [
  { key: 'today', label: '오늘' },
  { key: '7d', label: '7일' },
  { key: '30d', label: '30일' },
  { key: 'all', label: '전체' },
];

const FIELD_OPTIONS: { key: FieldFilter; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'stock', label: '매장' },
  { key: 'pantry_stock', label: '팬트리' },
  { key: 'office_stock', label: '사무실' },
  { key: 'bulk_reset', label: '초기화' },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('ko-KR', {
    month: 'long', day: 'numeric', weekday: 'short',
  });
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('ko-KR', {
    hour: '2-digit', minute: '2-digit',
  });
}

function formatRelative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '방금 전';
  if (mins < 60) return `${mins}분 전`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}시간 전`;
  return `${Math.floor(hours / 24)}일 전`;
}

function getDateKey(iso: string) {
  return new Date(iso).toLocaleDateString('ko-KR');
}

// 마지막으로 받은 목록 — 다시 들어오면 바로 그리고, 새로 받으면 바꾼다
let lastLogs: { logs: LogEntry[]; items: Item[] } | null = null;

export default function LogsPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<LogEntry[]>(() => (getSession() && lastLogs?.logs) || []);
  const [items, setItems] = useState<Item[]>(() => (getSession() && lastLogs?.items) || []);
  const [loading, setLoading] = useState(() => !(getSession() && lastLogs));
  const [failed, setFailed] = useState(false);
  const { ch } = useTheme();
  const [isDeveloper, setIsDeveloper] = useState(false);

  const [dateRange, setDateRange] = useState<DateRange>('7d');
  const [fieldFilter, setFieldFilter] = useState<FieldFilter>('all');
  const [userFilter, setUserFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [anomalyOnly, setAnomalyOnly] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);

  useEffect(() => {
    const session = getSession();
    if (!session) { router.replace('/'); return; }
    setIsDeveloper(session.role === 'developer');

    Promise.all([
      fetch('/api/logs?limit=1000').then(r => r.json()),
      fetch('/api/items').then(r => r.json()),
    ]).then(([logsData, itemsData]) => {
      setLogs(Array.isArray(logsData) ? logsData : []);
      setItems(Array.isArray(itemsData) ? itemsData : []);
    }).catch(() => setFailed(true)).finally(() => setLoading(false));
  }, [router]);

  // 지운 기록까지 저장본에 따라가게 받은 뒤의 목록을 그대로 둔다
  useEffect(() => { if (!loading && !failed) lastLogs = { logs, items }; }, [logs, items, loading, failed]);

  const handleDeleteLog = async (logId: string) => {
    await fetch(`/api/logs?id=${logId}`, { method: 'DELETE' }).catch(() => {});
    setLogs(prev => prev.filter(l => l.id !== logId));
  };

  const categoryMap = useMemo(() => {
    const m: Record<string, string> = {};
    items.forEach(i => { m[i.name] = i.category; });
    return m;
  }, [items]);

  const users = useMemo(() => {
    const s = new Set(logs.map(l => l.user_name).filter(Boolean));
    return Array.from(s);
  }, [logs]);

  const filteredLogs = useMemo(() => {
    let result = [...logs];

    if (dateRange !== 'all') {
      const cutoff = new Date();
      if (dateRange === 'today') cutoff.setHours(0, 0, 0, 0);
      else if (dateRange === '7d') cutoff.setDate(cutoff.getDate() - 7);
      else if (dateRange === '30d') cutoff.setDate(cutoff.getDate() - 30);
      result = result.filter(l => new Date(l.created_at) >= cutoff);
    }

    if (fieldFilter !== 'all') result = result.filter(l => l.field === fieldFilter);
    if (userFilter !== 'all') result = result.filter(l => l.user_name === userFilter);
    if (search.trim()) result = result.filter(l =>
      l.item_name.toLowerCase().includes(search.toLowerCase())
    );
    if (anomalyOnly) result = result.filter(l =>
      l.new_value === 0 && l.field !== 'bulk_reset'
    );

    return result;
  }, [logs, dateRange, fieldFilter, userFilter, search, anomalyOnly]);

  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayCount = logs.filter(l => new Date(l.created_at) >= today).length;

    const counts: Record<string, number> = {};
    logs.forEach(l => {
      if (l.field !== 'bulk_reset') counts[l.item_name] = (counts[l.item_name] || 0) + 1;
    });
    const topItem = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

    const zeroEvents = logs.filter(l => l.new_value === 0 && l.field !== 'bulk_reset').length;
    const lastReset = logs.find(l => l.field === 'bulk_reset');

    return { todayCount, topItem, zeroEvents, lastReset };
  }, [logs]);

  const groupedLogs = useMemo(() => {
    const groups: { dateKey: string; label: string; entries: LogEntry[] }[] = [];
    for (const log of filteredLogs) {
      const dateKey = getDateKey(log.created_at);
      const existing = groups.find(g => g.dateKey === dateKey);
      if (existing) existing.entries.push(log);
      else groups.push({ dateKey, label: formatDate(log.created_at), entries: [log] });
    }
    return groups;
  }, [filteredLogs]);

  const itemTimeline = useMemo(() => {
    if (!selectedItem) return [];
    return logs.filter(l => l.item_name === selectedItem && l.field !== 'bulk_reset');
  }, [logs, selectedItem]);

  if (loading) {
    return (
      <main className="view">
        <PageHead title="기록" />
        <LoadingView sum />
      </main>
    );
  }

  const chips = (opts: { key: string; label: string }[], cur: string, set: (k: never) => void) =>
    opts.map(o => (
      <button key={o.key} type="button" className="log-chip" aria-pressed={cur === o.key} onClick={() => set(o.key as never)}>
        {o.label}
      </button>
    ));
  const sign = (d: number) => (d > 0 ? '+' : '') + d;
  const tone = (d: number) => (d > 0 ? 'log-up' : d < 0 ? 'log-dn' : undefined);

  return (
    <main className="view">
      <PageHead title="기록" />

      {failed && (
        <div className="empty">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {ch && <img src={ch.img} alt="" />}
          <b className="log-err">기록을 불러오지 못했어요</b>
          <p>잠시 뒤 다시 열어 주세요</p>
        </div>
      )}

      {!failed && (<>
      <div className="sum log-sum">
        <div><p className="k">오늘 변경</p><p className="n">{stats.todayCount}건</p></div>
        <div>
          <p className="k">최다 변경 품목</p>
          <p className="n">{stats.topItem?.[0] ?? '없음'}</p>
          {stats.topItem && <p className="k">{stats.topItem[1]}회</p>}
        </div>
        <div><p className="k">0 도달 이벤트</p><p className={`n${stats.zeroEvents > 0 ? ' bad' : ''}`}>{stats.zeroEvents}건</p></div>
        <div><p className="k">마지막 초기화</p><p className="n">{stats.lastReset ? formatRelative(stats.lastReset.created_at) : '없음'}</p></div>
      </div>

      <div className="log-tools">
        <input
          type="search"
          aria-label="품목명 검색"
          placeholder="품목명 검색"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="log-ctl"
        />
        <div className="log-chips">
          {chips(DATE_OPTIONS, dateRange, setDateRange)}
          <span aria-hidden="true" style={{ width: 1, height: 20, background: 'var(--color-border)', flexShrink: 0 }} />
          {chips(FIELD_OPTIONS, fieldFilter, setFieldFilter)}
        </div>
        <div className="log-chips">
          <select aria-label="사용자" value={userFilter} onChange={e => setUserFilter(e.target.value)} className="log-ctl">
            <option value="all">전체 사용자</option>
            {users.map(u => <option key={u} value={u}>{u}</option>)}
          </select>
          <button type="button" className="log-chip" aria-pressed={anomalyOnly} onClick={() => setAnomalyOnly(v => !v)}>
            0 도달만 보기
          </button>
          <span className="cnt" style={{ marginLeft: 'auto', flexShrink: 0, whiteSpace: 'nowrap' }}>{filteredLogs.length}건</span>
        </div>
      </div>

      {selectedItem && (
        <section className="tl">
          <div className="tl-hd">
            <b>{selectedItem}{categoryMap[selectedItem] ? ` · ${categoryMap[selectedItem]}` : ''}</b>
            <button type="button" className="tl-x" onClick={() => setSelectedItem(null)} aria-label="이력 닫기">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          {itemTimeline.length === 0 ? (
            <p className="hd-sub" style={{ padding: '12px 0 16px' }}>변경 이력이 없어요</p>
          ) : (
            <div className="tl-list">
              <List density="compact">
                {itemTimeline.map((log, i) => {
                  const diff = log.new_value - log.old_value;
                  return (
                    <Row
                      key={i}
                      as="li"
                      density="compact"
                      label={`${FIELD_LABEL[log.field] ?? log.field} · ${log.user_name}`}
                      description={formatTime(log.created_at)}
                      endContent={<span className="log-v">{log.old_value} → <b>{log.new_value}</b> <b className={tone(diff)}>{sign(diff)}</b></span>}
                    />
                  );
                })}
              </List>
            </div>
          )}
        </section>
      )}

      {filteredLogs.length === 0 ? (
        <div className="empty">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {ch && <img src={ch.img} alt="" />}
          {logs.length === 0 ? (
            <>
              <b>아직 기록이 없어요</b>
              <p>재고 화면에서 수량을 바꾸면 여기에 쌓여요</p>
            </>
          ) : (
            <b>조건에 맞는 기록이 없어요</b>
          )}
        </div>
      ) : (
        groupedLogs.map(({ dateKey, label, entries }) => (
          <section key={dateKey}>
            <h2 className="sec-t">{label} <span className="cnt">{entries.length}건</span></h2>
            <List hasDividers density="balanced">
              {entries.map((log, i) => {
                const del = isDeveloper ? (
                  <button type="button" className="log-del" onClick={() => handleDeleteLog(log.id)} aria-label="로그 삭제">
                    <X size={18} aria-hidden="true" />
                  </button>
                ) : undefined;

                if (log.field === 'bulk_reset') {
                  return (
                    <Row
                      key={i}
                      as="li"
                      density="balanced"
                      label={<span className="log-dn">전체 초기화 · {log.user_name}</span>}
                      description={`${formatTime(log.created_at)} · ${log.item_name}`}
                      descriptionLines={2}
                      endContent={del}
                    />
                  );
                }

                const diff = log.new_value - log.old_value;
                const cat = categoryMap[log.item_name];
                return (
                  <Row
                    key={i}
                    as="li"
                    density="balanced"
                    onClick={() => setSelectedItem(prev => prev === log.item_name ? null : log.item_name)}
                    label={`${log.item_name} · ${FIELD_LABEL[log.field] ?? log.field}`}
                    description={`${formatTime(log.created_at)} · ${log.user_name}${cat ? ` · ${cat}` : ''}${log.new_value === 0 ? ' · 0 도달' : ''}`}
                    endContent={
                      <>
                        <span className="log-v">{log.old_value} → <b>{log.new_value}</b> <b className={tone(diff)}>{sign(diff)}</b></span>
                        {del}
                      </>
                    }
                  />
                );
              })}
            </List>
          </section>
        ))
      )}
      </>)}
    </main>
  );
}
