import { useMemo, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Copy, Download, ExternalLink, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface QRManageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectName: string;
  eventName?: string | null;
  publicToken: string;
  shortCode?: string | null;
}

export function QRManageDialog({
  open,
  onOpenChange,
  projectName,
  eventName,
  publicToken,
  shortCode,
}: QRManageDialogProps) {
  const qrRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const publicUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/avaliar/${publicToken}`;
  }, [publicToken]);

  function getCanvas(): HTMLCanvasElement | null {
    return qrRef.current?.querySelector("canvas") ?? null;
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast.success("Link copiado!");
    } catch {
      toast.error("Não foi possível copiar");
    }
  }

  async function copyCode() {
    if (!shortCode) return;
    try {
      await navigator.clipboard.writeText(shortCode);
      toast.success("Código copiado!");
    } catch {
      toast.error("Não foi possível copiar");
    }
  }

  function downloadPNG() {
    const canvas = getCanvas();
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `qr-${projectName}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function downloadPDF() {
    const canvas = getCanvas();
    if (!canvas) return;
    setBusy(true);
    try {
      const pdf = new jsPDF({ unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(18);
      pdf.text("SENAI LAB Avalia", pageW / 2, 20, { align: "center" });
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(12);
      if (eventName) pdf.text(eventName, pageW / 2, 28, { align: "center" });
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(20);
      pdf.text(projectName, pageW / 2, 42, { align: "center" });

      const png = canvas.toDataURL("image/png");
      const size = 120;
      pdf.addImage(png, "PNG", (pageW - size) / 2, 55, size, size);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.text("Aponte a câmera do celular para avaliar", pageW / 2, 185, {
        align: "center",
      });
      if (shortCode) {
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(14);
        pdf.setTextColor(15, 76, 129);
        pdf.text(`Código: ${shortCode}`, pageW / 2, 195, { align: "center" });
      }
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(120);
      pdf.text(publicUrl, pageW / 2, 203, { align: "center" });

      pdf.save(`qr-${projectName}.pdf`);
    } finally {
      setBusy(false);
    }
  }

  function printQR() {
    const canvas = getCanvas();
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const w = window.open("", "_blank", "width=600,height=800");
    if (!w) {
      toast.error("Bloqueado pelo navegador. Habilite pop-ups.");
      return;
    }
    w.document.write(`<!doctype html><html><head><title>${projectName}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; text-align: center; padding: 40px; color: #0f172a; }
  h1 { margin: 0 0 8px; font-size: 28px; }
  h2 { margin: 0 0 32px; font-size: 16px; font-weight: 500; color: #475569; }
  img { max-width: 400px; width: 100%; }
  p { margin-top: 24px; font-size: 12px; color: #64748b; word-break: break-all; }
</style></head><body>
<h1>${projectName}</h1>
${eventName ? `<h2>${eventName}</h2>` : ""}
<img src="${dataUrl}" alt="QR Code" />
<p>Aponte a câmera do celular para avaliar${shortCode ? `<br/><strong style="font-size:18px;color:#0f4c81;letter-spacing:2px;">Código: ${shortCode}</strong>` : ""}<br/>${publicUrl}</p>
<script>window.onload = () => { setTimeout(() => window.print(), 200); };</script>
</body></html>`);
    w.document.close();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Gerenciar QR Code</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl bg-secondary/60 p-4 text-sm">
            <div className="font-display text-lg font-semibold">{projectName}</div>
            {eventName && (
              <div className="text-xs text-muted-foreground">{eventName}</div>
            )}
          </div>

          <div
            ref={qrRef}
            className="flex flex-col items-center gap-3 rounded-xl border border-border bg-white p-6"
          >
            <QRCodeCanvas value={publicUrl} size={220} level="H" includeMargin />
            <p className="text-center text-[11px] text-muted-foreground break-all">
              {publicUrl}
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Link público da avaliação
            </label>
            <div className="flex gap-2">
              <Input readOnly value={publicUrl} className="text-xs" />
              <Button type="button" variant="outline" onClick={copyLink}>
                <Copy className="mr-1.5 h-4 w-4" /> Copiar
              </Button>
            </div>
          </div>

          {shortCode && (
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Código da Avaliação
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-border bg-secondary/40 p-3">
                <span className="flex-1 text-center font-mono text-2xl font-bold tracking-widest text-primary">
                  {shortCode}
                </span>
                <Button type="button" variant="outline" size="sm" onClick={copyCode}>
                  <Copy className="mr-1.5 h-4 w-4" /> Copiar Código
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Use este código como alternativa quando o avaliador não puder escanear o QR.
              </p>
            </div>
          )}


          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Button onClick={downloadPNG} size="sm" className="gradient-primary text-primary-foreground">
              <Download className="mr-1.5 h-4 w-4" /> PNG
            </Button>
            <Button onClick={downloadPDF} size="sm" variant="outline" disabled={busy}>
              {busy ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-1.5 h-4 w-4" />
              )}
              PDF
            </Button>
            <Button onClick={printQR} size="sm" variant="outline">
              <Printer className="mr-1.5 h-4 w-4" /> Imprimir
            </Button>
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-input bg-card px-3 text-xs font-medium hover:bg-secondary"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Prévia
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
