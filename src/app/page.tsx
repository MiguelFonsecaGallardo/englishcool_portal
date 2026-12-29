import GlowSpeakApp from "./PortalApp";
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
        error={params.error === "invalid" ? "Invalid username or password." : undefined}
      />
    );
  }

  return <GlowSpeakApp session={session} />;
}
