import React from 'react';
import type { User } from 'firebase/auth';
import { Heart, RotateCcw } from 'lucide-react';
import { WeddingCountdown } from './WeddingCountdown';
import {
  ShowerOfBlessings,
  type GuestRecord,
  type SharedBlessing,
} from './ShowerOfBlessings';

interface WeddingAnnouncementProps {
  revealBlend: number; // 0 -> 1 driven continuously by requestAnimationFrame lerp
  onReplay: () => void;
  wishes: SharedBlessing[];
  guests: GuestRecord[];
  currentGuestProfile: GuestRecord | null;
  user: User | null;
  authReady: boolean;
  onSendWish: (text: string, sender?: string, phone?: string) => Promise<void>;
  onDeleteWish: (blessingId: string) => Promise<void>;
  onDeleteGuest: (guestId: string) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const WeddingAnnouncement: React.FC<WeddingAnnouncementProps> = ({
  revealBlend,
  onReplay,
  wishes,
  guests,
  currentGuestProfile,
  user,
  authReady,
  onSendWish,
  onDeleteWish,
  onDeleteGuest,
  onSignIn,
  onSignOut,
}) => {
  const isInteractive = revealBlend > 0.75;
  const translateY = (1 - revealBlend) * 20;
  const scale = 0.97 + revealBlend * 0.03;

  return (
    <section
      aria-labelledby="wedding-announcement-heading"
      aria-hidden={!isInteractive}
      style={{
        opacity: revealBlend,
        transform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
        pointerEvents: isInteractive ? 'auto' : 'none',
      }}
      className="relative z-20 mx-auto w-full max-w-2xl px-4 pb-12 sm:px-6 will-change-[opacity,transform]"
    >
      <div
        data-lantern-avoid="true"
        className="relative mx-auto overflow-hidden rounded-[28px] border border-[#D8B48A]/60 bg-gradient-to-b from-[#FFFDF9] via-[#FDF7F0] to-[#FBF1E8] p-6 sm:p-10 text-center shadow-[0_24px_60px_-16px_rgba(122,28,56,0.16)]"
      >
        {/* Inner delicate champagne frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-[20px] border border-[#D8B48A]/35"
        />

        {/* Delicate Top Crest */}
        <div className="relative flex items-center justify-center gap-3 text-[#C99870]" aria-hidden="true">
          <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#C99870]/70" />
          <Heart className="h-4 w-4 fill-[#A6264B] text-[#A6264B]" />
          <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#C99870]/70" />
        </div>

        {/* Main Heading */}
        <h2
          id="wedding-announcement-heading"
          className="relative mt-4 font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-[#7A1C38] text-balance"
        >
          We&apos;re Getting Married!
        </h2>

        {/* Main Invitation Message */}
        <div className="relative mx-auto mt-5 max-w-xl space-y-4 font-sans text-sm sm:text-base leading-relaxed text-[#4E3439]">
          <p>
            Two hearts, two families, and one beautiful promise — to choose each
            other, every day, for a lifetime.
          </p>
          <p>
            With the love and blessings of our families, we would be honoured to
            have you celebrate this special beginning with us.
          </p>
        </div>

        {/* Prominent Champagne & Rose-Gold Wedding Date + Live Countdown */}
        <div className="relative my-7 flex flex-col items-center">
          <div className="flex w-full max-w-md items-center justify-center gap-3 sm:gap-4">
            <span
              aria-hidden="true"
              className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C99870]/80 to-[#C99870]"
            />
            <div className="rounded-2xl border border-[#D8B48A]/70 bg-gradient-to-r from-[#F9EBD9] via-[#FFF9F0] to-[#F5E1CB] px-5 py-3 sm:px-7 sm:py-3.5 shadow-[0_8px_24px_-8px_rgba(180,126,76,0.3)]">
              <p className="font-serif text-xl sm:text-2xl md:text-[1.7rem] font-semibold tracking-wide text-[#7A1C38] whitespace-nowrap">
                <span aria-hidden="true" className="mr-2 text-[#B92D49]">♥</span>
                09 December 2026
                <span aria-hidden="true" className="ml-2 text-[#B92D49]">♥</span>
              </p>
            </div>
            <span
              aria-hidden="true"
              className="h-px flex-1 bg-gradient-to-l from-transparent via-[#C99870]/80 to-[#C99870]"
            />
          </div>

          <WeddingCountdown />
        </div>

        {/* Additional Message */}
        <div className="relative mx-auto max-w-xl space-y-3.5 font-sans text-sm sm:text-base leading-relaxed text-[#4E3439]">
          <p>
            May our days be filled with laughter, our home with warmth, and our
            journey together with endless love.
          </p>
          <p className="font-medium text-[#692238]">
            We can&apos;t wait to celebrate this beautiful day with you!
          </p>
        </div>

        {/* Final Emotional Closing Line */}
        <p className="relative mt-6 font-serif text-lg sm:text-xl italic font-medium text-[#8B1E3F]">
          Two people, two journeys, one destination — forever.
        </p>

        {/* Interactive Shower of Blessings (Connected to Firebase Firestore) */}
        <ShowerOfBlessings
          isInteractive={isInteractive}
          wishes={wishes}
          guests={guests}
          currentGuestProfile={currentGuestProfile}
          user={user}
          authReady={authReady}
          onSendWish={onSendWish}
          onDeleteWish={onDeleteWish}
          onDeleteGuest={onDeleteGuest}
          onSignIn={onSignIn}
          onSignOut={onSignOut}
        />

        {/* Functional Action: Replay */}
        <div className="relative mt-7 flex items-center justify-center">
          <button
            type="button"
            tabIndex={isInteractive ? 0 : -1}
            onClick={onReplay}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#D8B48A]/70 bg-white px-5 py-2.5 text-xs sm:text-sm font-medium text-[#6B4C52] transition-colors duration-150 hover:bg-[#FAF0E6] hover:text-[#7A1C38] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Replay Story</span>
          </button>
        </div>
      </div>
    </section>
  );
};
