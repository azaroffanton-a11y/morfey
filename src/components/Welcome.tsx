import { Link } from "@tanstack/react-router";
import { AuthFeatures } from "@/components/AuthFeatures";

/** A guest's first screen: the name, what the service does, and the two ways in. */
export function Welcome({ pending }: { pending: boolean }) {
  return (
    <main className="auth-screen welcome-screen" data-pending={pending}>
      <div className="auth-inner">
        <header className="welcome-brand">
          <h1 className="welcome-name">Морфей</h1>
        </header>
        <div className="welcome-gallery">
          <AuthFeatures />
        </div>
        <nav className="welcome-actions" aria-label="Вход в сервис">
          <Link to="/signup" className="auth-submit">
            Создать аккаунт
          </Link>
          <Link to="/auth" className="auth-submit auth-submit-quiet">
            Войти
          </Link>
        </nav>
      </div>
    </main>
  );
}
