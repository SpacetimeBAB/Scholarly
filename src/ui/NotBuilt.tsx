// Honest marker for a screen that is planned but not built yet (no fake content).
export default function NotBuilt({ screen, title }: { screen: string; title: string }) {
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '120px 20px' }}>
      <section className="panel" style={{ padding: 32 }} role="status">
        <h1 style={{ fontSize: 24, marginBottom: 8 }}>{title}</h1>
        <p style={{ color: 'var(--ink-soft)' }}>This screen is not built yet. It is {screen} in the V2 build plan.</p>
      </section>
    </main>
  );
}
