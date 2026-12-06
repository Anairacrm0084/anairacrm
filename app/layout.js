import "./globals.css";

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://crm.anairapos.in"),
  title: "Anaira CRM — Hotel & Restaurant Intelligence",
  description: "Premium Customer 360 and Revenue Management"
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
