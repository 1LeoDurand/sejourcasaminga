import { useCallback, useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { useTranslation } from "react-i18next";
import { Loader2, ZoomIn, ZoomOut, RotateCw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

interface AvatarCropDialogProps {
  /** Object URL of the picked image; null closes the dialog. */
  imageSrc: string | null;
  saving?: boolean;
  onCancel: () => void;
  onConfirm: (cropped: File) => void;
}

const OUTPUT_SIZE = 512;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Draws the selected square area (with rotation) into a 512×512 WebP file. */
async function cropToFile(src: string, area: Area, rotation: number): Promise<File> {
  const img = await loadImage(src);
  const rad = (rotation * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  // Bounding box of the rotated image: react-easy-crop gives the crop area in that frame.
  const bw = img.width * cos + img.height * sin;
  const bh = img.width * sin + img.height * cos;

  const rotated = document.createElement("canvas");
  rotated.width = Math.round(bw);
  rotated.height = Math.round(bh);
  const rctx = rotated.getContext("2d");
  if (!rctx) throw new Error("canvas");
  rctx.translate(bw / 2, bh / 2);
  rctx.rotate(rad);
  rctx.drawImage(img, -img.width / 2, -img.height / 2);

  const out = document.createElement("canvas");
  out.width = OUTPUT_SIZE;
  out.height = OUTPUT_SIZE;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(rotated, area.x, area.y, area.width, area.height, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

  const blob: Blob | null = await new Promise((resolve) => out.toBlob(resolve, "image/webp", 0.85));
  if (!blob) throw new Error("encode");
  return new File([blob], "avatar.webp", { type: "image/webp" });
}

const AvatarCropDialog = ({ imageSrc, saving, onCancel, onConfirm }: AvatarCropDialogProps) => {
  const { t } = useTranslation();
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [area, setArea] = useState<Area | null>(null);
  const [working, setWorking] = useState(false);

  const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  // Start from a neutral framing each time a new image is opened.
  useEffect(() => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setArea(null);
  }, [imageSrc]);

  const handleConfirm = async () => {
    if (!imageSrc || !area) return;
    setWorking(true);
    try {
      const file = await cropToFile(imageSrc, area, rotation);
      onConfirm(file);
    } finally {
      setWorking(false);
    }
  };

  const busy = working || !!saving;

  return (
    <Dialog
      open={!!imageSrc}
      onOpenChange={(open) => {
        if (!open && !busy) {
          onCancel();
        }
      }}
    >
      <DialogContent className="max-w-md p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{t("editProfile.cropTitle")}</DialogTitle>
          <DialogDescription>{t("editProfile.cropHint")}</DialogDescription>
        </DialogHeader>

        <div className="relative h-72 w-full overflow-hidden rounded-lg bg-muted sm:h-80">
          {imageSrc && (
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={1}
              cropShape="round"
              showGrid={false}
              minZoom={1}
              maxZoom={4}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          )}
        </div>

        <div className="flex items-center gap-3">
          <ZoomOut className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <Slider
            value={[zoom]}
            min={1}
            max={4}
            step={0.05}
            onValueChange={([v]) => setZoom(v)}
            aria-label={t("editProfile.cropZoom")}
          />
          <ZoomIn className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="shrink-0"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            aria-label={t("editProfile.cropRotate")}
            title={t("editProfile.cropRotate")}
          >
            <RotateCw className="h-4 w-4" />
          </Button>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onCancel}
          >
            {t("editProfile.cropCancel")}
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={busy || !area}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("editProfile.cropSave")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AvatarCropDialog;
