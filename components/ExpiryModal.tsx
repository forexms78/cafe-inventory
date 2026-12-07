'use client';
import { useState, useEffect } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Button } from '@astryxdesign/core/Button';
import './modals.css';

type DateValue = React.ComponentProps<typeof DateInput>['value'];

interface Props {
  open: boolean;
  itemName: string;
  currentExpiry: string | null;
  onClose: () => void;
  onSave: (expiry: string | null) => void;
}

// YYMMDD("260801") 또는 YYYY-MM-DD("2026-08-01") → input[type=date] 용 YYYY-MM-DD
function toInputDate(val: string | null): string {
  if (!val) return '';
  if (val.includes('-') && val.length === 10) return val;
  if (val.length === 6) {
    const yy = val.slice(0, 2);
    const mm = val.slice(2, 4);
    const dd = val.slice(4, 6);
    return `20${yy}-${mm}-${dd}`;
  }
  return '';
}

export default function ExpiryModal({ open, itemName, currentExpiry, onClose, onSave }: Props) {
  const [value, setValue] = useState(toInputDate(currentExpiry));

  useEffect(() => {
    if (open) setValue(toInputDate(currentExpiry));
  }, [open, currentExpiry]);

  const handleSave = () => {
    onSave(value || null);
    onClose();
  };

  return (
    <Dialog isOpen={open} onOpenChange={o => { if (!o) onClose(); }} width={340}>
      <Layout
        header={<DialogHeader title="유통기한 고치기" subtitle={itemName} onOpenChange={o => { if (!o) onClose(); }} />}
        content={
          <LayoutContent>
            <div className="dlg-body">
              <DateInput
                label="유통기한"
                isLabelHidden
                size="lg"
                value={(value || undefined) as DateValue}
                onChange={v => setValue(v ?? '')}
              />
              <div className="dlg-foot">
                <Button variant="secondary" size="lg" label="지우기" onClick={() => { onSave(null); onClose(); }} />
                <Button variant="primary" size="lg" label="저장" onClick={handleSave} isDisabled={!value} />
              </div>
            </div>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}
