import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { appRoutes } from "@/routes";

function App() {
  return (
    <Router>
      <Routes>
        {appRoutes.map(({ path, element }) => (
          <Route key={path} path={path} element={element} />
        ))}
      </Routes>
      <footer className="pointer-events-none fixed bottom-2 left-3 z-40 font-serif text-sm text-stone-500 italic">
        Made by{" "}
        <a
          href="https://github.com/knee-son"
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto text-gold-300/80 not-italic underline decoration-gold-400/30 underline-offset-2 transition hover:text-gold-200 hover:decoration-gold-300"
        >
          Kim&rsquo;s opp
        </a>
      </footer>
    </Router>
  );
}

export default App;
