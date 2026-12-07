'use client';
import { useState, useEffect } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Button } from '@astryxdesign/core/Button';
import './modals.css';
import { Category, CATEGORIES, Unit, UNITS } from '@/types';

interface Props {
  open: boolean;
  initialCategory: Category;
  onClose: () => void;
  onAdd: (category: Category, name: string, unit: Unit, minQty: string, initialStock: number, expiryDate?: string) => void;
}

const HAS_EXPIRY: Category[] = ['오믈렛 및 마카롱', '도쿄롤', '케익'];

export default function AddItemModal({ open, initialCategory, onClose, onAdd }: Props) {
  const [selectedCategory, setSelectedCategory] = useState<Category>(initialCategory);
  const [selectedUnit, setSelectedUnit] = useState<Unit>('개');
  const [name, setName] = useState('');
  const [minQty, setMinQty] = useState('');
  const [initialStock, setInitialStock] = useState('');
  const [expiry, setExpiry] = useState('');

  useEffect(() => {
    if (open) {
      setSelectedCategory(initialCategory);
      setSelectedUnit('개');
      setName('');
      setMinQty('');
      setInitialStock('');
      setExpiry('');
    }
  }, [open, initialCategory]);

  const hasExpiry = HAS_EXPIRY.includes(selectedCategory);
  const isPercent = selectedUnit === '%';

  const handleAdd = () => {
    if (!name.trim()) return;
    const stock = parseInt(initialStock) || 0;
    const clampedStock = isPercent ? Math.min(100, Math.max(0, stock)) : stock;
    onAdd(
      selectedCategory,
      name.trim(),
      selectedUnit,
      minQty || (isPercent ? '0' : '0'),
      clampedStock,
      hasExpiry && expiry ? expiry : undefined,
    );
    onClose();
  };

  const unitLabel = isPercent ? '%' : selectedUnit;
  return (
    <Dialog isOpen={open} onOpenChange={o => { if (!o) onClose(); }} width={380}>
      <Layout
        header={<DialogHeader title="품목 추가" onOpenChange={o => { if (!o) onClose(); }} />}
        content={
          <LayoutContent>
            <div className="dlg-body">
              <div role="group" aria-labelledby="add-cat">
                <p className="dlg-lbl" id="add-cat">카테고리</p>
                <div className="dlg-grp">
                  {CATEGORIES.map(cat => (
                    <Button key={cat} size="lg" variant={selectedCategory === cat ? 'primary' : 'secondary'} label={cat}
                      aria-pressed={selectedCategory === cat} onClick={() => setSelectedCategory(cat)} />
                  ))}
                </div>
              </div>

              <div role="group" aria-labelledby="add-unit">
                <p className="dlg-lbl" id="add-unit">단위</p>
                <div className="dlg-unit">
                  {UNITS.map(u => (
                    <Button key={u} size="lg" variant={selectedUnit === u ? 'primary' : 'secondary'} label={u}
                      aria-pressed={selectedUnit === u} onClick={() => setSelectedUnit(u)} />
                  ))}
                </div>
              </div>

              <TextInput
                label="품목명"
                size="lg"
                placeholder="예) 바닐라 파우더"
                value={name}
                onChange={setName}
                onEnter={handleAdd}
                hasAutoFocus
              />

              <div className="dlg-row2">
                <TextInput
                  label={`최소 수량 (${unitLabel})`}
                  size="lg"
                  inputMode="numeric"
                  placeholder={isPercent ? '예) 30' : '예) 2'}
                  value={minQty}
                  onChange={setMinQty}
                />
                <TextInput
                  label={`초기 재고 (${unitLabel})`}
                  size="lg"
                  inputMode="numeric"
                  placeholder={isPercent ? '0~100' : '0'}
                  value={initialStock}
                  onChange={setInitialStock}
                />
              </div>

              {hasExpiry && (
                <TextInput
                  label="유통기한"
                  size="lg"
                  placeholder="예) 260801"
                  value={expiry}
                  onChange={setExpiry}
                />
              )}

              <Button variant="primary" size="lg" width="100%" label={`${selectedCategory} 추가`} onClick={handleAdd} isDisabled={!name.trim()} />
            </div>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}
