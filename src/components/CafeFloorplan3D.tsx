import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  List,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Sunset,
  Users,
} from 'lucide-react';
import {
  CAFE_ZONES,
  CafeZoneId,
  TABLES,
  TIME_SLOTS,
  TableItem,
  TimeSlotId,
} from '../data/cafeData';
import { CafeScene, DebugStats } from '../three/CafeScene';

interface CafeFloorplan3DProps {
  selectedTable: TableItem | null;
  onSelectTable: (table: TableItem | null) => void;
  activeZone: CafeZoneId;
  timeSlot: TimeSlotId;
  onChangeTimeSlot: (slot: TimeSlotId) => void;
  partySize: number;
}

const SLOT_ICONS: Record<TimeSlotId, React.ComponentType<{ className?: string }>> = {
  morning: Sun,
  noon: Sunset,
  evening: Moon,
};

export const CafeFloorplan3D: React.FC<CafeFloorplan3DProps> = ({
  selectedTable,
  onSelectTable,
  activeZone,
  timeSlot,
  onChangeTimeSlot,
  partySize,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CafeScene | null>(null);
  const onSelectRef = useRef(onSelectTable);
  onSelectRef.current = onSelectTable;

  const [ready, setReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [seatPov, setSeatPov] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [debugStats, setDebugStats] = useState<DebugStats | null>(null);

  const prevZoneRef = useRef<CafeZoneId>(activeZone);
  const prevTableIdRef = useRef<string | null>(selectedTable?.id ?? null);

  // Mount imperative Three.js CafeScene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new CafeScene(container, {
      onSelectTable: (table) => {
        onSelectRef.current(table);
      },
      onHoverChange: (id) => setHoveredId(id),
      onReady: () => setReady(true),
      onError: () => {
        setWebglError(true);
        setReady(true);
      },
      onDebugStats: (stats) => setDebugStats(stats),
    });
    sceneRef.current = engine;

    // Timeout safety in case WebGL hangs silently
    const fallbackTimer = window.setTimeout(() => setReady(true), 2500);

    return () => {
      window.clearTimeout(fallbackTimer);
      engine.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Sync timeSlot, filters, and selection without remounting
  useEffect(() => {
    sceneRef.current?.setTimeSlot(timeSlot);
  }, [timeSlot]);

  useEffect(() => {
    sceneRef.current?.setFilters({ activeZone, partySize });
    if (prevZoneRef.current !== activeZone) {
      prevZoneRef.current = activeZone;
      if (!selectedTable || activeZone !== 'all') {
        setSeatPov(false);
        sceneRef.current?.focusZone(activeZone);
      }
    }
  }, [activeZone, partySize, selectedTable]);

  useEffect(() => {
    sceneRef.current?.setSelected(selectedTable);
    const nextId = selectedTable?.id ?? null;
    if (!selectedTable && seatPov) {
      setSeatPov(false);
      sceneRef.current?.exitSeatPov();
    } else if (nextId !== prevTableIdRef.current && selectedTable && !seatPov) {
      sceneRef.current?.focusTable(selectedTable);
    }
    prevTableIdRef.current = nextId;
  }, [selectedTable, seatPov]);

  const toggleSeatPov = () => {
    if (!selectedTable) return;
    if (seatPov) {
      setSeatPov(false);
      sceneRef.current?.exitSeatPov();
    } else {
      setSeatPov(true);
      sceneRef.current?.enterSeatPov(selectedTable);
    }
  };

  const handleResetView = () => {
    setSeatPov(false);
    sceneRef.current?.exitSeatPov();
    sceneRef.current?.resetView();
    onSelectTable(null);
  };

  const slotObj = TIME_SLOTS.find((s) => s.id === timeSlot) ?? TIME_SLOTS[0];

  return (
    <div className="space-y-3">
      {/* Main 3D Stage Card */}
      <div className="relative h-[440px] sm:h-[560px] lg:h-[640px] w-full rounded-[32px] bg-[#142019] border border-[#F5EFE4]/15 overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.48)] select-none">
        {/* Top HUD Bar */}
        <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          {/* Time-Slot Segmented Control with Smooth layoutId Pill */}
          <div className="pointer-events-auto inline-flex items-center p-1 rounded-full cafe-glass">
            {TIME_SLOTS.map((slot) => {
              const Icon = SLOT_ICONS[slot.id];
              const active = timeSlot === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => onChangeTimeSlot(slot.id)}
                  title={`${slot.time} · ${slot.label}`}
                  className={`relative inline-flex items-center gap-1.5 min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-[#F5EFE4]/75 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="slot-active-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#C97848] shadow-md"
                    />
                  )}
                  <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                  <span className="relative z-10 hidden sm:inline">
                    {slot.time} {slot.label.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right HUD Controls: Seat POV, Full Floorplan, Zoom +/- */}
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
            {selectedTable && !webglError && (
              <button
                type="button"
                onClick={toggleSeatPov}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer shadow-md active:scale-[0.97] ${
                  seatPov
                    ? 'bg-[#F5EFE4] text-[#15221B]'
                    : 'bg-[#8E2934] hover:bg-[#A63340] text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {seatPov
                    ? 'Exit View'
                    : `View From Table ${selectedTable.code}`.replace('View From Table ', '') && (
                        <>
                          <span className="sm:hidden">POV · {selectedTable.code}</span>
                          <span className="hidden sm:inline">
                            View From Table {selectedTable.code}
                          </span>
                        </>
                      )}
                </span>
              </button>
            )}

            {(selectedTable || seatPov || activeZone !== 'all') && !webglError && (
              <button
                type="button"
                onClick={handleResetView}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-full cafe-glass text-xs font-medium text-[#F5EFE4] hover:bg-[#F5EFE4] hover:text-[#15221B] transition-colors cursor-pointer active:scale-[0.97]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Full Floorplan</span>
              </button>
            )}

            {!seatPov && !webglError && (
              <div className="hidden sm:inline-flex items-center p-1 rounded-full cafe-glass gap-0.5">
                <button
                  type="button"
                  onClick={() => sceneRef.current?.zoomBy(-1.4)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#F5EFE4]/85 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
                  aria-label="Zoom in 3D floorplan"
                  title="Zoom In"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => sceneRef.current?.zoomBy(1.4)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#F5EFE4]/85 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
                  aria-label="Zoom out 3D floorplan"
                  title="Zoom Out"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Three.js Mount OR Graceful WebGL Error Fallback */}
        {webglError ? (
          <div className="relative w-full h-full">
            <img
              src="./images/wintergarten.webp"
              alt="Café Glockenspiel Munich Wintergarten"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-[#15221B]/65 flex flex-col items-center justify-center text-center p-6">
              <p className="font-mono text-xs text-[#E6B98A] mb-2">3D PREVIEW UNAVAILABLE</p>
              <p className="text-sm text-[#F5EFE4]/85 max-w-sm mb-4">
                Use the accessible table list below to choose your exact table in Munich.
              </p>
              <button
                type="button"
                onClick={() => setListOpen(true)}
                className="px-5 py-2.5 rounded-full bg-[#C97848] text-white text-xs font-semibold cursor-pointer"
              >
                Open Table List
              </button>
            </div>
          </div>
        ) : (
          <div
            ref={mountRef}
            className={`w-full h-full ${
              seatPov ? 'cursor-default' : hoveredId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
            }`}
          />
        )}

        {/* Loading Shimmer Overlay until First Frame Renders */}
        {!ready && (
          <div className="absolute inset-0 z-30 bg-[#142019] flex flex-col items-center justify-center gap-3 pointer-events-none">
            <div className="w-14 h-14 rounded-full border-2 border-[#C97848]/30 border-t-[#C97848] animate-spin" />
            <div className="font-mono text-xs tracking-widest uppercase text-[#E6B98A]">
              Setting the tables…
            </div>
          </div>
        )}

        {/* Zero-Re-Render Direct DOM Label Pills Projected from CafeScene */}
        {!webglError && (
          <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
            {TABLES.map((table) => {
              const reserved = table.reservedSlots.includes(timeSlot);
              const fits = table.seats >= partySize;
              const inZone = activeZone === 'all' || table.zone === activeZone;
              const selected = selectedTable?.id === table.id;
              return (
                <button
                  key={table.id}
                  ref={(el) => sceneRef.current?.registerLabel(table.id, el)}
                  type="button"
                  onClick={() => onSelectTable(table)}
                  style={{ opacity: 0, transform: 'translate3d(-999px, -999px, 0)' }}
                  className={`absolute top-0 left-0 px-2.5 py-1 rounded-full font-mono text-[10px] font-semibold transition-colors duration-150 cursor-pointer flex items-center gap-1 shadow-md will-change-transform ${
                    selected
                      ? 'bg-[#F5EFE4] text-[#15221B] ring-2 ring-[#C97848] z-20'
                      : reserved
                      ? 'bg-[#8E2934]/90 text-white/90 border border-white/15'
                      : !fits || !inZone
                      ? 'bg-[#15221B]/55 text-[#F5EFE4]/45 border border-white/10'
                      : 'bg-[#15221B]/92 text-[#F5EFE4] border border-[#4ADE80]/65 hover:bg-[#C97848] hover:border-[#C97848]'
                  }`}
                  title={`${table.name} (${table.seats} seats)`}
                >
                  <span>{table.code}</span>
                  <span className="opacity-75">
                    {reserved ? (
                      <>
                        <span className="sm:hidden">Booked</span>
                        <span className="hidden sm:inline">Booked · {slotObj.time}</span>
                      </>
                    ) : (
                      `·${table.seats}`
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* ?debug Live Performance Overlay */}
        {debugStats && (
          <div className="hidden sm:block absolute bottom-14 left-3.5 z-30 px-3 py-1.5 rounded-xl bg-black/80 border border-[#4ADE80]/40 font-mono text-[10px] text-[#4ADE80] pointer-events-none">
            {debugStats.fps} FPS · {debugStats.calls} calls · {Math.round(debugStats.triangles / 1000)}k tris · {debugStats.tier}
          </div>
        )}

        {/* Bottom Legend / Seat POV Caption */}
        <div className="absolute bottom-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          {seatPov && selectedTable ? (
            <div className="pointer-events-auto px-4 py-2.5 rounded-2xl cafe-glass text-xs text-[#F5EFE4] max-w-md shadow-lg">
              <span className="font-mono text-[#E6B98A] font-semibold mr-2">
                SEAT POV · {selectedTable.code}
              </span>
              {selectedTable.highlight}
            </div>
          ) : (
            <div className="pointer-events-auto inline-flex flex-wrap items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2 rounded-full cafe-glass text-[10px] sm:text-[11px] font-mono text-[#F5EFE4]/85">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4ADE80]" /> Ready ({partySize}+)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#B83A47]" /> Booked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F5EFE4]" /> Selected
              </span>
            </div>
          )}

          <div className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full cafe-glass text-[11px] font-mono text-[#F5EFE4]/75">
            <Users className="w-3.5 h-3.5 text-[#C97848]" />
            NORTH GLASS = NEUES RATHAUS GLOCKENSPIEL
          </div>
        </div>
      </div>

      {/* Collapsible Accessible & Mobile Table List View */}
      <div className="rounded-3xl bg-[#1A2920] border border-[#F5EFE4]/12 overflow-hidden">
        <button
          type="button"
          onClick={() => setListOpen((v) => !v)}
          className="w-full min-h-[44px] px-5 py-3 flex items-center justify-between text-xs font-mono text-[#F5EFE4]/85 hover:bg-white/4 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <List className="w-4 h-4 text-[#C97848]" />
            LIST VIEW · ACCESSIBLE TABLE DIRECTORY ({TABLES.length} TABLES)
          </span>
          {listOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {listOpen && (
          <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {TABLES.filter((t) => activeZone === 'all' || t.zone === activeZone).map((table) => {
              const reserved = table.reservedSlots.includes(timeSlot);
              const selected = selectedTable?.id === table.id;
              const z = CAFE_ZONES.find((cz) => cz.id === table.zone);
              return (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => onSelectTable(table)}
                  className={`p-3 rounded-2xl text-left border transition-all cursor-pointer flex items-center justify-between gap-2 min-h-[48px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6B98A] ${
                    selected
                      ? 'bg-[#F5EFE4] text-[#15221B] border-[#F5EFE4]'
                      : 'bg-[#142019] text-[#F5EFE4] border-[#F5EFE4]/10 hover:border-[#C97848]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">
                      {table.code} · {table.name}
                    </div>
                    <div
                      className={`font-mono text-[10px] truncate ${
                        selected ? 'text-[#15221B]/65' : 'text-[#9AB29D]'
                      }`}
                    >
                      {z?.germanName} · {table.seats} seats
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold shrink-0 ${
                      reserved
                        ? 'bg-[#8E2934]/20 text-[#F87171]'
                        : selected
                        ? 'bg-[#15221B] text-[#F5EFE4]'
                        : 'bg-[#4ADE80]/15 text-[#4ADE80]'
                    }`}
                  >
                    {reserved ? 'Booked' : 'Open'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
