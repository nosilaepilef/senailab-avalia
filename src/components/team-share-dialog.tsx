import { useMemo, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Copy, Download, Mail } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectName: string;
  teamToken: string;
}

export function TeamShareDialog({ open, onOpenChange, projectName, teamToken }: Props) {
  const qrRef = useRef<HTMLDivElement>(null);
  const url = useMemo(
    () => (typeof window === "undefined" ? "" : `${window.location.origin}/equipe/${teamToken}`),
    [teamToken],
  );

  function copy() {
    navigator.clipboard.writeText(url).then(
      () => toast.success("Link copiado!"),
      () => toast.error("Não foi possível copiar"),
    );
  }

  function downloadPNG() {
    const c = qrRef.current?.querySelector("canvas");
    if (!c) return;
    const a = document.createElement("a");
    a.download = `equipe-${projectName}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
  }

  const mailto = `mailto:?subject=${encodeURIComponent(`Portal da Equipe · ${projectName}`)}&body=${encodeURIComponent(
    `Olá! Acessem o portal da equipe do projeto "${projectName}" para completar as informações:\n\n${url}\n\nSENAI LAB Avalia`,
  )}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Gerenciar Equipe</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Compartilhe este link privado com a equipe. Eles podem editar resumo, integrantes e enviar materiais — sem ver notas.
          </p>
          <div ref={qrRef} className="flex flex-col items-center gap-2 rounded-xl border border-border bg-white p-6">
            <QRCodeCanvas value={url} size={200} level="H" includeMargin />
            <p className="break-all text-center text-[11px] text-muted-foreground">{url}</p>
          </div>
          <div className="flex gap-2">
            <Input readOnly value={url} className="text-xs" />
            <Button variant="outline" onClick={copy}>
              <Copy className="mr-1.5 h-4 w-4" /> Copiar
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={downloadPNG} className="gradient-primary text-primary-foreground">
              <Download className="mr-1.5 h-4 w-4" /> QR Code
            </Button>
            <a
              href={mailto}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-input bg-card px-3 text-sm font-medium hover:bg-secondary"
            >
              <Mail className="h-4 w-4" /> E-mail
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
