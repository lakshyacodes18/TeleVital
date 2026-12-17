import { wheelItems } from '../data/howItWorks.ts'

export function ReferralWheel() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[330px] p-2 sm:max-w-md sm:p-0 lg:max-w-xl">
      {/* Decorative backdrop circle behind the items */}
      <div className="absolute inset-[10%] rounded-full bg-sand" aria-hidden="true" />

      {/* Centred patient heartbeat emblem and title */}
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
        aria-hidden="true"
      >
        {/* Heartbeat pulse graphic: scaled proportionally across mobile and desktop */}
        <svg
          className="w-[32%] text-primary sm:w-[38%]"
          viewBox="0 0 120 40"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 5 20 H 38 L 46 6 L 58 34 L 68 10 L 76 25 L 82 20 H 115" />
        </svg>
        <span className="mt-1 font-serif text-lg italic text-ink sm:mt-2 sm:text-2xl lg:text-3xl">
          The patient
        </span>
      </div>

      {/* Ring of items that travel with every referral case */}
      <ul
        aria-label="What travels with every referral"
        className="absolute inset-0 list-none"
      >
        {wheelItems.map((item, index) => {
          // Circle placement math:
          // 1. Divide circle into 8 equal angles, offset by -90deg so index 0 starts at 12 o'clock.
          // 2. 35% projection radius keeps outer circles completely inside mobile viewports without edge clipping.
          const angle = (index / 8) * 2 * Math.PI - Math.PI / 2
          const left = 50 + 35 * Math.cos(angle)
          const top = 50 + 35 * Math.sin(angle)

          return (
            <li
              key={item.label}
              style={{ left: `${left}%`, top: `${top}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 flex aspect-square w-[22%] items-center justify-center rounded-full p-1 text-center text-[10px] font-medium leading-[1.15] sm:p-2 sm:text-xs md:text-sm lg:text-base ${item.bg} ${item.text} shadow-xs`}
            >
              <span className="max-w-[90%] break-words">{item.label}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

