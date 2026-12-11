'use client';

import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { AuthScene } from '@/components/common';
import { Button } from '@/components/ui';

export default function UnauthorizedPage() {
  return (
    <AuthScene
      title="Access denied"
      subtitle="Your account does not have permission to view this route."
      icon={<TriangleAlert aria-hidden className="h-5 w-5" />}
    >
      <div className="rounded-md border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning">
        Error code: 403. This route is blocked for your current role. If this looks wrong, request the
        correct role assignment from an administrator.
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/dashboard" className="min-w-[180px] flex-1">
          <Button size="lg" className="w-full">
            Go to Dashboard
          </Button>
        </Link>
        <Link href="/login" className="min-w-[180px] flex-1">
          <Button size="lg" variant="secondary" className="w-full">
            Switch Account
          </Button>
        </Link>
      </div>
    </AuthScene>
  );
}
