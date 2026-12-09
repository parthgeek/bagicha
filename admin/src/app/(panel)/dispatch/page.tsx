import { Suspense } from 'react';
import Dispatch from '@/views/Dispatch';

export default function Page() {
  return (
    <Suspense>
      <Dispatch />
    </Suspense>
  );
}
