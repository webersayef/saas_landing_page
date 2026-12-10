'use client';
import { useRouter } from 'next/navigation';
import { IconLogout } from '@/components/adminIcons';

export default function LogoutButton({ collapsed = false }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="sb-logout"
      title="লগআউট"
      aria-label="লগআউট"
      onClick={async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        router.push('/login');
        router.refresh();
      }}
    >
      <IconLogout size={19} className="ico" />
      {!collapsed && <span className="txt">লগআউট</span>}
    </button>
  );
}
