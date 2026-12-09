'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { ROLE_HOME } from '@/lib/rbac';
import { BrandMark } from '@/components/ui';

export default function Home() {
  const router = useRouter();
  const booted = useStore((s) => s.booted);
  const role = useStore((s) => s.session?.role);
  useEffect(() => {
    if (booted) router.replace(role ? ROLE_HOME[role] : '/login');
  }, [booted, role, router]);
  return (
    <div className="boot">
      <div className="mark"><BrandMark size={48} /></div>
    </div>
  );
}
