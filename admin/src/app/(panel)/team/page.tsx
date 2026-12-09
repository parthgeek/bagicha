import { Suspense } from 'react';
import Team from '@/views/Team';

export default function Page() {
  return (
    <Suspense>
      <Team />
    </Suspense>
  );
}
