import { Suspense } from 'react';
import Offers from '@/views/Offers';

export default function Page() {
  return (
    <Suspense>
      <Offers />
    </Suspense>
  );
}
