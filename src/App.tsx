import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useScroll,
  useTransform,
} from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Compass,
  MapPin,
  Menu,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  CAFE_INFO,
  CAFE_ZONES,
  CafeZoneId,
  CafeZoneInfo,
  MARQUEE_TAGLINES,
  TABLES,
  TableItem,
  TimeSlotId,
} from './data/cafeData';
import { CafeFloorplan3D } from './components/CafeFloorplan3D';
import { BookingPanel } from './components/BookingPanel';
import { MenuShowcase } from './components/MenuShowcase';
import { Preloader } from './components/Preloader';
import { Button } from './components/ui/Button';

const NAV_ITEMS = [
  { id: 'reserve', label: '3D Table Map', href: '#reserve' },
  { id: 'spaces', label: 'Four Rooms', href: '#spaces' },
  { id: 'menu', label: 'Menu', href: '#menu' },
  { id: 'visit', label: 'Visit Us', href: '#visit' },
];

/** Compute next Glockenspiel chime countdown (11:00 / 12:00 / 17:00 Europe/Berlin time) */
function getNextChimeCountdown(): { label: string; hhmmss: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const getNum = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? '0', 10);
  const nowSec = getNum('hour') * 3600 + getNum('minute') * 60 + getNum('second');

  const targets = [
    { sec: 11 * 3600, label: '11:00' },
    { sec: 12 * 3600, label: '12:00' },
    { sec: 17 * 3600, label: '17:00' },
  ];

  let next = targets.find((tg) => tg.sec > nowSec);
  let diffSec = next ? next.sec - nowSec : 24 * 3600 - nowSec + targets[0].sec;
  if (!next) next = targets[0];

  const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const ss = String(diffSec % 60).padStart(2, '0');
  return { label: next.label, hhmmss: `${hh}:${mm}:${ss}` };
}

export default function App() {
  const [selectedTable, setSelectedTable] = useState<TableItem | null>(TABLES[1]);
  const [activeZone, setActiveZone] = useState<CafeZoneId>('all');
  const [timeSlot, setTimeSlot] = useState<TimeSlotId>('morning');
  const [partySize, setPartySize] = useState<number>(2);

  const [preloaderDone, setPreloaderDone] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeNav, setActiveNav] = useState<string>('reserve');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalZone, setModalZone] = useState<CafeZoneInfo | null>(null);
  const [chime, setChime] = useState(() => getNextChimeCountdown());

  const mobileCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll();
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroParallaxY = useTransform(heroProgress, [0, 1], ['0%', '8%']);
  const heroParallaxScale = useTransform(heroProgress, [0, 1], [1, 1.07]);

  // Live Munich Glockenspiel clock countdown
  useEffect(() => {
    const id = window.setInterval(() => setChime(getNextChimeCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Scroll header compaction (>= 24px)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Active nav pill tracking via IntersectionObserver
  useEffect(() => {
    const ids = ['reserve', 'spaces', 'menu', 'visit'];
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActiveNav(e.target.id);
        }
      },
      { rootMargin: '-35% 0px -45% 0px' }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  // Escape handler & focus management for mobile sheet and room modal
  useEffect(() => {
    if (mobileMenuOpen) {
      mobileCloseBtnRef.current?.focus();
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setModalZone(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen, modalZone]);

  const availableCount = TABLES.filter(
    (t) =>
      !t.reservedSlots.includes(timeSlot) &&
      t.seats >= partySize &&
      (activeZone === 'all' || t.zone === activeZone)
  ).length;

  const focusZoneIn3D = (zoneId: Exclude<CafeZoneId, 'all'>) => {
    setSelectedTable(null);
    setActiveZone(zoneId);
    setModalZone(null);
    document.getElementById('reserve')?.scrollIntoView({ behavior: 'smooth' });
  };

  const headlineWords = ['Reserve', 'Your', 'Exact', 'View', 'Above'];

  return (
    <div className="min-h-screen bg-[#15221B] text-[#F5EFE4] overflow-x-hidden relative">
      {/* Subtle Fixed Architectural Film-Grain Overlay */}
      <div className="fixed inset-0 z-50 pointer-events-none film-grain-overlay" aria-hidden="true" />

      {/* Opening Glockenspiel Clock Preloader */}
      {!preloaderDone && <Preloader onComplete={() => setPreloaderDone(true)} />}

      {/* Floating Pill Header + Scroll Progress Hairline */}
      <header className="fixed top-3 sm:top-4 left-0 right-0 z-40 px-4">
        <div
          className={`max-w-6xl mx-auto px-3 sm:px-5 rounded-full transition-all duration-300 relative overflow-hidden flex items-center justify-between ${
            scrolled
              ? 'h-12 cafe-glass-scrolled shadow-[0_14px_40px_rgba(0,0,0,0.48)]'
              : 'h-14 cafe-glass shadow-[0_12px_36px_rgba(0,0,0,0.35)]'
          }`}
        >
          {/* Scroll Progress Hairline */}
          <motion.div
            style={{ scaleX: scrollYProgress }}
            className="absolute bottom-0 left-6 right-6 h-[2px] origin-left bg-gradient-to-r from-[#C97848] via-[#E6B98A] to-[#9AB29D] pointer-events-none"
          />

          <a href="#top" className="flex items-center gap-2.5 pl-1 shrink-0">
            <span className="w-8 h-8 rounded-full bg-[#8E2934] flex items-center justify-center font-[var(--font-serif)] font-bold text-sm text-[#F5EFE4] shrink-0">
              G
            </span>
            <div className="leading-none">
              <span className="font-[var(--font-serif)] font-bold text-sm sm:text-base text-[#F5EFE4] block whitespace-nowrap">
                Café Glockenspiel
              </span>
              {!scrolled && (
                <span className="font-mono text-[10px] text-[#9AB29D] hidden sm:block whitespace-nowrap">
                  MARIENPLATZ 28 · MÜNCHEN
                </span>
              )}
            </div>
          </a>

          {/* Desktop Nav with Shared layoutId Active Pill */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeNav === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className={`relative px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                    active ? 'text-[#F5EFE4]' : 'text-[#F5EFE4]/75 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-white/10"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:inline-flex">
              <Button href="#reserve" variant="primary" size="sm">
                <span>Pick 3D Table</span>
                <ArrowDownRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
              </Button>
            </div>

            {/* Mobile Hamburger Button (exact 44x44px touch target) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#F5EFE4] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Full-Width Navigation Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="fixed inset-0 z-50 bg-[#0D1611]/95 backdrop-blur-xl flex flex-col justify-between p-6"
          >
            <div className="flex items-center justify-between">
              <span className="font-[var(--font-serif)] text-xl font-bold text-[#F5EFE4]">
                Café Glockenspiel
              </span>
              <button
                ref={mobileCloseBtnRef}
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center text-[#F5EFE4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex flex-col gap-3">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-4 px-5 rounded-2xl bg-white/5 border border-white/10 text-xl font-[var(--font-serif)] font-bold text-[#F5EFE4] flex items-center justify-between"
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="w-5 h-5 text-[#C97848]" />
                </a>
              ))}
            </nav>

            <div className="space-y-2 text-xs font-mono text-[#9AB29D]">
              <div>{CAFE_INFO.address}</div>
              <div>NEXT CHIMES ({chime.label} CET): {chime.hhmmss}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* EDITORIAL HERO SECTION */}
      <section
        id="top"
        ref={heroRef}
        className="pt-24 sm:pt-28 pb-10 px-4 sm:px-8 max-w-7xl mx-auto"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Typography */}
          <div className="lg:col-span-6 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1E3127] border border-[#9AB29D]/30 font-mono text-xs text-[#9AB29D]"
            >
              <MapPin className="w-3.5 h-3.5 text-[#C97848]" />
              5TH FLOOR OVERLOOKING NEUES RATHAUS · MUNICH
            </motion.div>

            {/* Word-by-word masked editorial H1 */}
            <h1 className="text-4xl sm:text-6xl font-bold font-[var(--font-serif)] tracking-[-0.03em] leading-[1.03] text-[#F5EFE4]">
              {headlineWords.map((word, idx) => (
                <span key={word} className="inline-block overflow-hidden mr-[0.26em] align-bottom">
                  <motion.span
                    initial={{ y: '105%' }}
                    animate={{ y: 0 }}
                    transition={{
                      duration: 0.65,
                      delay: 0.08 + idx * 0.06,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="inline-block"
                  >
                    {word}
                  </motion.span>
                </span>
              ))}
              <span className="inline-block overflow-hidden align-bottom">
                <motion.span
                  initial={{ y: '105%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.7, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  className="inline-block italic font-normal text-[#E6B98A]"
                >
                  Marienplatz.
                </motion.span>
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.25 }}
              className="text-base sm:text-lg text-[#F5EFE4]/78 leading-relaxed max-w-xl"
            >
              Step into our sunlit rooftop Wintergarten, velvet Red Salon, or espresso bar in the
              heart of Munich. Explore the live 3D floorplan below, preview the sightline from your
              chair, and book your exact table in seconds.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.32 }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <Button href="#reserve" variant="light" size="lg" magnetic>
                <Compass className="w-4 h-4" />
                <span>Open 3D Table Selector</span>
              </Button>
              <Button href="#menu" variant="outline" size="lg">
                <span>Explore Munich Menu</span>
              </Button>
            </motion.div>

            {/* Live Glockenspiel Chimes Countdown & Real Hours */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs font-mono text-[#F5EFE4]/75">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1E3127] border border-[#E6B98A]/25 text-[#E6B98A] tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#C97848]" />
                NEXT GLOCKENSPIEL ({chime.label} MUC) IN {chime.hhmmss}
              </span>
              <span>MON–SAT 09:00–23:00</span>
            </div>
          </div>

          {/* Right Sunlit Hero Photo Card with Scroll Parallax & Slow Scale-In */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <div className="relative rounded-[36px] overflow-hidden border border-[#F5EFE4]/15 shadow-[0_28px_70px_rgba(0,0,0,0.48)] aspect-[16/11]">
              <motion.img
                src="./images/wintergarten.webp"
                alt="Café Glockenspiel Munich sunlit Wintergarten overlooking Marienplatz"
                style={{ y: heroParallaxY, scale: heroParallaxScale }}
                className="w-full h-full object-cover will-change-transform"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#15221B]/85 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#E6B98A]">
                    WINTERGARTEN · TABLES W1–W3
                  </span>
                  <div className="text-lg sm:text-xl font-bold font-[var(--font-serif)] text-white">
                    Front-Row Panorama of the Glockenspiel Tower
                  </div>
                </div>
                <Button
                  variant="light"
                  size="sm"
                  onClick={() => focusZoneIn3D('wintergarten')}
                >
                  Inspect Window Seats
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Architectural Tagline Marquee */}
      <div className="border-y border-[#F5EFE4]/10 bg-[#111C16] py-3.5 overflow-hidden">
        <div className="flex whitespace-nowrap animate-marquee-cafe gap-12">
          {[...MARQUEE_TAGLINES, ...MARQUEE_TAGLINES].map((line, i) => (
            <span
              key={i}
              className="font-mono text-[11px] sm:text-xs tracking-[0.18em] text-[#9AB29D] inline-flex items-center gap-4"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#C97848]" />
              {line}
            </span>
          ))}
        </div>
      </div>

      {/* === CENTERPIECE: INTERACTIVE 3D TABLE RESERVATION STUDIO === */}
      <section id="reserve" className="py-16 sm:py-24 px-4 sm:px-8 max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-7"
        >
          <div>
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#8E2934]/25 border border-[#8E2934]/50 text-[#F5EFE4] font-mono text-xs font-semibold tracking-wider mb-3">
              <Sparkles className="w-3.5 h-3.5 text-[#E6B98A]" />
              INTERACTIVE 3D FLOORPLAN · LIVE AVAILABILITY
            </span>
            <h2 className="text-3xl sm:text-5xl font-bold font-[var(--font-serif)] text-[#F5EFE4]">
              Choose Your Table in 3D
            </h2>
          </div>

          {/* Party Size Pills & Live Ready Count */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#1E3127] border border-[#F5EFE4]/12">
              <span className="pl-2.5 pr-1 text-[11px] font-mono text-[#9AB29D] inline-flex items-center gap-1">
                <Users className="w-3 h-3" /> GUESTS
              </span>
              {[2, 4, 6].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setPartySize(cnt)}
                  className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-mono font-bold transition-all cursor-pointer ${
                    partySize === cnt
                      ? 'bg-[#F5EFE4] text-[#15221B]'
                      : 'text-[#F5EFE4]/75 hover:text-white'
                  }`}
                >
                  {cnt}+
                </button>
              ))}
            </div>

            <span className="px-3.5 py-2 rounded-full bg-[#1E3127] font-mono text-xs text-[#4ADE80] tabular-nums">
              {availableCount} Tables Ready
            </span>
          </div>
        </motion.div>

        {/* Zone Filter Pills with layoutId */}
        <div className="flex flex-wrap gap-2 mb-6">
          {(
            [
              { id: 'all', label: 'All 4 Zones' },
              { id: 'wintergarten', label: 'Wintergarten (Window)' },
              { id: 'hauptraum', label: 'Hauptraum (Dining)' },
              { id: 'salon', label: 'Roter Salon (Velvet)' },
              { id: 'bar', label: 'Die Bar (Counter)' },
            ] as { id: CafeZoneId; label: string }[]
          ).map((z) => {
            const active = activeZone === z.id;
            return (
              <button
                key={z.id}
                type="button"
                onClick={() => {
                  setActiveZone(z.id);
                  if (z.id !== 'all') setSelectedTable(null);
                }}
                className={`relative min-h-[42px] px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer border ${
                  active
                    ? 'border-[#C97848] text-white shadow-md'
                    : 'bg-[#1E3127] border-[#F5EFE4]/12 text-[#F5EFE4]/80 hover:border-[#F5EFE4]/35'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="zone-filter-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-[#C97848]"
                  />
                )}
                <span className="relative z-10">{z.label}</span>
              </button>
            );
          })}
        </div>

        {/* 3D Floorplan Canvas (8 cols) + Multi-Step Booking Panel (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8">
            <CafeFloorplan3D
              selectedTable={selectedTable}
              onSelectTable={setSelectedTable}
              activeZone={activeZone}
              timeSlot={timeSlot}
              onChangeTimeSlot={setTimeSlot}
              partySize={partySize}
            />
          </div>
          <div className="lg:col-span-4">
            <BookingPanel
              selectedTable={selectedTable}
              timeSlot={timeSlot}
              onChangeTimeSlot={setTimeSlot}
              partySize={partySize}
              onChangePartySize={setPartySize}
              onClearTable={() => setSelectedTable(null)}
            />
          </div>
        </div>
      </section>

      {/* === FOUR DISTINCT ATMOSPHERES GALLERY (Shared layoutId Expanding Detail Modal!) === */}
      <section id="spaces" className="py-16 sm:py-24 px-4 sm:px-8 max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10"
        >
          <div>
            <span className="font-mono text-xs text-[#9AB29D] tracking-widest uppercase">
              ARCHITECTURAL SPACES · 5. OG
            </span>
            <h2 className="text-3xl sm:text-5xl font-bold font-[var(--font-serif)] text-[#F5EFE4] mt-2">
              Four Distinct Munich Rooms
            </h2>
          </div>
          <p className="max-w-md text-sm text-[#F5EFE4]/70">
            Open any room dossier to view its atmospheric details, seating inventory, and fly the
            3D camera straight inside.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {CAFE_ZONES.map((zone) => (
            <motion.div
              key={zone.id}
              layoutId={`room-card-${zone.id}`}
              onClick={() => setModalZone(zone)}
              className="rounded-[28px] bg-[#1C2D24] border border-[#F5EFE4]/12 overflow-hidden flex flex-col justify-between group hover:border-[#C97848]/65 hover:-translate-y-1 transition-all duration-200 shadow-lg cursor-pointer"
            >
              <div>
                <div className="h-44 overflow-hidden relative">
                  <img
                    src={zone.image}
                    alt={zone.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1C2D24] via-transparent to-transparent" />
                  <span
                    className="absolute top-3 left-3 px-3 py-1 rounded-full text-[10px] font-mono font-bold text-[#15221B]"
                    style={{ backgroundColor: zone.accentColor }}
                  >
                    {zone.tagline}
                  </span>
                </div>

                <div className="p-5">
                  <div className="font-mono text-[11px] text-[#9AB29D]">{zone.germanName}</div>
                  <h3 className="text-xl font-bold font-[var(--font-serif)] text-white mt-0.5 mb-2">
                    {zone.name}
                  </h3>
                  <p className="text-xs text-[#F5EFE4]/70 leading-relaxed">{zone.description}</p>
                </div>
              </div>

              <div className="px-5 pb-5">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={(e) => {
                    e.stopPropagation();
                    setModalZone(zone);
                  }}
                >
                  <span>Inspect Room Details</span>
                  <ArrowUpRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                </Button>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Shared layoutId Room Dossier Modal */}
      <AnimatePresence>
        {modalZone && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalZone(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`${modalZone.name} dossier`}
            className="fixed inset-0 z-50 bg-[#0A110D]/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              layoutId={`room-card-${modalZone.id}`}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl rounded-[32px] bg-[#1C2D24] border border-[#F5EFE4]/18 overflow-hidden shadow-2xl"
            >
              <div className="relative h-56 sm:h-64">
                <img
                  src={modalZone.image}
                  alt={modalZone.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1C2D24] via-[#1C2D24]/25 to-transparent" />
                <button
                  type="button"
                  onClick={() => setModalZone(null)}
                  aria-label="Close room dialog"
                  className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#15221B]/85 text-[#F5EFE4] hover:bg-[#C97848] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <span
                  className="absolute bottom-4 left-6 px-3 py-1 rounded-full text-[11px] font-mono font-bold text-[#15221B]"
                  style={{ backgroundColor: modalZone.accentColor }}
                >
                  {modalZone.tagline}
                </span>
              </div>

              <div className="p-6 sm:p-7 space-y-5">
                <div>
                  <div className="font-mono text-xs text-[#9AB29D]">{modalZone.germanName}</div>
                  <h3 className="text-2xl sm:text-3xl font-bold font-[var(--font-serif)] text-white mt-0.5">
                    {modalZone.name}
                  </h3>
                  <p className="text-sm text-[#F5EFE4]/80 leading-relaxed mt-2">
                    {modalZone.description}
                  </p>
                  <p className="text-xs text-[#9AB29D] leading-relaxed mt-2">
                    {modalZone.atmosphericDetail}
                  </p>
                </div>

                {/* Tables inside this room */}
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#F5EFE4]/55 mb-2">
                    TABLES IN THIS ROOM ({slotInfoLabel(timeSlot)})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {TABLES.filter((t) => t.zone === modalZone.id).map((tbl) => {
                      const booked = tbl.reservedSlots.includes(timeSlot);
                      return (
                        <button
                          key={tbl.id}
                          type="button"
                          onClick={() => {
                            setSelectedTable(tbl);
                            setActiveZone(modalZone.id);
                            setModalZone(null);
                            document.getElementById('reserve')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="p-3 rounded-2xl bg-[#142019] border border-[#F5EFE4]/12 hover:border-[#C97848] text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between font-mono text-xs font-bold">
                            <span className="text-white">{tbl.code}</span>
                            <span className={booked ? 'text-[#F87171]' : 'text-[#4ADE80]'}>
                              {booked ? 'Booked' : 'Open'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#F5EFE4]/70 truncate mt-0.5">
                            {tbl.seats} seats · {tbl.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  onClick={() => focusZoneIn3D(modalZone.id)}
                >
                  <Compass className="w-4 h-4" />
                  <span>Explore {modalZone.name} in 3D</span>
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === INTERACTIVE MUNICH MENU === */}
      <MenuShowcase />

      {/* === VISIT & LOCATION FOOTER (Honest Hours & Reserve CTA) === */}
      <footer id="visit" className="border-t border-[#F5EFE4]/12 py-14 px-4 sm:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-10 border-b border-[#F5EFE4]/10">
          <div>
            <div className="font-[var(--font-serif)] text-2xl font-bold text-[#F5EFE4] mb-2">
              Café Glockenspiel
            </div>
            <p className="text-sm text-[#F5EFE4]/68 leading-relaxed">
              {CAFE_INFO.address}
              <br />
              {CAFE_INFO.entranceHint}
            </p>
          </div>

          <div className="space-y-2 text-sm">
            <div className="font-mono text-xs text-[#C97848] tracking-widest">OPENING HOURS</div>
            {CAFE_INFO.hours.map((h) => (
              <div key={h.days} className="flex justify-between max-w-xs text-[#F5EFE4]/80">
                <span>{h.days}</span>
                <span className="font-mono">{h.time}</span>
              </div>
            ))}
          </div>

          <div className="space-y-3 text-sm">
            <div className="font-mono text-xs text-[#9AB29D] tracking-widest">TABLE RESERVATIONS</div>
            <p className="text-xs text-[#F5EFE4]/65 leading-relaxed">
              Select your window or Roter Salon table directly on our 5th-floor interactive map.
            </p>
            <Button href="#reserve" variant="light" size="sm">
              <Compass className="w-3.5 h-3.5" />
              <span>Reserve via the 3D map</span>
            </Button>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono text-[#F5EFE4]/50 text-center sm:text-left">
          <span>{CAFE_INFO.disclaimer}</span>
          <span>MARIENPLATZ 28 · 5. OG</span>
        </div>
      </footer>
    </div>
  );
}

function slotInfoLabel(slot: TimeSlotId): string {
  if (slot === 'morning') return '09:30 BRUNCH';
  if (slot === 'noon') return '12:00 CHIMES';
  return '20:30 EVENING';
}
