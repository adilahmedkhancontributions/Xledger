import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getUser()) redirect("/dashboard");
  return (
    <>
      <h2 className="mb-5 text-[22px] font-semibold tracking-tight">Sign in</h2>
      <LoginForm />
      <p className="mt-5 text-center text-[14px] text-sub">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-accent hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
