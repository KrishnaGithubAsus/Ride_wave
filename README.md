<p align="center">
  <h1 align="center">🚗 RideWave</h1>
  <p align="center">
    A modern ride-sharing platform connecting drivers and passengers for seamless, shared commutes.
    <br />
    <em>Built with Next.js, Supabase & Leaflet</em>
  </p>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-In%20Development-yellow?style=for-the-badge" alt="Status" />
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/Supabase-Backend-3ECF8E?style=for-the-badge&logo=supabase" alt="Supabase" />
  <img src="https://img.shields.io/badge/Leaflet-Maps-199900?style=for-the-badge&logo=leaflet" alt="Leaflet" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="License" />
</p>

---

## 📖 About

**RideWave** is a full-stack ride-sharing web application that enables users to publish rides, search for available routes, book seats, and communicate with fellow travelers — all through an intuitive, responsive interface.

> ⚠️ **Note:** This project is currently under active development. Some features may be incomplete or subject to change.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔐 **Authentication** | Email/password auth with OTP verification via Supabase |
| 🗺️ **Interactive Maps** | Route visualization with Leaflet and OpenStreetMap |
| 🚘 **Publish Rides** | Drivers can list rides with route, time, seats & pricing |
| 🔍 **Search & Filter** | Find rides by origin, destination, date with smart filters |
| 📋 **Booking System** | Request, accept, or reject ride bookings |
| 💬 **In-App Chat** | Real-time messaging between passengers and drivers |
| 🔔 **Notifications** | Real-time bell notifications for booking events |
| ⭐ **Reviews & Ratings** | Star-based review system for completed rides |
| 👤 **User Profiles** | Editable profiles with ride history and verification badges |
| 🛡️ **Admin Panel** | Role-based admin dashboard for platform management |
| 📍 **Location Autocomplete** | Smart suggestion engine with landmarks & city data |
| 📱 **Responsive Design** | Optimized for desktop and mobile viewports |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | [Next.js 16](https://nextjs.org/) (App Router) |
| **Frontend** | React 19, CSS Modules |
| **Backend** | [Supabase](https://supabase.com/) (Auth, Database, Realtime, Edge Functions) |
| **Maps** | [Leaflet](https://leafletjs.com/) + [React Leaflet](https://react-leaflet.js.org/) |
| **Database** | PostgreSQL (via Supabase) |
| **Deployment** | Vercel (recommended) |

---

## 📂 Project Structure

```
Ride_wave/
├── app/                    # Next.js App Router pages
│   ├── admin/              # Admin dashboard
│   ├── auth/               # Login, signup, forgot-password
│   ├── dashboard/          # User dashboard & chat
│   ├── profile/            # User profile management
│   ├── publish/            # Publish a ride
│   ├── ride/               # Ride detail pages
│   ├── search/             # Search for rides
│   ├── track/              # Ride tracking
│   ├── layout.js           # Root layout
│   ├── page.js             # Landing page
│   └── globals.css         # Global styles
├── components/             # Reusable React components
│   ├── ChatWindow.js       # In-app messaging
│   ├── Navbar.js           # Navigation bar
│   ├── NotificationBell.js # Real-time notifications
│   ├── RouteMap.js         # Leaflet map integration
│   ├── SearchForm.js       # Ride search form
│   ├── RideCard.js         # Ride listing card
│   ├── ReviewModal.js      # Review submission modal
│   └── ...                 # Additional components
├── lib/                    # Utility & configuration
│   ├── supabase.js         # Supabase client (browser)
│   ├── supabase-server.js  # Supabase client (server)
│   └── utils.js            # Shared utilities
├── public/                 # Static assets
├── supabase/               # Supabase config & migrations
│   ├── functions/          # Edge functions
│   └── migrations/         # Database migrations
├── .env.example            # Environment variable template
├── next.config.mjs         # Next.js configuration
└── package.json            # Dependencies & scripts
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18.x
- **npm** ≥ 9.x (or yarn/pnpm)
- A [Supabase](https://supabase.com/) project

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/KrishnaGithubAsus/Ride_wave.git
   cd Ride_wave
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase credentials in `.env.local` (see [Environment Variables](#-environment-variables)).

4. **Run the development server**
   ```bash
   npm run dev
   ```

5. **Open** [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔑 Environment Variables

Create a `.env.local` file in the project root using `.env.example` as a template:

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anonymous/public key |

> 🔒 **Never commit `.env.local` to version control.** The `.gitignore` is already configured to exclude it.

---

## 📜 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Create optimized production build |
| `npm start` | Run production server |
| `npm run lint` | Run ESLint for code quality checks |

---

## 🗺️ Roadmap

- [x] Core authentication flow
- [x] Ride publishing & search
- [x] Booking request system
- [x] In-app chat
- [x] Notifications system
- [x] Reviews & ratings
- [ ] Payment integration
- [ ] Ride tracking with live location
- [ ] Email notifications
- [ ] PWA support
- [ ] Comprehensive test suite

---

## 🤝 Contributing

Contributions are welcome! Please read the [Contributing Guidelines](CONTRIBUTING.md) before getting started.

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- [Next.js](https://nextjs.org/) — The React framework for production
- [Supabase](https://supabase.com/) — Open-source Firebase alternative
- [Leaflet](https://leafletjs.com/) — Mobile-friendly interactive maps
- [React Leaflet](https://react-leaflet.js.org/) — React components for Leaflet maps

---

<p align="center">
  Made with ❤️ by <a href="https://github.com/<your-username>">Krishna</a>
</p>
