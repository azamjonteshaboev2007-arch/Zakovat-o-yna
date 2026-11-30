import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, QrCode, Wifi, X } from "lucide-react";

interface QrInviteCardProps {
  pin: string;
}

export const QrInviteCard: React.FC<QrInviteCardProps> = ({ pin }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [lanIps, setLanIps] = useState<string[]>([]);
  const [port, setPort] = useState<number>(3000);
  const [selectedUrlMode, setSelectedUrlMode] = useState<"origin" | "lan">(
    "origin"
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/network-info")
      .then((r) => r.json())
      .then((data: { lanIps?: string[]; port?: number }) => {
        const ips = Array.isArray(data.lanIps) ? data.lanIps : [];
        setLanIps(ips);
        if (data.port) setPort(data.port);
        // If hosted on localhost/127.0.0.1, automatically switch QR to LAN/Hotspot IP
        const host = window.location.hostname;
        if ((host === "localhost" || host === "127.0.0.1") && ips.length > 0) {
          setSelectedUrlMode("lan");
        }
      })
      .catch(() => {
        // Ignore network info failure
      });
  }, []);

  const inviteUrl = useMemo(() => {
    if (selectedUrlMode === "lan" && lanIps.length > 0) {
      return `http://${lanIps[0]}:${port}?pin=${pin}`;
    }
    return `${window.location.origin}?pin=${pin}`;
  }, [selectedUrlMode, lanIps, port, pin]);

  useEffect(() => {
    if (!isOpen) return;
    QRCode.toDataURL(inviteUrl, {
      width: 240,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [inviteUrl, isOpen]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-stone-100 whitespace-nowrap"
      >
        <QrCode className="h-4 w-4 text-blue-700" />
        <span>Hotspot / QR kod</span>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full max-w-sm space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                  <Wifi className="h-3.5 w-3.5" />
                  <span>Mobil faol nuqta (Hotspot) ulanishi</span>
                </div>
                <h3 className="mt-1 font-display text-xl font-bold text-slate-900">
                  Xona kodi: {pin.slice(0, 3)} {pin.slice(3)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Yopish"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-slate-700 hover:bg-stone-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {lanIps.length > 0 && (
              <div className="grid grid-cols-2 rounded-xl bg-stone-100 p-1">
                <button
                  type="button"
                  onClick={() => setSelectedUrlMode("origin")}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    selectedUrlMode === "origin"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600"
                  }`}
                >
                  Internet havola
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedUrlMode("lan")}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    selectedUrlMode === "lan"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600"
                  }`}
                >
                  Lokal Hotspot IP
                </button>
              </div>
            )}

            <div className="flex justify-center rounded-2xl border border-stone-200 bg-white p-4">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Xonaga ulanish uchun QR kod"
                  className="h-52 w-52 object-contain"
                />
              ) : (
                <div className="flex h-52 w-52 items-center justify-center text-xs text-slate-400">
                  QR kod tayyorlanmoqda...
                </div>
              )}
            </div>

            <p className="text-center text-xs leading-relaxed text-slate-600">
              Boshqa telefonlarni mobil faol nuqtaga ulang va kamerani QR kodga
              tuting — o'yinchilar darhol shu xonaga ulanadi.
            </p>

            <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-700">
                {inviteUrl}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Nusxalandi</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Nusxalash</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
