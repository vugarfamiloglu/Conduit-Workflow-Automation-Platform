'use client';
export default function SettingsPage() {
  return (
    <main className="p-6 max-w-3xl">
      <h1 className="text-xl font-semibold mb-1">Settings</h1>
      <p className="text-[12.5px] text-muted mb-5">Conduit reads its config from environment variables.</p>

      <section className="card p-5 mb-4">
        <div className="text-sm font-semibold mb-1">OpenAI</div>
        <p className="text-[12.5px] text-muted">
          AI nodes use the model named in <code className="text-ink-700">OPENAI_MODEL</code> (default
          <code className="text-ink-700"> gpt-4o-mini</code>) and the key in <code className="text-ink-700">OPENAI_API_KEY</code>.
          Change these in <code className="text-ink-700">.env</code> and restart.
        </p>
      </section>

      <section className="card p-5 mb-4">
        <div className="text-sm font-semibold mb-1">Public base URL</div>
        <p className="text-[12.5px] text-muted">
          The Webhooks page renders public URLs against <code className="text-ink-700">window.location.origin</code>.
          When running behind a tunnel (ngrok, Cloudflare Tunnel) or a real domain, set
          <code className="text-ink-700"> PUBLIC_BASE_URL</code> in <code className="text-ink-700">.env</code> for
          consistent URL display in future tooling.
        </p>
      </section>

      <section className="card p-5">
        <div className="text-sm font-semibold mb-1">Passcode</div>
        <p className="text-[12.5px] text-muted">
          Set on first launch. To rotate, delete <code className="text-ink-700">conduit.db</code> and restart (this
          wipes all workflows + runs). Stored as a salted scrypt hash; no recovery flow.
        </p>
      </section>
    </main>
  );
}
