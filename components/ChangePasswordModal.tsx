'use client';
import { useState } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Button } from '@astryxdesign/core/Button';
import './modals.css';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function ChangePasswordModal({ open, onClose }: Props) {
  const [target, setTarget] = useState<'owner' | 'manager'>('manager');
  const [myPw, setMyPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = async () => {
    if (!newPw.trim() || !myPw) return;
    setLoading(true);
    let res: Response, data: { error?: string };
    try {
      res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: target, newPassword: newPw, myPassword: myPw }),
      });
      data = await res.json().catch(() => ({}));
    } catch {
      setLoading(false);
      setMsg('연결이 끊겼습니다. 다시 눌러 주세요');
      return;
    }
    setLoading(false);
    if (res.ok) {
      setMsg('비밀번호가 변경되었습니다.');
      setNewPw('');
      setMyPw('');
      setTimeout(() => { setMsg(''); onClose(); }, 1200);
    } else {
      setMsg(data.error || '변경하지 못했습니다');
    }
  };

  const ok = msg === '비밀번호가 변경되었습니다.';
  const close = () => { setMyPw(''); setNewPw(''); setMsg(''); onClose(); };
  return (
    <Dialog isOpen={open} onOpenChange={o => { if (!o) close(); }} width={340}>
      <Layout
        header={<DialogHeader title="비밀번호 바꾸기" onOpenChange={o => { if (!o) close(); }} />}
        content={
          <LayoutContent>
            <div className="dlg-body">
              <SegmentedControl label="바꿀 계정" value={target} onChange={v => setTarget(v as 'owner' | 'manager')} layout="fill" size="lg">
                <SegmentedControlItem value="owner" label="오너" />
                <SegmentedControlItem value="manager" label="매니저" />
              </SegmentedControl>
              <TextInput
                label="내 비밀번호"
                isLabelHidden
                type="password"
                size="lg"
                placeholder="내 비밀번호"
                value={myPw}
                onChange={setMyPw}
                autoComplete="current-password"
              />
              <TextInput
                label="새 비밀번호"
                isLabelHidden
                type="password"
                size="lg"
                placeholder="새 비밀번호"
                value={newPw}
                onChange={setNewPw}
                onEnter={handleChange}
                autoComplete="new-password"
                status={msg ? { type: ok ? 'success' : 'error', message: msg } : undefined}
              />
              <Button variant="primary" size="lg" width="100%" label="변경" onClick={handleChange} isLoading={loading} isDisabled={loading} />
            </div>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}
