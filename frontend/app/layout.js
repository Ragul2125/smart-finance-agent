import "./globals.css";

export const metadata = {
  title: "Smart Finance Agent",
  description: "MCP-powered RAG Finance Copilot — detect subscription leaks, analyze spending, and get personalized investment advice.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0f0f13] text-[#f1f1f5] antialiased">
        {children}
      </body>
    </html>
  );
}
