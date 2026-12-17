import { render } from "preact";

export function App() {
  return (
    <main>
      <h1>case-academy</h1>
      <p>Scaffold only. No features yet.</p>
    </main>
  );
}

const root = document.getElementById("app");
if (root) render(<App />, root);
