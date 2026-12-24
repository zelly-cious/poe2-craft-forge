"use client";

import { useState } from "react";
import { pushDiagnostic } from "@/lib/poe2/diagnostics";

export interface PoeIconProps {
  src?: string;
  alt: string;
  size?: number;
  fallbackLabel?: string;
  accent?: string;
  className?: string;
}

const reportedBrokenIconUrls = new Set<string>();

function deriveFallbackLabel(alt: string, fallbackLabel?: string): string {
  if (fallbackLabel && fallbackLabel.trim().length > 0) {
    return fallbackLabel.trim().slice(0, 3).toUpperCase();
  }
  const words = alt
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return "??";
}

export function PoeIcon({
  src,
  alt,
  size = 32,
  fallbackLabel,
  accent = "#c89b54",
  className = "",
}: PoeIconProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const normalizedSrc = src?.trim() || "";
  const isBroken =
    !normalizedSrc ||
    failedSrc === normalizedSrc ||
    reportedBrokenIconUrls.has(normalizedSrc);

  const handleError = () => {
    if (!normalizedSrc) return;
    setFailedSrc(normalizedSrc);
    if (!reportedBrokenIconUrls.has(normalizedSrc)) {
      reportedBrokenIconUrls.add(normalizedSrc);
      pushDiagnostic({
        severity: "warning",
        source: "icon",
        code: "ICON_LOAD_FAILED",
        message: `Failed to load PoE2DB icon for "${alt}".`,
        details: `URL: ${normalizedSrc}`,
        hint: "Check network access to cdn.poe2db.tw or verify the icon URL in the item/currency catalog. Displaying styled fallback emblem.",
      });
    }
  };

  if (isBroken) {
    const label = deriveFallbackLabel(alt, fallbackLabel);
    const fontSize = Math.max(8, Math.round(size * (label.length >= 3 ? 0.3 : 0.36)));

    return (
      <span
        role="img"
        aria-label={alt}
        title={alt}
        style={{ width: size, height: size }}
        className={`relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="block h-full w-full"
        >
          <circle
            cx="18"
            cy="18"
            r="16.5"
            fill="#12121a"
            stroke={accent}
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />
          <circle
            cx="18"
            cy="18"
            r="13.2"
            fill={accent}
            fillOpacity="0.14"
            stroke={accent}
            strokeOpacity="0.32"
            strokeWidth="1"
          />
          <path
            d="M18 4.8L21.5 8.3L18 11.8L14.5 8.3L18 4.8Z"
            fill={accent}
            fillOpacity="0.4"
          />
        </svg>
        <span
          style={{
            color: accent,
            fontSize: `${fontSize}px`,
            textShadow: "0 1px 2px rgba(0, 0, 0, 0.85)",
          }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono font-semibold tracking-tight"
        >
          {label}
        </span>
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={normalizedSrc}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={handleError}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 object-contain select-none ${className}`}
    />
  );
}

export default PoeIcon;
