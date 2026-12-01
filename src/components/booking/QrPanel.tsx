import { Download } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui';

/** QR del cobro con marco dorado y descarga en PNG (Figma 269:8773). */
export function QrPanel({
  payload,
  fileName,
  imageUrl,
}: {
  payload: string;
  fileName: string;
  /** QR estático del banco (pago-qr-estatico-bnb): se muestra tal cual en lugar de generarlo. */
  imageUrl?: string | null;
}) {
  const [image, setImage] = useState<{ payload: string; url: string } | null>(null);

  useEffect(() => {
    if (imageUrl) return;
    let active = true;
    QRCode.toDataURL(payload, { margin: 1, width: 480, errorCorrectionLevel: 'M' }).then(
      (url) => active && setImage({ payload, url }),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [payload, imageUrl]);

  const url = imageUrl ?? (image?.payload === payload ? image.url : null);

  return (
    <section
      aria-label="Código QR de pago"
      className="flex flex-col items-center gap-5 rounded-2xl bg-surface-low p-5"
    >
      <div className="relative rounded-2xl bg-surface-lowest p-4">
        {[
          'left-1.5 top-1.5 border-l-2 border-t-2',
          'right-1.5 top-1.5 border-r-2 border-t-2',
          'bottom-1.5 left-1.5 border-b-2 border-l-2',
          'bottom-1.5 right-1.5 border-b-2 border-r-2',
        ].map((corner) => (
          <span key={corner} aria-hidden className={`absolute h-4 w-4 border-primary ${corner}`} />
        ))}
        <div
          className={
            imageUrl
              ? 'flex w-60 items-center justify-center overflow-hidden rounded-xl bg-white'
              : 'flex h-52 w-52 items-center justify-center rounded-xl bg-white p-2'
          }
        >
          {url ? (
            <img
              src={url}
              alt="Código QR para pagar el adelanto"
              className={imageUrl ? 'h-auto w-full' : 'h-full w-full'}
            />
          ) : (
            <div aria-hidden className="h-full w-full animate-pulse rounded bg-neutral-200" />
          )}
        </div>
      </div>
      <Button
        variant="tonal"
        fullWidth
        disabled={!url}
        onClick={() => {
          if (!url) return;
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          link.click();
        }}
      >
        <Download aria-hidden className="h-4 w-4" />
        Descargar Código QR
      </Button>
    </section>
  );
}
