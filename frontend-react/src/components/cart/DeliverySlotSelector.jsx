import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

/**
 * Calculates the IST time and determines morning slot availability.
 * Morning slot cutoff: 9:00 PM IST the previous night (standardized).
 */
const getSlotInfo = () => {
  const now = new Date();
  const istString = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
  const istNow = new Date(istString);

  const hours = istNow.getHours();
  const minutes = istNow.getMinutes();
  const currentMinutes = hours * 60 + minutes;

  const MORNING_CUTOFF = 21 * 60; // 9:00 PM IST

  const morningAvailable = currentMinutes < MORNING_CUTOFF;
  const deliveryDate = new Date(istNow);
  deliveryDate.setDate(deliveryDate.getDate() + (morningAvailable ? 1 : 2));

  let morningCountdown = null;
  if (morningAvailable) {
    const cutoffMins = MORNING_CUTOFF - currentMinutes;
    const h = Math.floor(cutoffMins / 60);
    const m = cutoffMins % 60;
    morningCountdown = `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m left`;
  }

  return {
    morning: {
      available: true,
      deliveryDate,
      dateLabel: morningAvailable ? 'Tomorrow' : 'Day After Tomorrow',
      window: '4:00 AM – 7:00 AM',
      countdown: morningCountdown,
      cutoffOpen: morningAvailable,
    },
  };
};

const formatDate = (date) => {
  return date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
};

const DeliverySlotSelector = ({ value, onChange }) => {
  const [slotInfo, setSlotInfo] = useState(getSlotInfo());

  useEffect(() => {
    const interval = setInterval(() => {
      setSlotInfo(getSlotInfo());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const slots = [
    {
      id: 'Morning',
      icon: '🌅',
      title: 'Morning Delivery',
      time: '4:00 AM – 7:00 AM',
      cutoffText: slotInfo.morning.cutoffOpen
        ? 'Order before 9:00 PM IST tonight'
        : '9:00 PM cut-off passed — scheduled for next morning round',
      available: slotInfo.morning.available,
      dateLabel: slotInfo.morning.dateLabel,
      deliveryDate: slotInfo.morning.deliveryDate,
      countdown: slotInfo.morning.countdown,
      unavailableText: 'Order before 9:00 PM IST for next-morning delivery.',
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-serif font-bold text-milquu-dark text-sm flex items-center gap-2">
          🚚 Choose Delivery Slot
        </h4>
        <span className="text-[11px] font-bold text-milquu-green bg-green-50 border border-green-100 px-2 py-0.5 rounded-full">
          Free Doorstep Delivery
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {slots.map((slot) => {
          const isSelected = value === slot.id;
          return (
            <motion.button
              key={slot.id}
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => slot.available && onChange(slot.id, slot.deliveryDate, slot.time)}
              className={`relative text-left p-4 rounded-2xl border-2 transition-all duration-300 ${
                !slot.available
                  ? 'opacity-50 cursor-not-allowed border-gray-200 bg-gray-50'
                  : isSelected
                  ? 'border-milquu-green bg-gradient-to-br from-green-50/80 to-emerald-50/40 shadow-md shadow-green-900/5 ring-2 ring-milquu-green/20'
                  : 'border-gray-200/80 bg-white/70 hover:border-milquu-gold/60 hover:bg-milquu-gold/5 cursor-pointer shadow-sm'
              }`}
            >
              {isSelected && (
                <span className="absolute top-3 right-3 w-6 h-6 bg-milquu-green rounded-full flex items-center justify-center text-white text-xs font-bold shadow-sm">
                  ✓
                </span>
              )}
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">{slot.icon}</span>
                {slot.id === 'Morning' && (
                  <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    Most Popular
                  </span>
                )}
              </div>
              <p className="font-bold text-sm text-milquu-dark">{slot.title}</p>
              <p className="text-xs font-bold text-milquu-green mt-0.5">{slot.time}</p>

              {slot.available ? (
                <>
                  <p className="text-[11px] text-gray-500 mt-2">
                    📅 <span className="font-bold text-milquu-dark">{slot.dateLabel}:</span> {formatDate(slot.deliveryDate)}
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{slot.cutoffText}</p>
                  {slot.countdown && (
                    <div className="mt-2 inline-block bg-orange-50 border border-orange-100 text-orange-700 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                      ⏰ {slot.countdown}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-[10px] text-red-500 mt-2 font-semibold">{slot.unavailableText}</p>
              )}
            </motion.button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50/80 p-3 rounded-xl border border-gray-100">
        <span className="text-base">🚪</span>
        <span>
          <strong className="text-gray-700">Silent Morning Delivery:</strong> Placed safely at your doorstep before 7:00 AM without ringing doorbells.
        </span>
      </div>
    </div>
  );
};

export default DeliverySlotSelector;
