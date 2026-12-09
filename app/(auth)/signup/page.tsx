import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { SignupForm } from "./SignupForm";

export const metadata = { title: "Create account" };

export default async function SignupPage() {
  if (await getUser()) redirect("/dashboard");
  const count = (await one<{ c: number }>("SELECT COUNT(*) AS c FROM users"))?.c ?? 0;
  const first = count === 0;
  return (
    <>
      <h2 className="text-[22px] font-semibold tracking-tight">{first ? "Set up your office" : "Create account"}</h2>
      <p className="mb-5 mt-1 text-[14px] text-sub">
        {first ? "You'll be the admin. You can invite everyone else afterwards." : "Ask your admin for the invite code."}
      </p>
      <SignupForm first={first} />
      <p className="mt-5 text-center text-[14px] text-sub">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
