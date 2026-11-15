export function AuthCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-md px-4 py-12">
      <div className="rounded-xl bg-white p-6 shadow-card ring-1 ring-ink-100">{children}</div>
      <p className="mt-4 text-center text-xs text-ink-500">We will never ask for your password or one-time codes by phone, email or text.</p>
    </div>
  );
}
