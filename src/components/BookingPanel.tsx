import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  Check,
  Minus,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  CAFE_INFO,
  CAFE_ZONES,
  TIME_SLOTS,
  TableItem,
  TimeSlotId,
  WELCOME_ADDONS,
} from '../data/cafeData';
import { Button } from './ui/Button';

interface BookingPanelProps {
  selectedTable: TableItem | null;
  timeSlot: TimeSlotId;
  onChangeTimeSlot: (slot: TimeSlotId) => void;
  partySize: number;
  onChangePartySize: (size: number) => void;
  onClearTable: () => void;
}

type BookingStep = 1 | 2 | 3;

interface DateOption {
  iso: string;
  weekday: string;
  dayNum: string;
  month: string;
}

function getNext7Days(): DateOption[] {
  const out: DateOption[] = [];
  const fmtWeek = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Europe/Berlin' });
  const fmtDay = new Intl.DateTimeFormat('en-US', { day: '2-digit', timeZone: 'Europe/Berlin' });
  const fmtMonth = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'Europe/Berlin' });
  const base = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(base.getTime() + i * 86400_000);
    const iso = d.toISOString().slice(0, 10);
    out.push({
      iso,
      weekday: i === 0 ? 'Today' : fmtWeek.format(d),
      dayNum: fmtDay.format(d),
      month: fmtMonth.format(d),
    });
  }
  return out;
}

function downloadIcsFile(opts: {
  code: string;
  table: TableItem;
  dateIso: string;
  timeStr: string;
  guestCount: number;
  addonName: string;
}) {
  const [hh, mm] = opts.timeStr.split(':');
  const cleanDate = opts.dateIso.replace(/-/g, '');
  const endHour = String(Math.min(23, parseInt(hh, 10) + 2)).padStart(2, '0');
  const dtStart = `${cleanDate}T${hh}${mm}00`;
  const dtEnd = `${cleanDate}T${endHour}${mm}00`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kelzuro Studio//Cafe Glockenspiel 3D//EN',
    'BEGIN:VEVENT',
    `UID:${opts.code}@cafe-glockenspiel-concept`,
    `DTSTART;TZID=Europe/Berlin:${dtStart}`,
    `DTEND;TZID=Europe/Berlin:${dtEnd}`,
    `SUMMARY:Café Glockenspiel — Table ${opts.table.code} (${opts.table.name})`,
    `LOCATION:${CAFE_INFO.address}`,
    `DESCRIPTION:Reservation Pass: ${opts.code}\\nParty: ${opts.guestCount} guests\\n${opts.addonName}\\n${CAFE_INFO.disclaimer}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `glockenspiel-${opts.code}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const BookingPanel: React.FC<BookingPanelProps> = ({
  selectedTable,
  timeSlot,
  onChangeTimeSlot,
  partySize,
  onChangePartySize,
  onClearTable,
}) => {
  const dateOptions = useMemo(() => getNext7Days(), []);
  const [step, setStep] = useState<BookingStep>(1);
  const [dateIso, setDateIso] = useState(dateOptions[1]?.iso ?? dateOptions[0].iso);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [addonId, setAddonId] = useState(WELCOME_ADDONS[0].id);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);

  const slotInfo = TIME_SLOTS.find((s) => s.id === timeSlot) ?? TIME_SLOTS[0];
  const zoneInfo = selectedTable ? CAFE_ZONES.find((z) => z.id === selectedTable.zone) : null;
  const isReserved = selectedTable ? selectedTable.reservedSlots.includes(timeSlot) : false;
  const tooSmall = selectedTable ? selectedTable.seats < partySize : false;
  const addon = WELCOME_ADDONS.find((a) => a.id === addonId) ?? WELCOME_ADDONS[0];
  const pickedDate = dateOptions.find((d) => d.iso === dateIso) ?? dateOptions[0];

  const handleNextToDetails = () => {
    if (!selectedTable || isReserved) return;
    setStep(2);
  };

  const handleNextToConfirm = () => {
    const nextErrs: { name?: string; email?: string } = {};
    if (guestName.trim().length < 2) {
      nextErrs.name = 'Please enter at least 2 characters for the guest name.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())) {
      nextErrs.email = 'Please enter a valid email address for your pass.';
    }
    setErrors(nextErrs);
    if (Object.keys(nextErrs).length > 0) return;
    setStep(3);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTable || isReserved || submitting) return;
    setSubmitting(true);
    window.setTimeout(() => {
      const rand = Math.floor(100 + Math.random() * 900);
      setConfirmedCode(`MUC-${selectedTable.code}-${rand}`);
      setSubmitting(false);
    }, 900);
  };

  const resetAll = () => {
    setConfirmedCode(null);
    setStep(1);
    setErrors({});
    onClearTable();
  };

  // === CONFIRMED BOARDING-PASS TICKET STATE ===
  if (confirmedCode && selectedTable) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="h-full rounded-[32px] linen-card p-6 sm:p-7 flex flex-col justify-between shadow-2xl relative overflow-hidden"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#15221B] text-[#4ADE80] font-mono text-[10px] font-bold tracking-wider">
              <Check className="w-3.5 h-3.5" /> CONFIRMED PASS
            </span>
            <span className="font-mono text-xs font-bold text-[#8E2934]">{confirmedCode}</span>
          </div>

          <div>
            <h3 className="text-2xl font-bold font-[var(--font-serif)] text-[#15221B] leading-tight">
              Wir freuen uns auf Sie, {guestName.trim()}!
            </h3>
            <p className="text-xs text-[#15221B]/65 mt-1">
              Pass queued for {guestEmail.trim()}. Rosenstraße passage elevator → 5. OG.
            </p>
          </div>

          {/* Ticket Body with Side Perforation Notches */}
          <div className="relative rounded-2xl bg-[#15221B] text-[#F5EFE4] p-5 space-y-3 shadow-inner">
            {/* Left & Right semicircular ticket punch cutouts */}
            <span
              aria-hidden="true"
              className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F5EFE4]"
            />
            <span
              aria-hidden="true"
              className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F5EFE4]"
            />

            <div className="flex items-center justify-between pb-3 border-b border-dashed border-white/20">
              <div>
                <div className="font-mono text-[10px] text-[#9AB29D]">TABLE</div>
                <div className="text-lg font-bold font-[var(--font-serif)] text-white">
                  {selectedTable.code} · {selectedTable.name}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-[10px] text-[#9AB29D]">SEATING</div>
                <div className="font-mono text-sm font-bold text-[#E6B98A]">{slotInfo.time}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="font-mono text-[10px] text-white/50">DATE</div>
                <div className="font-semibold">
                  {pickedDate.weekday}, {pickedDate.dayNum} {pickedDate.month}
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] text-white/50">PARTY SIZE</div>
                <div className="font-semibold">{partySize} Guests</div>
              </div>
            </div>

            {addon.priceEur > 0 && (
              <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                <span className="text-white/70">{addon.name}</span>
                <span className="font-mono font-bold text-[#9AB29D]">€{addon.priceEur}</span>
              </div>
            )}

            {/* Decorative geometric barcode strip */}
            <div className="pt-2 flex items-center justify-between gap-3">
              <div className="flex items-end gap-[3px] h-6 opacity-75" aria-hidden="true">
                {[18, 12, 22, 10, 24, 15, 20, 11, 24, 14, 18, 10, 22, 16, 20, 12, 24].map((h, i) => (
                  <span
                    key={i}
                    className="w-[2.5px] rounded-full bg-[#E6B98A]"
                    style={{ height: `${h}px` }}
                  />
                ))}
              </div>
              <span className="font-mono text-[10px] tracking-widest text-white/55">
                MUC · 5. OG
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          <Button
            variant="primary"
            size="md"
            className="w-full"
            onClick={() =>
              downloadIcsFile({
                code: confirmedCode,
                table: selectedTable,
                dateIso,
                timeStr: slotInfo.time,
                guestCount: partySize,
                addonName: addon.name,
              })
            }
          >
            <CalendarPlus className="w-4 h-4" />
            Add to Calendar (.ics)
          </Button>
          <button
            type="button"
            onClick={resetAll}
            className="w-full min-h-[42px] rounded-full border border-[#15221B]/20 text-xs font-semibold text-[#15221B] hover:bg-[#15221B] hover:text-[#F5EFE4] transition-colors cursor-pointer"
          >
            Book Another Table
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="h-full rounded-[32px] linen-card p-6 sm:p-7 flex flex-col justify-between shadow-xl">
      {!selectedTable ? (
        <div className="h-full flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#15221B]/8 text-[#15221B] font-mono text-[11px] font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#C97848]" />
              INTERACTIVE 3D FLOORPLAN
            </span>
            <h3 className="text-2xl sm:text-3xl font-bold font-[var(--font-serif)] text-[#15221B] leading-tight">
              Tap a Green Table in 3D to Inspect & Reserve
            </h3>
            <p className="text-sm text-[#15221B]/72 leading-relaxed">
              Orbit around our 5th-floor Marienplatz dining hall, switch between morning brunch
              sunlight and candlelit evening bar, and preview the exact view from your chair before
              you book.
            </p>
          </div>

          <div className="space-y-3 p-4 rounded-2xl bg-[#EAE2D3] text-xs">
            <div className="font-mono font-semibold text-[#8E2934] uppercase tracking-wider">
              SELECTED TIME SLOT
            </div>
            <div className="flex items-center justify-between text-sm font-bold text-[#15221B]">
              <span>
                {slotInfo.time} · {slotInfo.label}
              </span>
              <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-[#15221B] text-[#F5EFE4]">
                {partySize} Guests
              </span>
            </div>
            <p className="text-[#15221B]/70">{slotInfo.subtitle}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono text-[#15221B]/70">
            <div className="p-3 rounded-2xl bg-white/75 border border-[#15221B]/8">
              <div className="text-[#8E2934] font-bold">W1 – W3</div>
              <div>Wintergarten View</div>
            </div>
            <div className="p-3 rounded-2xl bg-white/75 border border-[#15221B]/8">
              <div className="text-[#C97848] font-bold">M1 – M3</div>
              <div>Main Dining Hall</div>
            </div>
            <div className="p-3 rounded-2xl bg-white/75 border border-[#15221B]/8">
              <div className="text-[#8E2934] font-bold">R1 – R3</div>
              <div>Red Velvet Salon</div>
            </div>
            <div className="p-3 rounded-2xl bg-white/75 border border-[#15221B]/8">
              <div className="text-[#15221B] font-bold">B1 – B3</div>
              <div>Espresso & Bar</div>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col h-full justify-between space-y-4">
          <div className="space-y-4">
            {/* Stepper Header: Table -> Details -> Confirm */}
            <div className="flex items-center justify-between gap-1 pb-3 border-b border-[#15221B]/12">
              {(
                [
                  { id: 1, label: 'Table' },
                  { id: 2, label: 'Details' },
                  { id: 3, label: 'Confirm' },
                ] as { id: BookingStep; label: string }[]
              ).map((st, idx) => {
                const active = step === st.id;
                const done = step > st.id;
                return (
                  <React.Fragment key={st.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (st.id < step) setStep(st.id);
                      }}
                      disabled={st.id > step}
                      className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold transition-colors ${
                        active
                          ? 'text-[#8E2934]'
                          : done
                          ? 'text-[#15221B] cursor-pointer hover:text-[#C97848]'
                          : 'text-[#15221B]/35 cursor-default'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                          active
                            ? 'bg-[#8E2934] text-white'
                            : done
                            ? 'bg-[#15221B] text-[#F5EFE4]'
                            : 'bg-[#15221B]/10 text-[#15221B]/45'
                        }`}
                      >
                        {done ? <Check className="w-3 h-3" /> : st.id}
                      </span>
                      {st.label}
                    </button>
                    {idx < 2 && <span className="h-px flex-1 bg-[#15221B]/12 mx-1" />}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Selected Table Compact Banner */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8E2934]">
                  {zoneInfo?.germanName} · TABLE {selectedTable.code}
                </div>
                <h3 className="text-xl font-bold font-[var(--font-serif)] text-[#15221B] mt-0.5">
                  {selectedTable.name}
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#15221B] text-[#F5EFE4] font-mono text-xs font-semibold shrink-0">
                <Users className="w-3 h-3" /> {selectedTable.seats}
              </span>
            </div>

            {isReserved && (
              <div className="p-3 rounded-2xl bg-[#8E2934]/12 border border-[#8E2934]/30 text-[#8E2934] text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Table <strong>{selectedTable.code}</strong> is booked at{' '}
                  <strong>{slotInfo.time}</strong>. Switch seating slot below or tap another green
                  table in 3D.
                </span>
              </div>
            )}

            {!isReserved && tooSmall && (
              <div className="p-2.5 rounded-2xl bg-[#C97848]/15 text-[#7C3F1C] text-xs">
                Seats up to <strong>{selectedTable.seats}</strong> guests (filter is {partySize}).
              </div>
            )}

            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3.5"
                >
                  <p className="text-xs text-[#15221B]/72 leading-relaxed">
                    {selectedTable.highlight}
                  </p>

                  {/* Next-7-Days Date Pills */}
                  <div>
                    <div className="font-mono text-[10px] text-[#15221B]/60 mb-1.5">
                      01 / CHOOSE DATE (NEXT 7 DAYS)
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {dateOptions.map((d) => {
                        const active = d.iso === dateIso;
                        return (
                          <button
                            key={d.iso}
                            type="button"
                            onClick={() => setDateIso(d.iso)}
                            className={`py-2 px-1 rounded-xl text-center transition-all cursor-pointer border min-h-[48px] flex flex-col items-center justify-center ${
                              active
                                ? 'bg-[#15221B] text-[#F5EFE4] border-[#15221B] shadow-sm'
                                : 'bg-white/80 text-[#15221B] border-[#15221B]/10 hover:border-[#C97848]'
                            }`}
                          >
                            <span className="font-mono text-[9px] opacity-70">{d.weekday}</span>
                            <span className="font-mono text-xs font-bold">{d.dayNum}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Time Chips Synced to 3D Scene */}
                  <div>
                    <div className="font-mono text-[10px] text-[#15221B]/60 mb-1.5">
                      02 / SEATING WINDOW (SYNCS 3D LIGHTING)
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {TIME_SLOTS.map((ts) => {
                        const active = ts.id === timeSlot;
                        const booked = selectedTable.reservedSlots.includes(ts.id);
                        return (
                          <button
                            key={ts.id}
                            type="button"
                            onClick={() => onChangeTimeSlot(ts.id)}
                            className={`py-2 px-2 rounded-xl text-center font-mono text-xs transition-all cursor-pointer border min-h-[42px] ${
                              active
                                ? 'bg-[#C97848] text-white border-[#C97848] font-bold'
                                : booked
                                ? 'bg-[#8E2934]/10 text-[#8E2934] border-[#8E2934]/20 line-through'
                                : 'bg-white/80 text-[#15221B] border-[#15221B]/10 hover:border-[#15221B]/35'
                            }`}
                          >
                            {ts.time}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Party Size Stepper */}
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-[#EAE2D3]">
                    <div>
                      <div className="font-mono text-[10px] text-[#15221B]/60">GUESTS</div>
                      <div className="text-xs font-semibold text-[#15221B]">
                        Party of {partySize}
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onChangePartySize(Math.max(1, partySize - 1))}
                        className="w-9 h-9 rounded-full bg-white border border-[#15221B]/12 flex items-center justify-center text-[#15221B] hover:bg-[#15221B] hover:text-white transition-colors cursor-pointer"
                        aria-label="Decrease guests"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono text-sm font-bold w-5 text-center text-[#15221B]">
                        {partySize}
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangePartySize(Math.min(6, partySize + 1))}
                        className="w-9 h-9 rounded-full bg-white border border-[#15221B]/12 flex items-center justify-center text-[#15221B] hover:bg-[#15221B] hover:text-white transition-colors cursor-pointer"
                        aria-label="Increase guests"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3.5"
                >
                  <div>
                    <div className="font-mono text-[10px] text-[#15221B]/60 mb-1.5">
                      WELCOME TREAT ON ARRIVAL
                    </div>
                    <div className="space-y-1.5">
                      {WELCOME_ADDONS.map((item) => {
                        const active = item.id === addonId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setAddonId(item.id)}
                            className={`w-full px-3.5 py-2.5 rounded-xl text-left text-xs flex items-center justify-between transition-all cursor-pointer border min-h-[44px] ${
                              active
                                ? 'bg-[#15221B] text-[#F5EFE4] border-[#15221B]'
                                : 'bg-white/85 text-[#15221B] border-[#15221B]/12 hover:border-[#15221B]/35'
                            }`}
                          >
                            <span className="font-medium truncate pr-2">{item.name}</span>
                            <span className="font-mono font-semibold shrink-0">
                              {item.priceEur === 0 ? 'Free' : `+€${item.priceEur}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block font-mono text-[10px] text-[#15221B]/60 mb-1">
                        GUEST NAME
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Lukas Weber"
                        value={guestName}
                        onChange={(e) => {
                          setGuestName(e.target.value);
                          if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border text-xs text-[#15221B] focus:outline-none ${
                          errors.name
                            ? 'border-[#8E2934] ring-1 ring-[#8E2934]'
                            : 'border-[#15221B]/15 focus:border-[#8E2934]'
                        }`}
                      />
                      {errors.name && (
                        <p className="text-[11px] text-[#8E2934] mt-1">{errors.name}</p>
                      )}
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] text-[#15221B]/60 mb-1">
                        EMAIL FOR TABLE PASS
                      </label>
                      <input
                        type="email"
                        placeholder="lukas@munich.de"
                        value={guestEmail}
                        onChange={(e) => {
                          setGuestEmail(e.target.value);
                          if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border text-xs text-[#15221B] focus:outline-none ${
                          errors.email
                            ? 'border-[#8E2934] ring-1 ring-[#8E2934]'
                            : 'border-[#15221B]/15 focus:border-[#8E2934]'
                        }`}
                      />
                      {errors.email && (
                        <p className="text-[11px] text-[#8E2934] mt-1">{errors.email}</p>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-3"
                >
                  <div className="p-4 rounded-2xl bg-[#EAE2D3] space-y-2.5 text-xs">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#8E2934] font-semibold">
                      RESERVATION SUMMARY
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#15221B]/65">Guest</span>
                      <span className="font-bold text-[#15221B]">{guestName.trim()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#15221B]/65">Email</span>
                      <span className="font-mono text-[11px] text-[#15221B]">
                        {guestEmail.trim()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#15221B]/65">When</span>
                      <span className="font-mono font-semibold text-[#15221B]">
                        {pickedDate.weekday} {pickedDate.dayNum} {pickedDate.month} · {slotInfo.time}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#15221B]/65">Party & Table</span>
                      <span className="font-semibold text-[#15221B]">
                        {partySize} Guests · Table {selectedTable.code}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#15221B]/10">
                      <span className="text-[#15221B]/65">Arrival Add-On</span>
                      <span className="font-mono font-bold text-[#8E2934]">
                        {addon.priceEur === 0 ? '€0' : `€${addon.priceEur}`}
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Footer Stepper Actions */}
          <div className="pt-2 flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="min-h-[46px] px-4 rounded-full border border-[#15221B]/20 text-xs font-semibold text-[#15221B] hover:bg-[#15221B]/8 transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            {step === 1 && (
              <Button
                variant="burgundy"
                size="lg"
                disabled={isReserved}
                onClick={handleNextToDetails}
                className="flex-1"
              >
                <span>{isReserved ? `Booked at ${slotInfo.time}` : `Continue (${selectedTable.code})`}</span>
                {!isReserved && <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-0.5 transition-transform" />}
              </Button>
            )}

            {step === 2 && (
              <Button
                variant="burgundy"
                size="lg"
                onClick={handleNextToConfirm}
                className="flex-1"
              >
                <span>Review Booking</span>
                <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-0.5 transition-transform" />
              </Button>
            )}

            {step === 3 && (
              <Button
                type="submit"
                variant="burgundy"
                size="lg"
                loading={submitting}
                disabled={isReserved}
                className="flex-1"
              >
                <span>
                  Confirm Table {selectedTable.code}
                  {addon.priceEur > 0 ? ` (+€${addon.priceEur})` : ''}
                </span>
              </Button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
