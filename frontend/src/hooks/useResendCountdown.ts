import { useEffect, useRef, useState } from 'react';

/**
 * Countdown "Kirim ulang kode" (detik).
 * Digabungkan dari VerifyEmailPage & ResetPasswordPage yang sebelumnya
 * menduplikasi logika interval yang sama. Timer dibersihkan saat komponen
 * unmount, jadi tidak terus berjalan setelah pengguna meninggalkan halaman.
 */
export function useResendCountdown(seconds: number) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const timerRef = useRef<number | null>(null);

  const stop = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  // Bersihkan timer saat halaman ditinggalkan.
  useEffect(() => stop, []);

  // Hentikan interval begitu hitung mundur selesai.
  useEffect(() => {
    if (secondsLeft === 0) stop();
  }, [secondsLeft]);

  const start = () => {
    stop();
    setSecondsLeft(seconds);
    timerRef.current = window.setInterval(() => {
      setSecondsLeft((value) => Math.max(0, value - 1));
    }, 1000);
  };

  return { secondsLeft, start };
}
