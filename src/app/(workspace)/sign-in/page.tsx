import { SignInPage } from "@/components/auth/SignInPage";
import { resolveSignInReturn } from "@/lib/auth/return-path";

export const metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  return <SignInPage returnTo={resolveSignInReturn(params.next)} />;
}
