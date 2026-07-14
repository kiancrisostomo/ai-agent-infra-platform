import * as React from "react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen w-screen items-center justify-center bg-[#07070C] overflow-hidden">
      {/* Dynamic Background Orbs */}
      <div className="absolute top-1/4 left-1/4 h-96 w-96 rounded-full bg-violet-600/10 blur-[100px] floating-orb" />
      <div className="absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full bg-cyan-600/10 blur-[100px] floating-orb" style={{ animationDelay: "-3s" }} />

      <div className="relative z-10 w-full max-w-md px-4">
        {children}
      </div>
    </main>
  );
}
