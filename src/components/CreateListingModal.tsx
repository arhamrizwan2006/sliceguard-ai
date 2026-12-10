"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Plus,
  Loader2,
  ShieldCheck,
  ImagePlus,
  Trash2,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { parseMarketplaceAd } from "@/lib/ad-parser";
import {
  ALLOWED_CURRENCIES,
  computeDisplayPrices,
  CURRENCY_SYMBOLS,
  type CurrencyCode,
} from "@/lib/currency";
import {
  GENERAL_CATEGORIES,
  normalizePersonaKey,
  SELLER_PERSONA_LIST,
  type SellerPersonaKey,
} from "@/lib/marketplace";

const CONDITIONS = ["New", "Like New", "Good", "Fair"] as const;
const MAX_PHOTOS = 3;
const MAX_UPLOAD_WIDTH = 960;
const JPEG_QUALITY = 0.82;
const MAX_DATA_URL_BYTES = 500 * 1024;

export interface EditableListing {
  id: string;
  listingTitle: string;
  category: string;
  condition: string;
  askingPricePkr: number;
  displayPrices: Partial<Record<CurrencyCode, number>>;
  persona: string;
  defects: string[];
  missingAccessories: string[];
  description: string;
  imageUrls: string[];
}

function mergeTagInput(existing: string[], draft: string): string[] {
  const parts = draft
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const next = [...existing];
  for (const part of parts) {
    if (next.length >= 5) break;
    if (!next.some((item) => item.toLowerCase() === part.toLowerCase())) {
      next.push(part);
    }
  }
  return next;
}

function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type.toLowerCase())) {
      reject(new Error("Only JPEG, PNG, and WebP images are supported."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale =
          img.width > MAX_UPLOAD_WIDTH ? MAX_UPLOAD_WIDTH / img.width : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Browser canvas unavailable for resizing."));
          return;
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        let dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
        let approxBytes = Math.ceil((dataUrl.length * 3) / 4);
        if (approxBytes > MAX_DATA_URL_BYTES) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.65);
          approxBytes = Math.ceil((dataUrl.length * 3) / 4);
        }
        if (approxBytes > MAX_DATA_URL_BYTES) {
          reject(
            new Error(
              `${file.name} is still too large after compression. Try a smaller image.`
            )
          );
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function CreateListingModal({
  currency,
  onClose,
  initialListing = null,
  onSaved,
}: {
  currency: CurrencyCode;
  onClose: () => void;
  initialListing?: EditableListing | null;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const isEditMode = Boolean(initialListing);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialLocalPrice = initialListing
    ? initialListing.displayPrices?.[currency] ??
      computeDisplayPrices(initialListing.askingPricePkr)[currency]
    : "";

  const [title, setTitle] = useState(initialListing?.listingTitle ?? "");
  const [category, setCategory] = useState<string>(
    initialListing &&
      (GENERAL_CATEGORIES as readonly string[]).includes(initialListing.category)
      ? initialListing.category
      : "Electronics"
  );
  const [condition, setCondition] = useState<string>(
    initialListing &&
      (CONDITIONS as readonly string[]).includes(initialListing.condition)
      ? initialListing.condition
      : "Good"
  );
  const [askingPriceInput, setAskingPriceInput] = useState(
    initialLocalPrice ? String(initialLocalPrice) : ""
  );
  const [listingCurrency, setListingCurrency] = useState<CurrencyCode>(currency);
  const [personaPreset, setPersonaPreset] = useState<SellerPersonaKey>(
    initialListing ? normalizePersonaKey(initialListing.persona) : "home_seller"
  );
  const [defects, setDefects] = useState<string[]>(
    initialListing?.defects ?? []
  );
  const [defectDraft, setDefectDraft] = useState("");
  const [missingAccessories, setMissingAccessories] = useState<string[]>(
    initialListing?.missingAccessories ?? []
  );
  const [accessoryDraft, setAccessoryDraft] = useState("");
  const [notes, setNotes] = useState(initialListing?.description ?? "");
  const [imageUrls, setImageUrls] = useState<string[]>(
    initialListing?.imageUrls ?? []
  );
  const [rawAdText, setRawAdText] = useState("");
  const [autoFilledNotice, setAutoFilledNotice] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [processingImages, setProcessingImages] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleAutoFillFromAd() {
    setError(null);
    if (!rawAdText.trim()) {
      setError("Paste a real marketplace ad above to auto-fill.");
      return;
    }
    const parsed = parseMarketplaceAd(rawAdText, listingCurrency);
    if (parsed.title) setTitle(parsed.title);
    setCategory(parsed.category);
    setCondition(parsed.condition);
    setListingCurrency(parsed.currency);
    if (parsed.askingPriceLocal !== null) {
      setAskingPriceInput(String(parsed.askingPriceLocal));
    }
    setPersonaPreset(parsed.personaPreset);
    setDefects(parsed.defects);
    setDefectDraft("");
    setMissingAccessories(parsed.missingAccessories);
    setAccessoryDraft("");
    setNotes(parsed.notes);
    setAutoFilledNotice(true);
  }

  function handleClearAd() {
    setRawAdText("");
    setAutoFilledNotice(false);
    setTitle("");
    setCategory("Electronics");
    setCondition("Good");
    setAskingPriceInput("");
    setListingCurrency(currency);
    setPersonaPreset("home_seller");
    setDefects([]);
    setDefectDraft("");
    setMissingAccessories([]);
    setAccessoryDraft("");
    setNotes("");
    setError(null);
  }

  function addDefect() {
    if (!defectDraft.trim()) return;
    setDefects((prev) => mergeTagInput(prev, defectDraft));
    setDefectDraft("");
  }

  function addAccessory() {
    if (!accessoryDraft.trim()) return;
    setMissingAccessories((prev) => mergeTagInput(prev, accessoryDraft));
    setAccessoryDraft("");
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);

    const remaining = MAX_PHOTOS - imageUrls.length;
    if (remaining <= 0) {
      setError(`You can upload up to ${MAX_PHOTOS} product photos.`);
      return;
    }

    const selected = Array.from(files).slice(0, remaining);
    setProcessingImages(true);
    try {
      const compressed: string[] = [];
      for (const file of selected) {
        const url = await compressImageFileToDataUrl(file);
        compressed.push(url);
      }
      setImageUrls((prev) => [...prev, ...compressed].slice(0, MAX_PHOTOS));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not process selected photo."
      );
    } finally {
      setProcessingImages(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3 || trimmedTitle.length > 80) {
      setError("Item title must be between 3 and 80 characters.");
      return;
    }

    const parsedPrice = Number(askingPriceInput);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError(`Enter a valid positive asking price in ${listingCurrency}.`);
      return;
    }

    const finalDefects = mergeTagInput(defects, defectDraft);
    const finalMissing = mergeTagInput(missingAccessories, accessoryDraft);

    setSubmitting(true);
    try {
      const endpoint = isEditMode
        ? `/api/listings/${initialListing!.id}`
        : "/api/listings";
      const method = isEditMode ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          category,
          condition,
          askingPriceLocal: Math.round(parsedPrice),
          currency: listingCurrency,
          personaPreset,
          defects: finalDefects,
          missingAccessories: finalMissing,
          notes: notes.trim() || undefined,
          imageUrls,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          data?.error ||
            (isEditMode
              ? "Could not update custom listing."
              : "Could not create custom listing.")
        );
        setSubmitting(false);
        return;
      }

      onClose();
      if (onSaved) {
        onSaved();
      }
      if (isEditMode) {
        router.refresh();
      } else {
        router.push(`/listing/${data.id}`);
        router.refresh();
      }
    } catch {
      setError("Network error saving listing. Please try again.");
      setSubmitting(false);
    }
  }

  const activePersona = SELLER_PERSONA_LIST.find((p) => p.key === personaPreset);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-listing-title"
    >
      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <header className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E5E7EB] sticky top-0 bg-white z-10">
          <div>
            <h2
              id="create-listing-title"
              className="font-headline text-headline-sm text-[#111827]"
            >
              {isEditMode ? "Edit Custom Listing" : "List a Custom Item"}
            </h2>
            <p className="font-body text-body-sm text-[#4B5563]">
              {isEditMode
                ? "Update item details, uploaded photos, or seller behavior."
                : "Create your own item and negotiate against an adaptive AI seller."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5">
          {!isEditMode && (
            <div className="bg-[#FFF7ED] border border-[#FDBA74] rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[#9A3412]">
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="font-label text-label-md">
                    Paste a Real Ad (OLX / Marketplace Quick-Fill)
                  </span>
                </div>
                {rawAdText.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAd}
                    className="font-label text-label-sm text-[#9A3412] hover:text-[#7C2D12] underline"
                  >
                    Clear
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={rawAdText}
                onChange={(e) => setRawAdText(e.target.value)}
                placeholder="Paste raw OLX, Facebook Marketplace, or classifieds text (e.g., 'iPhone 14 128GB Rs 125k, light bezel scratch, no box, moving urgently')..."
                className="w-full bg-white text-[#111827] placeholder-[#9CA3AF] border border-[#FDBA74] rounded-lg px-3 py-2 text-body-sm focus:border-[#F97316] focus:outline-none"
              />
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={handleAutoFillFromAd}
                  className="inline-flex items-center gap-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white px-3.5 py-1.5 rounded-lg font-label text-label-sm transition-colors shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Auto-Fill Form</span>
                </button>
                {autoFilledNotice && (
                  <span className="inline-flex items-center gap-1.5 bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] px-2.5 py-1 rounded-full font-body text-label-sm">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Auto-filled from pasted ad — review or adjust any detail before listing.
                    </span>
                  </span>
                )}
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded-lg px-4 py-2.5 font-body text-body-sm"
            >
              {error}
            </div>
          )}

          {/* Product Photos Uploader (1–3 photos) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-[#111827]">
                Product Photos (optional, up to {MAX_PHOTOS})
              </span>
              <span className="font-mono text-mono-sm text-[#6B7280]">
                {imageUrls.length} / {MAX_PHOTOS}
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleFiles(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed rounded-xl p-4 text-center transition-colors ${
                dragActive
                  ? "border-[#F97316] bg-[#FFF7ED]"
                  : "border-[#D1D5DB] bg-[#F9FAFB]"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => void handleFiles(e.target.files)}
              />
              <div className="flex flex-col items-center gap-1.5">
                {processingImages ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#F97316]" />
                ) : (
                  <ImagePlus className="w-5 h-5 text-[#6B7280]" aria-hidden="true" />
                )}
                <p className="font-body text-body-sm text-[#4B5563]">
                  Drag & drop JPEG, PNG, or WebP images here, or{" "}
                  <button
                    type="button"
                    disabled={processingImages || imageUrls.length >= MAX_PHOTOS}
                    onClick={() => fileInputRef.current?.click()}
                    className="font-semibold text-[#EA580C] hover:underline disabled:opacity-50"
                  >
                    browse files
                  </button>
                </p>
                <p className="font-body text-label-sm text-[#6B7280]">
                  Resized automatically for fast loading. Skipped photos use a category default.
                </p>
              </div>
            </div>

            {imageUrls.length > 0 && (
              <div className="grid grid-cols-3 gap-3 pt-1">
                {imageUrls.map((url, idx) => (
                  <div
                    key={`${idx}-${url.slice(0, 32)}`}
                    className="relative aspect-[4/3] rounded-lg border border-[#E5E7EB] overflow-hidden bg-[#F3F4F6] group"
                  >
                    <img
                      src={url}
                      alt={`Upload preview ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setImageUrls((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove photo ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 p-1 rounded-md bg-white/90 hover:bg-[#FEF2F2] text-[#111827] hover:text-[#DC2626] border border-[#E5E7EB] shadow-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-[#111827]">
              Item Title
            </span>
            <input
              type="text"
              required
              minLength={3}
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Nintendo Switch OLED + Pro Controller"
              className="bg-[#F9FAFB] text-[#111827] placeholder-[#9CA3AF] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-md focus:border-[#F97316] focus:bg-white focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-[#111827]">
                Category
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="bg-[#F9FAFB] text-[#111827] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-md focus:border-[#F97316] focus:bg-white focus:outline-none"
              >
                {GENERAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-[#111827]">
                Condition
              </span>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="bg-[#F9FAFB] text-[#111827] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-md focus:border-[#F97316] focus:bg-white focus:outline-none"
              >
                {CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-[#111827]">
                  Asking Price ({listingCurrency})
                </span>
                {listingCurrency !== currency && (
                  <select
                    aria-label="Listing price currency"
                    value={listingCurrency}
                    onChange={(e) =>
                      setListingCurrency(e.target.value as CurrencyCode)
                    }
                    className="bg-[#F9FAFB] text-[#111827] border border-[#E5E7EB] rounded px-1.5 py-0.5 font-mono text-label-sm"
                  >
                    {ALLOWED_CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="relative flex items-center">
                <span
                  aria-hidden="true"
                  className="absolute left-3 font-mono text-mono-md text-[#6B7280]"
                >
                  {CURRENCY_SYMBOLS[listingCurrency].trim()}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  required
                  value={askingPriceInput}
                  onChange={(e) => setAskingPriceInput(e.target.value)}
                  placeholder="500"
                  className="w-full bg-[#F9FAFB] text-[#111827] placeholder-[#9CA3AF] border border-[#E5E7EB] rounded-lg pl-12 pr-3.5 py-2 font-mono text-mono-md tabular-nums focus:border-[#F97316] focus:bg-white focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-[#111827]">
                Seller Type
              </span>
              <select
                value={personaPreset}
                onChange={(e) =>
                  setPersonaPreset(e.target.value as SellerPersonaKey)
                }
                className="bg-[#F9FAFB] text-[#111827] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-md focus:border-[#F97316] focus:bg-white focus:outline-none"
              >
                {SELLER_PERSONA_LIST.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {activePersona && (
            <p className="font-body text-body-sm text-[#4B5563] -mt-2">
              {activePersona.tagline} ({Math.round(activePersona.minBandPct * 100)}
              %–{Math.round(activePersona.maxBandPct * 100)}% hidden floor)
            </p>
          )}

          {/* Reported Defects */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-[#111827]">
              Reported Defects (optional, up to 5)
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                value={defectDraft}
                onChange={(e) => setDefectDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addDefect();
                  }
                }}
                disabled={defects.length >= 5}
                placeholder="e.g., Minor bezel scratch (press Enter or comma)"
                className="flex-1 bg-[#F9FAFB] text-[#111827] placeholder-[#9CA3AF] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-sm focus:border-[#F97316] focus:bg-white focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={addDefect}
                disabled={defects.length >= 5 || !defectDraft.trim()}
                className="inline-flex items-center gap-1 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111827] border border-[#E5E7EB] px-3 py-2 rounded-lg font-label text-label-sm disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add
              </button>
            </div>
            {defects.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {defects.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1 bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] px-2.5 py-0.5 rounded-full text-body-sm"
                  >
                    {d}
                    <button
                      type="button"
                      onClick={() =>
                        setDefects((prev) => prev.filter((item) => item !== d))
                      }
                      aria-label={`Remove ${d}`}
                      className="hover:text-[#111827]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Missing Accessories */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-[#111827]">
              Missing Accessories (optional, up to 5)
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                value={accessoryDraft}
                onChange={(e) => setAccessoryDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addAccessory();
                  }
                }}
                disabled={missingAccessories.length >= 5}
                placeholder="e.g., Original box (press Enter or comma)"
                className="flex-1 bg-[#F9FAFB] text-[#111827] placeholder-[#9CA3AF] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-sm focus:border-[#F97316] focus:bg-white focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={addAccessory}
                disabled={
                  missingAccessories.length >= 5 || !accessoryDraft.trim()
                }
                className="inline-flex items-center gap-1 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111827] border border-[#E5E7EB] px-3 py-2 rounded-lg font-label text-label-sm disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add
              </button>
            </div>
            {missingAccessories.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {missingAccessories.map((a) => (
                  <span
                    key={a}
                    className="inline-flex items-center gap-1 bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB] px-2.5 py-0.5 rounded-full text-body-sm"
                  >
                    {a}
                    <button
                      type="button"
                      onClick={() =>
                        setMissingAccessories((prev) =>
                          prev.filter((item) => item !== a)
                        )
                      }
                      aria-label={`Remove ${a}`}
                      className="hover:text-[#111827]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-[#111827]">
              Seller Notes (optional)
            </span>
            <textarea
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Short context on usage, battery health, or reason for selling..."
              className="bg-[#F9FAFB] text-[#111827] placeholder-[#9CA3AF] border border-[#E5E7EB] rounded-lg px-3.5 py-2 text-body-sm focus:border-[#F97316] focus:bg-white focus:outline-none"
            />
          </label>

          <div className="flex items-start gap-2 bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-3.5 py-2.5 text-[#065F46] font-body text-body-sm">
            <ShieldCheck
              className="w-4 h-4 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              The seller&apos;s hidden reservation floor is auto-generated so you
              can practice negotiating realistically.
            </span>
          </div>

          <footer className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-[#4B5563] font-label text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || processingImages}
              className="inline-flex items-center gap-2 bg-[#F97316] hover:bg-[#EA580C] text-white px-5 py-2 rounded-lg font-label text-label-md transition-colors shadow-sm disabled:opacity-60"
            >
              {submitting && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? isEditMode
                    ? "Saving Changes..."
                    : "Creating Listing..."
                  : isEditMode
                  ? "Save Changes"
                  : "Create & Negotiate"}
              </span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
