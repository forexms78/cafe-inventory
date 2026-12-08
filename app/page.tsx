'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { Item, Category, Unit, CafeUser, CATEGORIES } from '@/types';
import { getSession } from '@/lib/auth';
import { Plus, Search } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { TextInput } from '@astryxdesign/core/TextInput';
import { List } from '@astryxdesign/core/List';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import CategoryTabs from '@/components/CategoryTabs';
import LowStockBanner from '@/components/LowStockBanner';
import LoadingView from '@/components/LoadingView';
import ItemRow, { type CellSave } from '@/components/ItemRow';
import SortableItemRow from '@/components/SortableItemRow';
import AddItemModal from '@/components/AddItemModal';
import { useTheme } from '@/components/ThemeProvider';
import { CharacterCard, Logo } from '@/components/CharacterCard';
import { ToastChar } from '@/components/CafeToaster';
import ExplosionOverlay from '@/components/ExplosionOverlay';
import { playExplosionSound } from '@/lib/sounds';
import { fireExplosion } from '@/lib/explosion';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import './stock.css';

const CATEGORY_OFFSETS: Record<Category, number> = {
  '파우더': 0,
  '시럽': 1000,
  '이외품목': 2000,
  '베이커리': 3000,
  '오믈렛 및 마카롱': 4000,
  '도쿄롤': 5000,
  '케익': 6000,
};

// 마지막으로 받은 목록 — 다시 들어오면 바로 그리고, 새로 받으면 바꾼다
let lastItems: Item[] | null = null;

export default function Home() {
  const { ch, cheer } = useTheme();
  const [items, setItems] = useState<Item[]>(() => (getSession() && lastItems) || []);
  const [activeCategory, setActiveCategory] = useState<Category>('파우더');
  const [user, setUser] = useState<CafeUser | null>(null);
  const [showAddItem, setShowAddItem] = useState(false);
  const [loading, setLoading] = useState(() => !(getSession() && lastItems));
  const [loadError, setLoadError] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [reorderMode, setReorderMode] = useState(false);
  const [reorderItems, setReorderItems] = useState<Item[]>([]);
  const [minEditMode, setMinEditMode] = useState(false);
  const [deleteMode, setDeleteMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const pendingActionRef = useRef<string | null>(null);
  const resetSnapshotRef = useRef<{ id: string; stock: number }[]>([]);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [explosionPhase, setExplosionPhase] = useState<'idle' | 'exploding' | 'stress' | 'rebuilding'>('idle');
  const [rebuildProgress, setRebuildProgress] = useState(0);
  const explosionCleanupRef = useRef<(() => void) | null>(null);
  const logPendingRef = useRef<Map<string, {
    originalOldValue: number;
    latestNewValue: number;
    timer: ReturnType<typeof setTimeout>;
    fired: boolean;
    logId: string | null;
  }>>(new Map());
  const toastDismissTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  // 재고 저장 상태 — 품목·칸별 직렬 큐, 진행 중 저장 수, 저장 시작·끝마다 오르는 번호, 진행 중 초기화
  const stockQueueRef = useRef<Map<string, Promise<unknown>>>(new Map());
  const inflightRef = useRef(0);
  const writeSeqRef = useRef(0);
  const resetPromiseRef = useRef<Promise<boolean> | null>(null);
  const lastSavedRef = useRef<Map<string, Item>>(new Map()); // 칸별 마지막 서버 응답 행 — 실행취소 증감 계산용
  // 숫자 칸 표시(저장 중·저장됨·실패, +N) — saveStock 이 결과만 적는다. 저장 흐름에는 쓰지 않는다
  const [cellSave, setCellSave] = useState<Record<string, CellSave>>({});
  const cellTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const undoGenRef = useRef<Map<string, number>>(new Map()); // 칸별 실행취소 세대 — 바뀌면 앞선 응답은 기록·토스트를 건너뛴다

  // 칸 표시 바꾸기. base(+N 기준)는 표시가 남아 있는 동안 처음 값을 유지한다. 저장됨·실패는 잠시 뒤 지운다
  const markCell = (key: string, st: CellSave['st'] | null, base = 0) => {
    clearTimeout(cellTimersRef.current.get(key));
    setCellSave(prev => {
      const next = { ...prev };
      if (st) next[key] = { st, base: prev[key]?.base ?? base };
      else delete next[key];
      return next;
    });
    if (st === 'saved' || st === 'fail') {
      cellTimersRef.current.set(key, setTimeout(() => markCell(key, null), st === 'saved' ? 2500 : 5000));
    }
  };

  const fetchItems = useCallback(async () => {
    const seq = writeSeqRef.current;
    const res = await fetch('/api/items', { cache: 'no-store' });
    const data = await res.json();
    // 저장 중·초기화 대기 중이거나 요청 뒤 저장이 오갔으면 낡은 값일 수 있어 버린다 — 다음 갱신이 맞춘다
    if (inflightRef.current > 0 || undoTimerRef.current || seq !== writeSeqRef.current) return;
    setItems(Array.isArray(data) ? data : []);
    setLoading(false);
    setLoadError(false); // 첫 불러오기가 실패했어도 뒤 갱신이 되면 오류 화면을 걷는다
  }, []);

  useEffect(() => { if (!loading) lastItems = items; }, [items, loading]);

  useEffect(() => {
    fetchItems().catch(() => setLoadError(true));
    const session = getSession();
    if (session) setUser(session);
  }, [fetchItems]);

  // 30초마다 자동 갱신
  useEffect(() => {
    const id = setInterval(fetchItems, 30_000);
    return () => clearInterval(id);
  }, [fetchItems]);

  // 탭으로 돌아올 때 즉시 갱신
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') fetchItems(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [fetchItems]);

  // 폭파 이펙트 진행 중 unmount 시 타이머·캔버스 정리
  useEffect(() => {
    return () => {
      explosionCleanupRef.current?.();
      explosionCleanupRef.current = null;
    };
  }, []);

  const categoryItems = items.filter(i => i.category === activeCategory);
  const showExpiry = ['오믈렛 및 마카롱', '도쿄롤', '케익'].includes(activeCategory);
  // 위치변경 중에도 순서만 사본을 따르고 값은 최신 행으로 — +/− 결과가 칸에 보이게
  const sortedItems = reorderMode ? reorderItems.map(r => items.find(i => i.id === r.id) ?? r) : categoryItems;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
  );

  const handleReorderStart = () => {
    setMinEditMode(false);
    setReorderItems([...categoryItems]);
    setReorderMode(true);
  };

  // 메뉴 탭에서 넘어온 액션(?action=...) — URL은 즉시 정리하고, 품목 로드 후 1회 실행
  useEffect(() => {
    const action = new URLSearchParams(window.location.search).get('action');
    if (action) {
      pendingActionRef.current = action;
      window.history.replaceState(null, '', '/');
    }
  }, []);

  useEffect(() => {
    if (loading || !pendingActionRef.current) return;
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (action === 'add') setShowAddItem(true);
    else if (action === 'minEdit') setMinEditMode(true);
    else if (action === 'delete') setDeleteMode(true);
    else if (action === 'reorder') handleReorderStart();
    else if (action === 'reset') setShowResetConfirm(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const handleMinQtyChange = async (id: string, minQty: string) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, min_qty: minQty } : i));
    await fetch('/api/items', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, min_qty: minQty }),
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setReorderItems(prev => {
        const oldIndex = prev.findIndex(i => i.id === active.id);
        const newIndex = prev.findIndex(i => i.id === over.id);
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  };

  const handleReorderSave = async () => {
    const offset = CATEGORY_OFFSETS[activeCategory];
    const updates = reorderItems.map((item, index) => ({
      id: item.id,
      sort_order: offset + index,
    }));
    await Promise.all(updates.map(u =>
      fetch('/api/items', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: u.id, sort_order: u.sort_order }),
      })
    ));
    setItems(prev => {
      const updated = [...prev];
      updates.forEach(u => {
        const i = updated.findIndex(item => item.id === u.id);
        if (i !== -1) updated[i] = { ...updated[i], sort_order: u.sort_order };
      });
      return updated.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    });
    setReorderMode(false);
  };

  const searchResults = searchQuery.trim().length > 0
    ? items.filter(i => i.name.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, 8)
    : [];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSelect = (item: Item) => {
    setSearchQuery('');
    setSearchOpen(false);
    setActiveCategory(item.category);
    setHighlightedId(item.id);
    setTimeout(() => {
      document.getElementById(`item-${item.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
    setTimeout(() => setHighlightedId(null), 2500);
  };

  type StockField = 'stock' | 'pantry_stock' | 'office_stock';
  type SavedItem = Item & { prev?: Item };

  // 같은 품목·칸의 저장은 앞 요청이 끝난 뒤 보낸다(순서 뒤바뀜 방지). 진행 중 초기화가 있으면 그 뒤에 보낸다.
  // saved: 성공이면 서버 행, 실패면 null, 초기화 실패로 보내지 않았으면 undefined. last: 이 칸의 마지막 요청인지
  const queueStockPatch = (key: string, body: object | (() => object)) => {
    const reset = resetPromiseRef.current;
    inflightRef.current++;
    writeSeqRef.current++;
    const run: Promise<{ saved: SavedItem | null | undefined; last: boolean }> =
      (stockQueueRef.current.get(key) ?? Promise.resolve())
        .then(async () => {
          if (reset && !(await reset)) return undefined;
          try {
            const res = await fetch('/api/items', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(typeof body === 'function' ? body() : body),
            });
            if (!res.ok) return null;
            const saved = await res.json() as SavedItem;
            lastSavedRef.current.set(key, saved);
            return saved;
          } catch {
            return null;
          }
        })
        .then(saved => {
          inflightRef.current--;
          writeSeqRef.current++;
          const last = stockQueueRef.current.get(key) === run;
          if (last) stockQueueRef.current.delete(key);
          return { saved, last };
        });
    stockQueueRef.current.set(key, run);
    return run;
  };

  const setStockValue = (id: string, field: StockField, value: (cur: number) => number) =>
    setItems(current => current.map(i => i.id === id ? { ...i, [field]: value(i[field] ?? 0) } : i));

  // 직접 입력은 절대값, +/− 단추는 증감(delta) — 둘 다 여기로 모인다
  const saveStock = async (id: string, field: StockField, body: object, next: (cur: number) => number) => {
    // 초기화 대기 중 첫 입력이면 초기화를 바로 보낸다 — 입력 저장은 queueStockPatch 가 초기화 뒤로 미룬다
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      runReset(resetSnapshotRef.current);
    }

    const item = items.find(i => i.id === id);
    const before = item?.[field] ?? 0;
    const change = next(before) - before;
    setStockValue(id, field, next);

    const logKey = `${id}-${field}`;
    const gen = undoGenRef.current.get(logKey) ?? 0;
    markCell(logKey, 'saving', before);
    const { saved, last } = await queueStockPatch(logKey, { id, ...body });
    if (saved === undefined) {
      markCell(logKey, 'fail');
      // 초기화 실패 — runReset 은 매장 칸만 되돌리므로 팬트리·사무실은 여기서 되돌린다
      if (field !== 'stock') {
        setStockValue(id, field, cur => cur - change);
        toast.error('저장 실패. 다시 시도해주세요.');
      }
      return;
    }

    if (!saved) {
      setStockValue(id, field, cur => cur - change);
      markCell(logKey, 'fail');
      toast.error('저장 실패. 다시 시도해주세요.');
      return;
    }
    // 뒤에 더 보낼 요청이 없을 때만 서버 값으로 맞춘다 — 연타 중엔 화면 값을 유지
    if (last) setStockValue(id, field, () => saved[field] ?? 0);
    if ((undoGenRef.current.get(logKey) ?? 0) !== gen) return; // 그사이 실행취소됨 — 기록·토스트 없음
    // 이 칸의 마지막 응답이면 '저장됨' — 캐릭터가 뛰고 알림 앞머리에 같은 말버릇
    const say = last ? cheer() : null;
    if (last) markCell(logKey, 'saved');

    const oldValue = saved.prev?.[field] ?? before;
    const newValue = saved[field] ?? 0;
    const itemName = item?.name ?? id;
    const fieldLabel = field === 'stock' ? '매장' : field === 'pantry_stock' ? '팬트리' : '사무실';

    // 연속 변경 디바운스: 1.5초 내 동일 품목+필드 변경은 한 줄로 묶음
    let pending = logPendingRef.current.get(logKey);
    const originalOldValue = pending ? pending.originalOldValue : oldValue;

    if (pending) {
      clearTimeout(pending.timer);
      pending.latestNewValue = newValue;
    } else {
      pending = { originalOldValue: oldValue, latestNewValue: newValue, timer: null!, fired: false, logId: null };
      logPendingRef.current.set(logKey, pending);
    }

    const capturedPending = pending;
    capturedPending.timer = setTimeout(async () => {
      const entry = logPendingRef.current.get(logKey);
      if (!entry) return;
      entry.fired = true;
      logPendingRef.current.delete(logKey);
      try {
        const res = await fetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemName,
            field,
            oldValue: entry.originalOldValue,
            newValue: entry.latestNewValue,
            user: user?.name ?? '비로그인',
          }),
        });
        const data = await res.json();
        entry.logId = data.id ?? null;
      } catch {}
    }, 1500);

    const toastId = `undo-${id}-${field}`;
    const TOAST_DURATION = 5000;

    const existingTimer = toastDismissTimersRef.current.get(toastId);
    if (existingTimer) clearTimeout(existingTimer);

    const dismissTimer = setTimeout(() => {
      toast.dismiss(toastId);
      toastDismissTimersRef.current.delete(toastId);
    }, TOAST_DURATION);
    toastDismissTimersRef.current.set(toastId, dismissTimer);

    toast(`${itemName} ${fieldLabel} ${originalOldValue} → ${newValue}`, {
      id: toastId,
      duration: TOAST_DURATION,
      // key 를 바꿔 새로 그린다 — 같은 알림이 고쳐질 때 앞 말버릇이 남지 않게
      icon: say ? <ToastChar key={Date.now()} say={say} /> : undefined,
      action: {
        label: '실행취소',
        onClick: () => {
          clearTimeout(toastDismissTimersRef.current.get(toastId));
          toastDismissTimersRef.current.delete(toastId);
          undoGenRef.current.set(logKey, (undoGenRef.current.get(logKey) ?? 0) + 1);
          setStockValue(id, field, () => originalOldValue);
          markCell(logKey, null);
          // 증감으로 되돌린다 — 차례가 왔을 때의 마지막 서버 값 기준이라 다른 기기가 넣은 증감은 남는다
          queueStockPatch(logKey, () => ({
            id, field, delta: originalOldValue - (lastSavedRef.current.get(logKey)?.[field] ?? newValue),
          })).then(({ saved: undone, last: undoLast }) => {
            if (undone === undefined) return;
            if (!undone) {
              setStockValue(id, field, () => newValue);
              toast.error('실행취소 저장 실패. 다시 시도해주세요.');
            } else if (undoLast) {
              setStockValue(id, field, () => undone[field] ?? 0);
            }
          });
          const cur = logPendingRef.current.get(logKey);
          if (cur && !cur.fired) {
            clearTimeout(cur.timer);
            logPendingRef.current.delete(logKey);
          } else if (capturedPending.logId) {
            fetch(`/api/logs?id=${capturedPending.logId}`, { method: 'DELETE' }).catch(() => {});
          }
          toast.success('실행취소 완료', { duration: 2000 });
        },
      },
    });
  };

  const handleStockChange = (id: string, field: StockField, value: number) =>
    saveStock(id, field, { [field]: value }, () => value);

  const handleStockStep = (id: string, field: StockField, delta: number) => {
    const max = items.find(i => i.id === id)?.unit === '%' ? 100 : Infinity;
    return saveStock(id, field, { field, delta }, cur => Math.min(max, Math.max(0, cur + delta)));
  };

  const handleProductNameChange = async (id: string, name: string | null) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, product_name: name } : i));
    await fetch('/api/items', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, product_name: name }),
    });
  };

  const handleExpiryChange = async (id: string, expiry: string | null) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, expiry_date: expiry } : i));
    await fetch('/api/items', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, expiry_date: expiry }),
    });
  };

  const handleDelete = async (id: string) => {
    const res = await fetch('/api/items', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (res.ok) setItems(prev => prev.filter(i => i.id !== id)); // 아래 갱신이 버려져도 바로 보이게
    fetchItems();
  };

  const handleExplode = () => {
    if (explosionPhase !== 'idle') return;
    const rects = Array.from(document.querySelectorAll('[data-explodable]')).map(el => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    });
    // 캔버스를 즉시 DOM에 삽입 — React 리렌더 대기 없음
    playExplosionSound();
    explosionCleanupRef.current = fireExplosion(rects, () => {
      setExplosionPhase('stress');
      explosionCleanupRef.current = null;
    });
    setExplosionPhase('exploding');
  };

  const handleStartRebuilding = () => {
    setExplosionPhase('rebuilding');
    setRebuildProgress(0);

    let progress = 0;
    const interval = setInterval(() => {
      const increment = Math.random() * 4 + (progress > 80 ? 0.4 : 1.5);
      progress = Math.min(100, progress + increment);
      setRebuildProgress(progress);

      if (progress >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          // 폭파 시 직접 설정한 visibility:hidden 을 React가 모르므로 여기서 복원
          document.querySelectorAll('[data-explodable]').forEach(
            el => { (el as HTMLElement).style.visibility = ''; }
          );
          setExplosionPhase('idle');
          setRebuildProgress(0);
        }, 600);
      }
    }, 60);
  };

  const handleUndoReset = () => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const snapshot = resetSnapshotRef.current;
    if (snapshot.length === 0) return;
    setItems(prev => prev.map(i => {
      const snap = snapshot.find(s => s.id === i.id);
      return snap ? { ...i, stock: snap.stock } : i;
    }));
    resetSnapshotRef.current = [];
    toast.success('초기화가 취소되었습니다');
  };

  const RESET_TOAST_ID = 'reset-all-toast';
  const RESET_TOAST_DURATION = 15000;

  const handleResetAll = () => {
    resetSnapshotRef.current = items.map(i => ({ id: i.id, stock: i.stock }));
    setItems(prev => prev.map(i => ({ ...i, stock: 0 })));
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);

    const existingResetTimer = toastDismissTimersRef.current.get(RESET_TOAST_ID);
    if (existingResetTimer) clearTimeout(existingResetTimer);
    const resetDismissTimer = setTimeout(() => {
      toast.dismiss(RESET_TOAST_ID);
      toastDismissTimersRef.current.delete(RESET_TOAST_ID);
    }, RESET_TOAST_DURATION);
    toastDismissTimersRef.current.set(RESET_TOAST_ID, resetDismissTimer);

    toast('전체 카운터 재고를 초기화했습니다', {
      id: RESET_TOAST_ID,
      duration: RESET_TOAST_DURATION,
      action: {
        label: '실행취소',
        onClick: () => {
          clearTimeout(toastDismissTimersRef.current.get(RESET_TOAST_ID));
          toastDismissTimersRef.current.delete(RESET_TOAST_ID);
          handleUndoReset();
        },
      },
    });
    undoTimerRef.current = setTimeout(() => runReset(resetSnapshotRef.current), 15000);
  };

  // 서버 초기화 — 15초 타이머와 '대기 중 첫 입력' 두 경로가 모두 여기로. 끝나기 전 재고 저장은 이 뒤로 미뤄진다
  const runReset = (snapshot: { id: string; stock: number }[]) => {
    undoTimerRef.current = null;
    resetSnapshotRef.current = [];
    // 이미 나간 초기화에 '실행취소'가 남지 않게 토스트를 닫는다
    toast.dismiss(RESET_TOAST_ID);
    clearTimeout(toastDismissTimersRef.current.get(RESET_TOAST_ID));
    toastDismissTimersRef.current.delete(RESET_TOAST_ID);
    inflightRef.current++;
    writeSeqRef.current++;
    const done: Promise<boolean> = fetch('/api/items/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snapshot }),
    })
      .then(res => res.ok, () => false)
      .then(ok => {
        inflightRef.current--;
        writeSeqRef.current++;
        if (resetPromiseRef.current === done) resetPromiseRef.current = null;
        if (!ok) {
          setItems(prev => prev.map(i => {
            const snap = snapshot.find(s => s.id === i.id);
            return snap ? { ...i, stock: snap.stock } : i;
          }));
          toast.error('초기화 실패. 다시 시도해주세요.');
          return false;
        }
        fetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemName: '전체 카운터 초기화',
            field: 'bulk_reset',
            oldValue: snapshot.filter(s => s.stock > 0).length,
            newValue: 0,
            user: user?.name ?? '비로그인',
          }),
        }).catch(() => {});
        return true;
      });
    resetPromiseRef.current = done;
    return done;
  };

  const handleAdd = async (category: Category, name: string, unit: Unit, minQty: string, initialStock: number, expiryDate?: string) => {
    const res = await fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category,
        name,
        unit,
        min_qty: minQty,
        stock: initialStock,
        expiry_date: expiryDate ?? null,
      }),
    });
    // 저장 중이면 아래 갱신이 버려질 수 있어 응답 행을 바로 넣는다(sort_order 가 최대라 맨 뒤)
    if (res.ok) {
      const added: Item = await res.json();
      setItems(prev => [...prev, added]);
    }
    fetchItems();
  };

  return (
    <>
      {explosionPhase === 'stress' && (
        <div className="fixed inset-0 z-[9999] bg-neutral-950 flex flex-col items-center justify-center select-none">
          <style>{`
            @keyframes stress-pop {
              0%   { transform: scale(0.2) rotate(-8deg); opacity: 0; }
              55%  { transform: scale(1.18) rotate(3deg); opacity: 1; }
              75%  { transform: scale(0.94) rotate(-1deg); }
              100% { transform: scale(1) rotate(0deg); opacity: 1; }
            }
            @keyframes stress-sub {
              0%   { transform: translateY(24px); opacity: 0; }
              100% { transform: translateY(0); opacity: 1; }
            }
            @keyframes stress-btn {
              0%   { transform: translateY(32px); opacity: 0; }
              100% { transform: translateY(0); opacity: 1; }
            }
          `}</style>
          <p
            className="text-rose-400 text-5xl font-bold text-center leading-tight"
            style={{ fontFamily: 'var(--font-jua)', animation: 'stress-pop 0.55s cubic-bezier(0.34,1.56,0.64,1) forwards' }}
          >
            아가님<br/>스트레스 뿌셔!
          </p>
          <p
            className="text-white text-2xl font-bold text-center mt-5"
            style={{ fontFamily: 'var(--font-jua)', animation: 'stress-sub 0.4s ease-out 0.35s both' }}
          >
            오늘도 화이팅!
          </p>
          <button
            onClick={handleStartRebuilding}
            className="mt-10 px-8 py-4 rounded-2xl text-lg font-bold text-neutral-900 bg-amber-400 hover:bg-amber-300 active:scale-95 transition-all"
            style={{ fontFamily: 'var(--font-jua)', animation: 'stress-btn 0.4s ease-out 0.7s both' }}
          >
            재건축하기
          </button>
        </div>
      )}
      <ExplosionOverlay visible={explosionPhase === 'rebuilding'} progress={rebuildProgress} />
    <main
      className="view"
      style={{
        // opacity는 건드리지 않음 — 카드는 cloneNode 후 개별 visibility:hidden으로 처리
        // stress/rebuilding 단계에서는 그 화면이 z-index로 전체를 덮음
        opacity: explosionPhase === 'stress' || explosionPhase === 'rebuilding' ? 0 : 1,
        pointerEvents: explosionPhase !== 'idle' ? 'none' : undefined,
        transition: 'none',
      }}
    >

      {/* 머리 — 캐릭터 테마면 캐릭터 카드. 넓은 화면은 '재고' 제목, 폰은 로고 */}
      <div data-explodable>
        <CharacterCard
          end={user ? (
            <span className="hd-end">
              {(user.role === 'owner' || user.role === 'developer') && (
                <Button variant="secondary" size="md" label="폭파" onClick={handleExplode} />
              )}
              <span className="wide-only">
                <Button variant="primary" size="lg" icon={<Plus size={18} strokeWidth={2} aria-hidden="true" />} label="품목 추가" onClick={() => setShowAddItem(true)} />
              </span>
              <span className="narrow-only">
                <IconButton variant="primary" size="lg" icon={<Plus size={20} strokeWidth={2} aria-hidden="true" />} label="품목 추가" onClick={() => setShowAddItem(true)} />
              </span>
            </span>
          ) : undefined}
        >
          <h1 className="hd-t wide-only">재고</h1>
          <h1 className="logo narrow-only"><Logo alt="DESSERT39 재고관리" /></h1>
          <p className="hd-sub">재고관리 · 신사역점</p>
        </CharacterCard>
      </div>

      {/* 검색 */}
      <div data-explodable ref={searchRef} className="srch">
        <TextInput
          label="품목 검색"
          isLabelHidden
          placeholder="품목 검색"
          size="lg"
          startIcon={<Search size={18} strokeWidth={2} aria-hidden="true" />}
          hasClear
          value={searchQuery}
          onChange={v => { setSearchQuery(v); setSearchOpen(true); }}
          onFocus={() => setSearchOpen(true)}
        />
        {searchOpen && searchQuery.trim().length > 0 && (
          <div className="pop" role="group" aria-label="검색 결과">
            {searchResults.length === 0 ? (
              <div className="pop-empty">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {ch && <img src={ch.img} alt="" width={36} height={36} />}
                <span>찾는 품목이 없어요</span>
              </div>
            ) : searchResults.map(item => (
              <button key={item.id} type="button" className="pop-row" onClick={() => handleSearchSelect(item)}>
                <span className="pop-n">{item.name}</span>
                <span className="pop-c">{item.category}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 부족·주의 줄 — 품목을 누르면 그 줄로 가서 잠깐 칠한다 */}
      <div data-explodable>
        <LowStockBanner items={items} loading={loading} failed={loadError} onSelect={handleSearchSelect} />
      </div>

      {/* 카테고리 탭 */}
      <div data-explodable><CategoryTabs active={activeCategory} onChange={setActiveCategory} /></div>

      {/* 켜진 모드 끝내기 */}
      {(minEditMode || deleteMode) && (
        <div className="modes">
          {minEditMode && <Button variant="secondary" size="lg" label="최소수량 수정 끝내기" onClick={() => setMinEditMode(false)} />}
          {deleteMode && <Button variant="secondary" size="lg" label="삭제 끝내기" onClick={() => setDeleteMode(false)} />}
        </div>
      )}

      {/* 재고 표 */}
      <section data-explodable className="tbl" aria-label={`${activeCategory} 재고`}>
        {loading || loadError ? (
          loadError ? (
            <div className="tbl-err" role="alert">
              <p>재고를 불러오지 못했어요</p>
              <Button variant="secondary" size="lg" label="다시 불러오기" onClick={() => { setLoadError(false); fetchItems().catch(() => setLoadError(true)); }} />
            </div>
          ) : (
            <LoadingView />
          )
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            {/* 칸 이름 — 줄과 같은 폭 배열 */}
            <div className="colhd" aria-hidden="true">
              {reorderMode && <span className="drag" />}
              <span className="c-name">품목</span>
              <span className="c-step">매장</span>
              <span className="c-n">팬트리</span>
              <span className="c-n">사무실</span>
              {user && !reorderMode && deleteMode && <span className="c-del" />}
            </div>
            <SortableContext items={sortedItems.map(i => i.id)} strategy={verticalListSortingStrategy}>
              {sortedItems.length === 0 ? (
                <div className="empty">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {ch && <img src={ch.img} alt="" width={120} height={120} />}
                  <b>품목이 없어요</b>
                </div>
              ) : (
                <List hasDividers density="balanced" edge="flush">
                  {reorderMode ? (
                    sortedItems.map(item => (
                      <SortableItemRow
                        key={item.id}
                        item={item}
                        user={user}
                        showExpiry={showExpiry}
                        saveState={cellSave}
                        onStockChange={handleStockChange}
                        onStockStep={handleStockStep}
                        onProductNameChange={handleProductNameChange}
                        onExpiryChange={handleExpiryChange}
                        onDelete={handleDelete}
                      />
                    ))
                  ) : (
                    sortedItems.map(item => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        user={user}
                        showExpiry={showExpiry}
                        highlighted={highlightedId === item.id}
                        minEditMode={minEditMode}
                        deleteMode={deleteMode}
                        saveState={cellSave}
                        onStockChange={handleStockChange}
                        onStockStep={handleStockStep}
                        onProductNameChange={handleProductNameChange}
                        onExpiryChange={handleExpiryChange}
                        onMinQtyChange={handleMinQtyChange}
                        onDelete={handleDelete}
                      />
                    ))
                  )}
                </List>
              )}
            </SortableContext>
          </DndContext>
        )}
        {reorderMode && (
          <div className="tbl-foot">
            <Button variant="primary" size="lg" width="100%" label="위치변경 저장" clickAction={handleReorderSave} />
          </div>
        )}
      </section>

      {/* 오른쪽 카테고리 바로가기(폰) — 탭 상태를 그대로 쓴다 */}
      {!reorderMode && (
        <nav className="rail" aria-label="카테고리 바로가기" data-explodable>
          {CATEGORIES.map(cat => (
            <button key={cat} type="button" aria-label={cat} aria-current={activeCategory === cat || undefined} onClick={() => setActiveCategory(cat)}>
              <span>{cat[0]}</span>
            </button>
          ))}
        </nav>
      )}

      {/* 전체 초기화 확인 */}
      <AlertDialog
        isOpen={showResetConfirm}
        onOpenChange={setShowResetConfirm}
        title="전체 카운터 재고 초기화"
        description="모든 카테고리의 카운터 재고를 0으로 초기화합니다. 실행 후 15초 안에 실행취소할 수 있습니다."
        cancelLabel="취소"
        actionLabel="초기화"
        actionVariant="destructive"
        onAction={() => { handleResetAll(); setShowResetConfirm(false); }}
      />

      {/* 모달들 */}
      <AddItemModal open={showAddItem} initialCategory={activeCategory}
        onClose={() => setShowAddItem(false)} onAdd={handleAdd} />
    </main>
    </>
  );
}
