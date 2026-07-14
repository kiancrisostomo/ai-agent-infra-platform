"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Terminal, ShieldAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { useAuthStore } from "@/lib/stores/auth";

export default function SignupPage() {
  const router = useRouter();
  const { register, isLoading } = useAuthStore();

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await register(email, password, fullName);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Registration failed. Try again.");
    }
  };

  return (
    <Card className="border border-white/10 bg-white/5 backdrop-blur-md shadow-2xl">
      <CardHeader className="text-center pb-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-cyan-500 shadow-lg shadow-violet-500/20 mb-4">
          <Terminal className="h-6 w-6 text-white" />
        </div>
        <CardTitle className="text-2xl font-bold tracking-tight text-white">Create account</CardTitle>
        <CardDescription className="text-xs text-slate-400">
          Initialize your Kairox developers platform profile
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4 pt-4">
          {error && (
            <div className="flex items-center gap-2.5 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Input
            label="Full Name"
            type="text"
            placeholder="John Doe"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            id="fullName"
          />

          <Input
            label="Email Address"
            type="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            id="email"
          />

          <Input
            label="Password"
            type="password"
            placeholder="•••••••• (min 8 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            id="password"
          />
        </CardContent>

        <CardFooter className="flex flex-col gap-4 mt-2">
          <Button type="submit" className="w-full" isLoading={isLoading}>
            Initialize Profile
          </Button>

          <p className="text-xs text-slate-400 text-center">
            Already have an account?{" "}
            <Link href="/login" className="text-violet-400 hover:text-violet-300 font-semibold underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
