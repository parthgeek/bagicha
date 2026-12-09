import { Suspense } from 'react';
import Customers from '@/views/Customers';

export default function Page() {
  return (
    <Suspense>
      <Customers />
    </Suspense>
  );
}
