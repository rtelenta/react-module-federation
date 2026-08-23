export default function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>shared-state remote</h1>
      <p>
        This app has no UI of its own — it exposes <code>sharedState/store</code> and{' '}
        <code>sharedState/types</code> for other microfrontends to consume via Module
        Federation.
      </p>
    </div>
  )
}
