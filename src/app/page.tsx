import EnglishcoolApp from "./PortalApp";
import LoginForm from "./login-form";
import { getCurrentSession, isAuthConfigured } from "@/lib/session";

export const runtime = "nodejs";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [session, configured, params] = await Promise.all([
    getCurrentSession(),
    Promise.resolve(isAuthConfigured()),
    searchParams,
  ]);

  if (!session) {
    return (
      <LoginForm
        configured={configured}
        error={
          params.error === "user_not_found"
            ? "User not found in the database. Please check your username or request an account below."
            : params.error === "no_password"
              ? "User exists in the database, but no password has been set yet."
              : params.error === "wrong_password"
                ? "User exists in the database, but the password is incorrect."
                : params.error === "invalid"
                  ? "Invalid username or password."
                  : undefined
        }
      />
    );
  }

  return <EnglishcoolApp session={session} />;
}
