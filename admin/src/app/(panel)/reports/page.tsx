import { Suspense } from 'react';
import Reports from '@/views/Reports';

export default function Page() {
  return (
    <Suspense>
      <Reports />
    </Suspense>
  );
}
