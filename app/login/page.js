import { authConfigured, safeNext } from "../../lib/auth";
import PasswordInput from "../../lib/PasswordInput";

export const dynamic = "force-dynamic";
export const metadata = { title: "Log in · Cosmoxyn Revenue" };

export default async function Login({ searchParams }) {
  const sp = (await searchParams) || {};
  const on = authConfigured();
  const next = safeNext(sp.next);
  return (
    <div className="login">
      <h1>Log in</h1>
      <p className="lead">Cosmoxyn Revenue team pages</p>
      {!on || sp.e === "off" ? (
        <p className="note warn">The site is locked. The login is not set up yet: the owner must set SITE_PASSWORD and
          SESSION_SECRET for this site.</p>
      ) : (
        <form method="post" action="/api/login">
          <input type="hidden" name="next" value={next} />
          <label htmlFor="pw" className="small muted">Team password</label>
          <PasswordInput />
          <button type="submit">Log in</button>
          {sp.e === "1" && <p className="bad-text small">Wrong password. Try again.</p>}
          {sp.out === "1" && <p className="muted small">You are logged out.</p>}
        </form>
      )}
    </div>
  );
}
