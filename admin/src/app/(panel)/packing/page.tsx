import { Suspense } from 'react';
import Packing from '@/views/Packing';

export default function Page() {
  return (
    <Suspense>
      <Packing />
    </Suspense>
  );
}
