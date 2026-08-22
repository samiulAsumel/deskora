import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Building2 } from 'lucide-react';

type HealthStatus = 'checking' | 'ok' | 'unreachable';

function Scaffold(): React.ReactElement {
  const [apiStatus, setApiStatus] = useState<HealthStatus>('checking');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then((res) => setApiStatus(res.ok ? 'ok' : 'unreachable'))
      .catch(() => setApiStatus('unreachable'));
    return () => controller.abort();
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <div
        className="flex h-16 w-16 items-center justify-center rounded-lg"
        style={{ background: 'var(--color-primary)' }}
      >
        <Building2 className="h-8 w-8 text-white" />
      </div>
      <h1 className="text-3xl font-semibold">Roomly</h1>
      <p className="max-w-md text-sm" style={{ color: 'var(--color-text-muted)' }}>
        Real-time desk & meeting room booking. Scaffold is live — floor plan,
        booking flow, and admin dashboard land in the next milestones.
      </p>
      <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
        API:{' '}
        {apiStatus === 'checking' && 'checking…'}
        {apiStatus === 'ok' && <span className="text-green-600">connected</span>}
        {apiStatus === 'unreachable' && (
          <span className="text-red-500">
            unreachable — run <code>npm run dev:api</code> alongside{' '}
            <code>npm run dev</code>
          </span>
        )}
      </p>
    </main>
  );
}

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route path="/" element={<Scaffold />} />
    </Routes>
  );
}
