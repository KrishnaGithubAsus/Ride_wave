import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ToastProvider } from "@/components/NotificationBell";

export const metadata = {
  title: "RideWave — Share Your Ride Across India",
  description:
    "Find and share rides between Indian cities. Safe, affordable, and eco-friendly travel with RideWave.",
  keywords: "carpool, rideshare, India, BlaBlaCar, ride sharing, travel",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <ToastProvider>
          <Navbar />
          <main>{children}</main>
          <Footer />
        </ToastProvider>
      </body>
    </html>
  );
}

