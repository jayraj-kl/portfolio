import "./goals.css";

// A private page: nothing on the site links to /goals, and the page sets its own noindex.
export default function GoalsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
