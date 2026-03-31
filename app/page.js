'use client';
import { useState } from 'react';
import Link from 'next/link';
import styles from './page.module.css';
import SearchForm from '@/components/SearchForm';

const stats = [
  { value: '2M+', label: 'Happy Riders' },
  { value: '500+', label: 'Cities' },
  { value: '10M+', label: 'Rides Shared' },
  { value: '4.8★', label: 'Avg Rating' },
];

const steps = [
  {
    icon: '🔍',
    title: 'Search a Ride',
    desc: 'Enter your departure city, destination, and date to find available rides.',
  },
  {
    icon: '✅',
    title: 'Book Instantly',
    desc: 'Choose your preferred ride, review driver profile and book with one click.',
  },
  {
    icon: '🚗',
    title: 'Ride Together',
    desc: 'Meet your driver, share costs, and enjoy the journey across India.',
  },
];

const testimonials = [
  {
    name: 'Priya Sharma',
    city: 'Mumbai → Pune',
    text: 'I use RideWave every weekend to visit my family. So much cheaper than trains and the drivers are always friendly!',
    rating: 5,
    avatar: 'PS',
  },
  {
    name: 'Rahul Verma',
    city: 'Delhi → Jaipur',
    text: 'As a driver, I offset my fuel costs completely. Highly recommend to anyone doing regular inter-city trips.',
    rating: 5,
    avatar: 'RV',
  },
  {
    name: 'Ananya Iyer',
    city: 'Bengaluru → Chennai',
    text: 'Safe, reliable, and the live tracking feature gave my parents peace of mind. 10/10!',
    rating: 5,
    avatar: 'AI',
  },
];

const features = [
  { icon: '🛡️', title: 'Verified Drivers', desc: 'All drivers go through ID & DL verification' },
  { icon: '📍', title: 'Live GPS Tracking', desc: 'Track your ride in real-time on the map' },
  { icon: '💬', title: 'In-App Chat', desc: 'Message your driver before and during the trip' },
  { icon: '💰', title: 'Fair Prices', desc: 'Share fuel costs, not surge pricing' },
  { icon: '🌱', title: 'Eco Friendly', desc: 'Reduce carbon footprint by sharing rides' },
  { icon: '⭐', title: 'Rating System', desc: 'Rate and review after every ride for trust' },
];

export default function HomePage() {
  return (
    <div className={styles.page}>
      {/* HERO */}
      <section className={styles.hero}>
        <div className={styles.heroOrb1} />
        <div className={styles.heroOrb2} />
        <div className={styles.heroOrb3} />
        <div className="container">
          <div className={styles.heroContent}>
            <div className={styles.heroBadge}>
              <span className={styles.heroBadgeDot} />
              India's #1 Ride-Sharing App
            </div>
            <h1 className={styles.heroTitle}>
              Share the Road,
              <br />
              <span className={styles.heroGradient}>Share the Joy</span>
            </h1>
            <p className={styles.heroSubtitle}>
              Connect with fellow travellers across 500+ Indian cities. Save money, make friends,
              and reduce your carbon footprint — one shared ride at a time.
            </p>

            <div className={styles.heroSearch}>
              <SearchForm inline />
            </div>

            <div className={styles.heroStats}>
              {stats.map((s) => (
                <div key={s.label} className={styles.heroStat}>
                  <span className={styles.heroStatValue}>{s.value}</span>
                  <span className={styles.heroStatLabel}>{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className={`${styles.section} section`}>
        <div className="container">
          <div className="section-header">
            <h2>How RideWave Works</h2>
            <p>Three simple steps to your next adventure</p>
          </div>
          <div className={styles.stepsGrid}>
            {steps.map((step, i) => (
              <div key={i} className={`${styles.stepCard} glass-card`}>
                <div className={styles.stepNumber}>{i + 1}</div>
                <div className={styles.stepIcon}>{step.icon}</div>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepDesc}>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className={`${styles.featuresSection} section`}>
        <div className={styles.featuresBg} />
        <div className="container">
          <div className="section-header">
            <h2>Why Choose RideWave?</h2>
            <p>Built for India, trusted by millions</p>
          </div>
          <div className={styles.featuresGrid}>
            {features.map((f, i) => (
              <div key={i} className={`${styles.featureCard} glass-card`}>
                <div className={styles.featureIcon}>{f.icon}</div>
                <h3 className={styles.featureTitle}>{f.title}</h3>
                <p className={styles.featureDesc}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className={`${styles.section} section`}>
        <div className="container">
          <div className="section-header">
            <h2>Loved Across India</h2>
            <p>Real stories from our community</p>
          </div>
          <div className={styles.testimonialsGrid}>
            {testimonials.map((t, i) => (
              <div key={i} className={`${styles.testimonialCard} glass-card`}>
                <div className={styles.testimonialStars}>
                  {'★'.repeat(t.rating)}
                </div>
                <p className={styles.testimonialText}>"{t.text}"</p>
                <div className={styles.testimonialAuthor}>
                  <div className="avatar">{t.avatar}</div>
                  <div>
                    <div className={styles.testimonialName}>{t.name}</div>
                    <div className={styles.testimonialRoute}>{t.city}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className={`${styles.ctaSection} section`}>
        <div className={styles.ctaBg} />
        <div className="container">
          <div className={styles.ctaContent}>
            <h2 className={styles.ctaTitle}>Ready to Ride?</h2>
            <p className={styles.ctaSubtitle}>
              Join 2 million+ Indians already sharing rides and saving money.
            </p>
            <div className={styles.ctaBtns}>
              <Link href="/search" className="btn btn-primary btn-lg">
                Find a Ride →
              </Link>
              <Link href="/publish" className="btn btn-secondary btn-lg">
                Offer a Ride
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
