'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus, Pencil, ArrowUpDown, Trash2, RotateCcw, KeyRound, LogOut, ChevronRight,
} from 'lucide-react';
import { List } from '@astryxdesign/core/List';
import { Item } from '@astryxdesign/core/Item';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { CafeUser } from '@/types';
import { getSession, saveSession, clearSession } from '@/lib/auth';
import ThemeButton from '@/components/ThemeButton';
import LoginModal from '@/components/LoginModal';
import ChangePasswordModal from '@/components/ChangePasswordModal';
import { PageHead } from '@/components/CharacterCard';
import { useTheme } from '@/components/ThemeProvider';
import '../menu.css';

type IconType = typeof Plus;

function MenuRow({
  icon: Icon, label, onClick, danger, end,
}: {
  icon: IconType; label: string; onClick: () => void; danger?: boolean; end?: boolean;
}) {
  return (
    <Item
      as="li"
      density="balanced"
      align="center"
      onClick={onClick}
      startContent={<span className={danger ? 'mi mi-err' : 'mi'}><Icon size={18} aria-hidden="true" /></span>}
      label={<span className={danger ? 'err' : undefined}>{label}</span>}
      endContent={end ? <span /> : <span className="chev"><ChevronRight size={18} aria-hidden="true" /></span>}
    />
  );
}

export default function MenuPage() {
  const router = useRouter();
  const { ch } = useTheme();
  const [user, setUser] = useState<CafeUser | null>(null);
  const [ready, setReady] = useState(false); // 세션은 localStorage — 마운트 후 읽어 hydration 불일치 방지
  const [showLogin, setShowLogin] = useState(false);
  const [showChangePw, setShowChangePw] = useState(false);

  useEffect(() => {
    // localStorage 세션은 SSR에 없어 마운트 후 1회만 동기화 — hydration 불일치 방지
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(getSession());
    setReady(true);
  }, []);

  // 재고 화면 컨텍스트가 필요한 액션은 ?action= 으로 넘겨 재고 탭에서 이어서 실행
  const go = (action: string) => router.push(`/?action=${action}`);

  const roleLabel =
    user?.role === 'owner' ? '오너' : user?.role === 'developer' ? '개발자' : '매니저';

  return (
    <main className="view">
      <PageHead title="메뉴" />

      {/* 사용자 카드 */}
      {!ready ? (
        <Skeleton height={52} />
      ) : user ? (
        <div className="me">
          <Avatar name={user.name} size="md" />
          <div className="me-t">
            <p className="me-n">{user.name}</p>
            <p className="me-s">{roleLabel} · 로그인됨</p>
          </div>
        </div>
      ) : (
        <div className="me">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="me-img" src={ch ? ch.img : '/brand/dessert39-character.png'} alt="" width={44} height={44} />
          <p className="me-t me-s">로그인하면 관리 기능을 쓸 수 있어요</p>
          <Button variant="primary" size="lg" label="로그인" onClick={() => setShowLogin(true)} />
        </div>
      )}

      {/* 테마는 localStorage 기반 클라이언트 설정이라 로그인 없이도 쓸 수 있다 */}
      {ready && (
        <>
          <h2 className="sec-t">테마</h2>
          <ThemeButton />
        </>
      )}

      {ready && user && (
        <>
          <h2 className="sec-t">품목 관리</h2>
          <List hasDividers density="balanced">
            <MenuRow icon={Plus} label="품목 추가" onClick={() => go('add')} />
            <MenuRow icon={Pencil} label="최소 수량 고치기" onClick={() => go('minEdit')} />
            <MenuRow icon={ArrowUpDown} label="순서 바꾸기" onClick={() => go('reorder')} />
            <MenuRow icon={Trash2} label="품목 지우기" onClick={() => go('delete')} />
          </List>

          <h2 className="sec-t">초기화</h2>
          <List hasDividers density="balanced">
            <MenuRow icon={RotateCcw} label="카운터 재고 초기화" onClick={() => go('reset')} danger />
          </List>

          <h2 className="sec-t">계정</h2>
          <List hasDividers density="balanced">
            {(user.role === 'owner' || user.role === 'developer') && (
              <MenuRow icon={KeyRound} label="비밀번호 바꾸기" onClick={() => setShowChangePw(true)} />
            )}
            <MenuRow icon={LogOut} label="로그아웃" onClick={() => { clearSession(); setUser(null); }} end />
          </List>
        </>
      )}

      <p className="foot">디저트39 신사역점 재고관리</p>

      <LoginModal
        open={showLogin}
        onSuccess={u => { saveSession(u); setUser(u); setShowLogin(false); }}
        onClose={() => setShowLogin(false)}
      />
      <ChangePasswordModal open={showChangePw} onClose={() => setShowChangePw(false)} />
    </main>
  );
}
