import React, { useState } from 'react';
import { motion } from 'motion/react';
import { MENU_ITEMS, MenuItem } from '../data/cafeData';
import { Coffee, UtensilsCrossed } from 'lucide-react';

const CATEGORIES: { id: MenuItem['category']; label: string }[] = [
  { id: 'brunch', label: 'Brunch & Breakfast' },
  { id: 'bistro', label: 'Bistro & Mains' },
  { id: 'patisserie', label: 'In-House Patisserie' },
  { id: 'drinks', label: 'Coffee & Aperitivo' },
];

export const MenuShowcase: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<MenuItem['category']>('brunch');
  const items = MENU_ITEMS.filter((m) => m.category === activeCategory);

  return (
    <section id="menu" className="py-20 sm:py-28 px-4 sm:px-8 max-w-7xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-[40px] bg-[#F5EFE4] text-[#15221B] p-6 sm:p-10 lg:p-14 shadow-2xl"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#15221B]/8 text-[#8E2934] font-mono text-xs font-semibold tracking-wider mb-4">
              <UtensilsCrossed className="w-3.5 h-3.5" />
              MARIENPLATZ KITCHEN & CONFISERIE
            </span>
            <h2 className="text-3xl sm:text-5xl font-bold font-[var(--font-serif)] tracking-tight text-[#15221B]">
              From Morning Espresso to Midnight Spritz
            </h2>
          </div>

          <div className="inline-flex items-center gap-2.5 text-xs font-mono text-[#15221B]/65">
            <Coffee className="w-4 h-4 text-[#C97848]" />
            ALL PRICES IN EUR · IN-HOUSE PASTRY KITCHEN
          </div>
        </div>

        {/* Category Pill Switcher with Shared layoutId Animation */}
        <div className="flex flex-wrap gap-2 mb-10">
          {CATEGORIES.map((cat) => {
            const active = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`relative min-h-[44px] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C97848] ${
                  active ? 'text-[#F5EFE4]' : 'text-[#15221B]/75 bg-[#EAE2D3] hover:bg-[#DFD5C3]'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="menu-cat-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-[#15221B]"
                  />
                )}
                <span className="relative z-10">{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Menu Grid + Editorial Food Photo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <motion.div
            key={activeCategory}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-7 space-y-4"
          >
            {items.map((item) => (
              <div
                key={item.id}
                className="p-5 sm:p-6 rounded-3xl bg-white/85 border border-[#15221B]/10 hover:border-[#C97848]/65 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 shadow-sm"
              >
                <div className="flex items-start justify-between gap-4 mb-1.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold font-[var(--font-serif)] text-[#15221B]">
                        {item.name}
                      </h3>
                      {item.tag && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#8E2934]/12 text-[#8E2934] font-mono text-[10px] font-bold">
                          {item.tag}
                        </span>
                      )}
                    </div>
                    {item.germanNote && (
                      <div className="font-mono text-[11px] text-[#C97848] mt-0.5">
                        {item.germanNote}
                      </div>
                    )}
                  </div>
                  <span className="font-mono tabular-nums text-lg font-bold text-[#15221B] shrink-0">
                    €{item.priceEur.toFixed(2)}
                  </span>
                </div>
                <p className="text-sm text-[#15221B]/70 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </motion.div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-5">
            <div className="rounded-[28px] overflow-hidden border border-[#15221B]/10 shadow-md h-64 sm:h-72 lg:h-full min-h-[260px] relative group">
              <img
                src="./images/patisserie-brunch.webp"
                alt="Café Glockenspiel Bavarian Apple Strudel, Espresso and Prosecco"
                className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#15221B]/78 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-[#F5EFE4]">
                <div className="font-mono text-[11px] text-[#E6B98A] uppercase tracking-wider">
                  5TH FLOOR BACKSTUBE
                </div>
                <div className="text-xl font-bold font-[var(--font-serif)] mt-0.5">
                  Hand-Pulled Apple Strudel & Specialty Roasts
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};
