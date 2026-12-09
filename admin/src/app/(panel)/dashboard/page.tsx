import { Suspense } from 'react';
import Dashboard from '@/views/Dashboard';

export default function Page() {
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  );
}
