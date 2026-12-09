import { Suspense } from 'react';
import Orders from '@/views/Orders';

export default function Page() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}
