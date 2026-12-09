import { Suspense } from 'react';
import Catalog from '@/views/Catalog';

export default function Page() {
  return (
    <Suspense>
      <Catalog />
    </Suspense>
  );
}
