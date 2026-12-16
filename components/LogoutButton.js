'use client';
import { useRouter } from 'next/navigation';
import { IconLogout } from '@/components/adminIcons';

export default function LogoutButton({ collapsed = false, compact = false }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={`sb-logout${compact ? ' sb-logout-compact' : ''}`}
      title="লগআউট"
      aria-label="লগআউট"
      onClick={async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        router.push('/login');
        router.refresh();
      }}
    >
      <IconLogout size={compact ? 16 : 19} className="ico" />
      {!collapsed && !compact && <span className="txt">লগআউট</span>}
    </button>
  );
}
