import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const SIGNED_URL_TTL = 60 * 60 * 24 * 365 * 10; // 10 anos
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

export interface ImageUploadProps {
  label?: string;
  value: string | null;
  onChange: (url: string | null) => void;
  /** Subpasta dentro do bucket. Ex.: "events" ou "projects". */
  folder?: string;
  /** Bucket do Supabase Storage. */
  bucket?: string;
  aspect?: "video" | "square" | "banner";
  helperText?: string;
}

export function ImageUpload({
  label = "Imagem",
  value,
  onChange,
  folder = "",
  bucket = "project-images",
  aspect = "video",
  helperText = "JPG, PNG ou WEBP · máx. 5 MB",
}: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(value);
  const [uploading, setUploading] = useState(false);

  const aspectClass =
    aspect === "square"
      ? "aspect-square"
      : aspect === "banner"
        ? "aspect-[3/1]"
        : "aspect-video";

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      toast.error("Formato inválido. Use JPG, PNG ou WEBP.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Imagem acima de 5 MB.");
      return;
    }
    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${folder ? folder.replace(/\/+$/, "") + "/" : ""}${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from(bucket)
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) throw upErr;
      const { data, error: signErr } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, SIGNED_URL_TTL);
      if (signErr || !data) throw signErr ?? new Error("Falha ao gerar URL");
      onChange(data.signedUrl);
      setPreview(data.signedUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha no upload");
      setPreview(value);
    } finally {
      setUploading(false);
    }
  }

  function remove() {
    setPreview(null);
    onChange(null);
  }

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {preview ? (
        <div className="relative overflow-hidden rounded-xl border border-border">
          <div className={aspectClass}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Preview" className="h-full w-full object-cover" />
          </div>
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/70">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}
          <div className="absolute right-2 top-2 flex gap-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              Substituir
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={remove}
              disabled={uploading}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className={`flex ${aspectClass} w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-secondary/40 text-sm text-muted-foreground transition hover:bg-secondary`}
        >
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <>
              <ImagePlus className="h-6 w-6" />
              <span>Selecionar imagem</span>
              <span className="text-xs">{helperText}</span>
            </>
          )}
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED.join(",")}
        className="hidden"
        onChange={handleFile}
      />
    </div>
  );
}
