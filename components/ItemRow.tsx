'use client';
import { useState, useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
import { Item, CafeUser, getStockStatus, Unit } from '@/types';
import { Plus, Minus, ShoppingCart, Pencil, GripVertical, Trash2 } from 'lucide-react';
import { Item as Row } from '@astryxdesign/core/Item';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Button } from '@astryxdesign/core/Button';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import PriceCompareModal from '@/components/PriceCompareModal';
import ExpiryModal from '@/components/ExpiryModal';
import { playClickSound } from '@/lib/sounds';

interface Props {
  item: Item;
  user: CafeUser | null;
  showExpiry: boolean;
  highlighted?: boolean;
  reorderMode?: boolean;
  minEditMode?: boolean;
  deleteMode?: boolean;
  dragHandleProps?: Record<string, unknown>;
  dragStyle?: React.CSSProperties;
  dragRef?: (el: HTMLElement | null) => void;
  saveState?: Record<string, CellSave>;
  onStockChange: (id: string, field: 'stock' | 'pantry_stock' | 'office_stock', value: number) => void;
  onStockStep: (id: string, field: 'stock' | 'pantry_stock' | 'office_stock', delta: number) => void;
  onProductNameChange: (id: string, name: string | null) => void;
  onExpiryChange: (id: string, expiry: string | null) => void;
  onMinQtyChange?: (id: string, minQty: string) => void;
  onDelete: (id: string) => void;
}

export interface ItemRowRef {
  focusStock: () => void;
}

type StockField = 'stock' | 'pantry_stock' | 'office_stock';
/** 숫자 칸 표시(저장 중·저장됨·실패). base = 이번에 바꾸기 시작한 값(+N 계산용). 상태는 app/page.tsx 의 saveStock 이 적는다 */
export type CellSave = { st: 'saving' | 'saved' | 'fail'; base: number };
const FIELD_LABEL: Record<StockField, string> = { stock: '매장', pantry_stock: '팬트리', office_stock: '사무실' };
const ST_TEXT = { saving: '저장 중', saved: '저장됨', fail: '실패' } as const;

interface StockCellRef {
  startEditing: () => void;
}

const StockCell = forwardRef<StockCellRef, {
  value: number;
  field: 'stock' | 'pantry_stock' | 'office_stock';
  itemId: string;
  name: string;
  save?: CellSave;
  canEdit: boolean;
  unit?: Unit;
  compact?: boolean;
  onStockChange: (id: string, field: 'stock' | 'pantry_stock' | 'office_stock', value: number) => void;
  onStockStep?: (id: string, field: 'stock' | 'pantry_stock' | 'office_stock', delta: number) => void;
  onEnterKey?: () => void;
  onTabKey?: () => void;
}>(function StockCell({ value, field, itemId, name, save, canEdit, unit, compact, onStockChange, onStockStep, onEnterKey, onTabKey }, ref) {
  const isPercent = unit === '%';
  const maxVal = isPercent ? 100 : Infinity;
  const [editing, setEditing] = useState(false);
  const [inputVal, setInputVal] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const repeatedRef = useRef(false);
  const valueRef = useRef(value);
  const stepRef = useRef(onStockStep);

  useEffect(() => { valueRef.current = value; }, [value]);
  useEffect(() => { stepRef.current = onStockStep; }); // 반복 중에도 최신 함수로 저장

  useImperativeHandle(ref, () => ({
    startEditing: () => {
      setInputVal(isPercent ? `${value}%` : String(value));
      setEditing(true);
      setTimeout(() => inputRef.current?.select(), 0);
    },
  }));

  const displayValue = isPercent ? `${value}%` : String(value);

  const handleClickNum = () => {
    setInputVal(isPercent ? `${value}%` : String(value));
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  };

  const commitEdit = useCallback(() => {
    const stripped = inputVal.replace('%', '').trim();
    const parsed = parseInt(stripped, 10);
    if (!isNaN(parsed) && parsed >= 0) {
      onStockChange(itemId, field, Math.min(maxVal, Math.max(0, parsed)));
    }
    setEditing(false);
  }, [inputVal, itemId, field, onStockChange, maxVal]);

  const stopLongPress = useCallback(() => {
    if (delayRef.current) clearTimeout(delayRef.current);
    if (repeatRef.current) clearInterval(repeatRef.current);
    delayRef.current = null;
    repeatRef.current = null;
  }, []);

  useEffect(() => stopLongPress, [stopLongPress]); // unmount 시 반복 정리

  // 400ms 딜레이 후 150ms 반복. 끝(0·최대)에 닿으면 멈춘다 — 단추가 disabled 되면 떼는 이벤트가 안 올 수 있다
  const startLongPress = (e: React.PointerEvent, delta: number) => {
    if (e.button !== 0) return;
    stopLongPress();
    repeatedRef.current = false;
    delayRef.current = setTimeout(() => {
      repeatRef.current = setInterval(() => {
        const next = Math.min(maxVal, Math.max(0, valueRef.current + delta));
        if (next === valueRef.current) return stopLongPress();
        repeatedRef.current = true;
        playClickSound(delta > 0 ? 'plus' : 'minus');
        stepRef.current?.(itemId, field, delta);
      }, 150);
    }, 400);
  };

  // 길게 눌러 이미 올렸으면 손 뗄 때 오는 click 은 무시(키보드 click 은 detail 0)
  const handleStep = (e: React.MouseEvent, delta: number) => {
    if (repeatedRef.current && e.detail !== 0) {
      repeatedRef.current = false;
      return;
    }
    playClickSound(delta > 0 ? 'plus' : 'minus');
    onStockStep?.(itemId, field, delta);
  };

  // 터치·마우스 공용 포인터 이벤트 — 스크롤로 바뀌면 pointercancel 로 멈춘다
  const pressHandlers = (delta: number) => ({
    onPointerDown: (e: React.PointerEvent) => startLongPress(e, delta),
    onPointerUp: stopLongPress,
    onPointerLeave: stopLongPress,
    onPointerCancel: stopLongPress,
    // 메뉴만 막고 멈추지 않는다 — 터치 길게 누르기도 contextmenu 를 내서, 멈추면 반복이 죽는다
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: (e: React.MouseEvent) => handleStep(e, delta),
  });

  const label = `${name} ${FIELD_LABEL[field]}`;

  if (!canEdit) {
    const ro = <span className={compact ? 'num-c qty qty-ro' : 'qty qty-ro'}>{displayValue}</span>;
    return compact ? ro : <span className="step step-ro">{ro}</span>;
  }

  const editInput = (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      aria-label={`${label} 수량`}
      value={inputVal}
      onChange={e => setInputVal(e.target.value)}
      onBlur={commitEdit}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); commitEdit(); onEnterKey?.(); }
        else if (e.key === 'Tab') { e.preventDefault(); commitEdit(); onTabKey?.(); }
        else if (e.key === 'Escape') setEditing(false);
      }}
      className="qin"
    />
  );

  // 숫자 칸 — 누르면 직접 입력. 저장 중·저장됨·실패와 이번에 바꾼 양(+N, 매장만)을 칸 안에 보여 준다
  const st = save?.st;
  const d = save && st !== 'fail' ? value - save.base : 0;
  const numButton = (
    <button
      type="button"
      onClick={handleClickNum}
      data-stock-btn={field}
      data-st={st}
      className={compact ? 'num-c qty' : 'qty'}
      aria-label={`${label} ${displayValue}, 눌러서 직접 입력`}
    >
      <span className="qty-r">
        <span>{displayValue}</span>
        {!compact && d !== 0 && <span className="qty-d">{d > 0 ? `+${d}` : d}</span>}
      </span>
      <span className="qty-s" aria-live={compact ? undefined : 'polite'}>{st ? ST_TEXT[st] : ''}</span>
    </button>
  );

  // 팬트리·사무실 — 숫자만 표시, 탭하면 직접 입력
  if (compact) return editing ? <span className="num-c">{editInput}</span> : numButton;

  // Astryx 단추는 isDisabled 를 aria-disabled 로 건다 — 누르기·떼기 이벤트는 그대로 오고 click 만 막힌다
  return (
    <div className="step">
      <IconButton
        {...pressHandlers(-1)}
        icon={<Minus size={18} strokeWidth={2} aria-hidden="true" />}
        label={`${label} 하나 빼기`}
        variant="secondary"
        size="lg"
        isDisabled={value <= 0}
        className="step-b"
      />
      {editing ? editInput : numButton}
      <IconButton
        {...pressHandlers(1)}
        icon={<Plus size={18} strokeWidth={2} aria-hidden="true" />}
        label={`${label} 하나 더하기`}
        variant="secondary"
        size="lg"
        isDisabled={value >= maxVal}
        className="step-b"
      />
    </div>
  );
});

const ItemRow = forwardRef<ItemRowRef, Props>(function ItemRow(
  { item, user, showExpiry, highlighted, reorderMode, minEditMode, deleteMode, dragHandleProps, dragStyle, dragRef, saveState, onStockChange, onStockStep, onProductNameChange, onExpiryChange, onMinQtyChange, onDelete },
  ref
) {
  const status = getStockStatus(item);
  const canEdit = !!user;
  const unit = item.unit ?? '개';

  const stockRef = useRef<StockCellRef>(null);
  const pantryRef = useRef<StockCellRef>(null);
  const officeRef = useRef<StockCellRef>(null);
  const rowRef = useRef<HTMLElement>(null);

  const [editingProductName, setEditingProductName] = useState(false);
  const [productNameInput, setProductNameInput] = useState('');
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [showExpiryModal, setShowExpiryModal] = useState(false);

  useImperativeHandle(ref, () => ({
    focusStock: () => stockRef.current?.startEditing(),
  }));

  const goToNextRowStock = useCallback(() => {
    const nextRow = rowRef.current?.nextElementSibling as HTMLElement | null;
    if (nextRow) {
      const btn = nextRow.querySelector('[data-stock-btn="stock"]') as HTMLElement | null;
      btn?.click();
    }
  }, []);

  const startProductNameEdit = () => {
    setProductNameInput(item.product_name ?? '');
    setEditingProductName(true);
  };

  const commitProductNameEdit = () => {
    const trimmed = productNameInput.trim();
    onProductNameChange(item.id, trimmed || null);
    setEditingProductName(false);
  };

  const combinedRef = useCallback((el: HTMLElement | null) => {
    (rowRef as React.MutableRefObject<HTMLElement | null>).current = el;
    dragRef?.(el);
  }, [dragRef]);

  const cell = (field: StockField) => saveState?.[`${item.id}-${field}`];

  // 품목 이름 아래 줄 — 상태 점 · 최소·단위 · 유통기한 · 가격 비교 · 제품명(넓은 화면)
  const description = (
    <span className="ds">
      {status !== 'ok' && <StatusDot variant={status === 'danger' ? 'error' : 'warning'} label={status === 'danger' ? '부족' : '주의'} />}
      {minEditMode && canEdit ? (
        <label className="min-l">
          최소
          <input
            key={`${item.id}-min`}
            type="text"
            defaultValue={item.min_qty}
            onBlur={e => {
              const val = e.target.value.trim();
              if (val && val !== item.min_qty) onMinQtyChange?.(item.id, val);
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') { e.currentTarget.value = item.min_qty; e.currentTarget.blur(); }
            }}
            className="min-in"
          />
          · {unit}
        </label>
      ) : (
        <span>최소 {item.min_qty} · {unit}</span>
      )}
      {showExpiry && (
        canEdit ? (
          <span>· <button type="button" className="ex-b" onClick={() => setShowExpiryModal(true)} aria-label={`${item.name} 유통기한 ${item.expiry_date ?? '없음'}, 눌러서 고치기`}>{item.expiry_date ?? '유통기한 없음'}</button></span>
        ) : (
          <span>· {item.expiry_date ?? '유통기한 없음'}</span>
        )
      )}
      {item.product_name && (
        <span>
          <button type="button" className="cart-b" onClick={() => setShowPriceModal(true)} aria-label={`${item.name} 가격 비교`}>
            <ShoppingCart size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </span>
      )}
      {canEdit && (
        <span className="nm-pn">
          {editingProductName ? (
            <input
              autoFocus
              type="text"
              aria-label={`${item.name} 제품명`}
              value={productNameInput}
              onChange={e => setProductNameInput(e.target.value)}
              onBlur={commitProductNameEdit}
              onKeyDown={e => {
                if (e.key === 'Enter') commitProductNameEdit();
                if (e.key === 'Escape') setEditingProductName(false);
              }}
              placeholder="제품명"
              className="pn-in"
            />
          ) : (
            <Button
              variant="ghost"
              size="sm"
              icon={<Pencil size={14} strokeWidth={2} aria-hidden="true" />}
              label={item.product_name ?? '제품명'}
              aria-label={item.product_name ? `${item.name} 제품명 고치기` : `${item.name} 제품명 넣기`}
              onClick={startProductNameEdit}
            />
          )}
        </span>
      )}
    </span>
  );

  return (
    <Row
      as="li"
      ref={reorderMode ? combinedRef : rowRef}
      id={`item-${item.id}`}
      style={dragStyle}
      data-flash={highlighted ? '' : undefined}
      density="balanced"
      align="center"
      labelLines={2}
      label={item.name}
      description={description}
      startContent={reorderMode ? (
        <span className="drag" aria-label={`${item.name} 끌어서 옮기기`} {...dragHandleProps}>
          <GripVertical size={18} strokeWidth={2} aria-hidden="true" />
        </span>
      ) : undefined}
      endContent={
        <span className="cells">
          {/* 창은 줄(li) 안에 둔다 — 목록 형제로 두면 다음 줄 찾기(엔터·탭)가 창을 집는다 */}
          {item.product_name && showPriceModal && (
            <PriceCompareModal
              open={showPriceModal}
              itemName={item.name}
              productName={item.product_name}
              onClose={() => setShowPriceModal(false)}
            />
          )}
          {showExpiryModal && (
            <ExpiryModal
              open
              itemName={item.name}
              currentExpiry={item.expiry_date ?? null}
              onClose={() => setShowExpiryModal(false)}
              onSave={(expiry) => onExpiryChange(item.id, expiry)}
            />
          )}
          {/* 매장 — 44px 스테퍼 */}
          <StockCell
            ref={stockRef}
            value={item.stock}
            field="stock"
            itemId={item.id}
            name={item.name}
            save={cell('stock')}
            canEdit={canEdit}
            unit={unit}
            onStockChange={onStockChange}
            onStockStep={onStockStep}
            onEnterKey={() => pantryRef.current?.startEditing()}
            onTabKey={() => pantryRef.current?.startEditing()}
          />
          {/* 팬트리 */}
          <StockCell
            ref={pantryRef}
            value={item.pantry_stock ?? 0}
            field="pantry_stock"
            itemId={item.id}
            name={item.name}
            save={cell('pantry_stock')}
            canEdit={canEdit}
            compact
            onStockChange={onStockChange}
            onEnterKey={() => officeRef.current?.startEditing()}
            onTabKey={() => officeRef.current?.startEditing()}
          />
          {/* 사무실 */}
          <StockCell
            ref={officeRef}
            value={item.office_stock ?? 0}
            field="office_stock"
            itemId={item.id}
            name={item.name}
            save={cell('office_stock')}
            canEdit={canEdit}
            compact
            onStockChange={onStockChange}
            onEnterKey={goToNextRowStock}
            onTabKey={goToNextRowStock}
          />
          {canEdit && deleteMode && (
            <span className="c-del">
              <IconButton variant="destructive" size="lg" icon={<Trash2 size={18} strokeWidth={2} aria-hidden="true" />} label={`${item.name} 삭제`} onClick={() => onDelete(item.id)} />
            </span>
          )}
        </span>
      }
    />
  );
});

export default ItemRow;
