import { Suspense } from 'react';

import { LoadingPage } from '@/components/feedback/loading-text';
import { TasksScreen } from '@/features/tasks';

export default function HomePage() {
  // The list reads its state from the URL (`useSearchParams`), which needs a Suspense boundary.
  return (
    <Suspense fallback={<LoadingPage />}>
      <TasksScreen />
    </Suspense>
  );
}
