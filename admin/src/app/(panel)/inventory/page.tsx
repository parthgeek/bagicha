import { Suspense } from 'react';
import Inventory from '@/views/Inventory';

export default function Page() {
  return (
    <Suspense>
      <Inventory />
    </Suspense>
  );
}
