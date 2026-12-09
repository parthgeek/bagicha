import { Suspense } from 'react';
import Payments from '@/views/Payments';

export default function Page() {
  return (
    <Suspense>
      <Payments />
    </Suspense>
  );
}
