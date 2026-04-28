"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "../../components/Sidebar";
import { isLoggedIn } from "../../lib/api";

export default function AppLayout({ children }) {
  const router  = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isLoggedIn()) router.replace("/login");
    else setReady(true);
  }, [router]);

  if (!ready) return (
    <div className="min-h-screen flex items-center justify-center bg-[#080b14]">
      <div className="w-8 h-8 border-2 border-[#1c2236] border-t-brand-500 rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#080b14]">
      <Sidebar />
      <main className="flex-1 ml-60 min-h-screen">
        <div className="max-w-6xl mx-auto px-6 py-8">{children}</div>
      </main>
    </div>
  );
}
