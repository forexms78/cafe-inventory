'use client';
import { useState } from 'react';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Button } from '@astryxdesign/core/Button';
import './modals.css';
import { saveSession } from '@/lib/auth';
import { CafeUser } from '@/types';
import { useTheme } from './ThemeProvider';

interface Props {
  open: boolean;
  onSuccess: (user: CafeUser) => void;
  onClose: () => void;
}

export default function LoginModal({ open, onSuccess, onClose }: Props) {
  const { ch } = useTheme();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    setError('');
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setError(data.error); return; }
    saveSession(data);
    onSuccess(data);
    setPassword('');
  };

  return (
    <Dialog isOpen={open} onOpenChange={o => { if (!o) onClose(); }} width={340}>
      <Layout
        header={<DialogHeader title="비밀번호 입력" onOpenChange={o => { if (!o) onClose(); }} />}
        content={
          <LayoutContent>
            <div className="dlg-body">
              {ch && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="dlg-char" src={ch.img} alt="" width={88} height={88} />
              )}
              <TextInput
                label="비밀번호"
                isLabelHidden
                type="password"
                size="lg"
                placeholder="비밀번호"
                value={password}
                onChange={setPassword}
                onEnter={handleLogin}
                status={error ? { type: 'error', message: error } : undefined}
                autoComplete="current-password"
              />
              <Button variant="primary" size="lg" width="100%" label="로그인" onClick={handleLogin} isLoading={loading} isDisabled={loading} />
            </div>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}
