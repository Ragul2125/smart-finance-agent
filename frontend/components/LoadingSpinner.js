"use client";

export default function LoadingSpinner({ size = "md", text = "" }) {
  const sizes = { sm: "w-4 h-4", md: "w-8 h-8", lg: "w-12 h-12" };
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className={`${sizes[size]} border-2 border-[#1c2236] border-t-brand-500 rounded-full animate-spin`}
           style={{ boxShadow: "0 0 12px rgba(139,92,246,0.2)" }} />
      {text && <p className="text-sm text-[#7b82a8]">{text}</p>}
    </div>
  );
}
