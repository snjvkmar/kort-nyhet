import { useEffect, useRef, useState } from 'preact/hooks';
import { strings } from '@kort-nyhet/shared/strings';
import { imageUrl } from '@kort-nyhet/shared/card/api';
import { api } from '../api';
import { drawCrop, encodeCanvas, loadImage } from '../editor/image';
import { cutsSides } from '../editor/crop';
import { showToast } from '../toast';

const t = strings.admin.editor;

type Props = { imageKey: string; onChange: (key: string) => void };

/** Pick a file, crop it to 16:9 on a canvas, encode WebP and upload it; reports the R2 key. */
export function ImageField({ imageKey, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [pos, setPos] = useState(50);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (img && canvas.current) drawCrop(canvas.current, img, pos / 100);
  }, [img, pos]);

  async function pick(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      setImg(await loadImage(file));
      setPos(50);
    } catch {
      showToast(t.imageDecodeError, 'error');
    } finally {
      if (input.current) input.current.value = '';
    }
  }

  async function upload() {
    if (!canvas.current) return;
    setBusy(true);
    try {
      const blob = await encodeCanvas(canvas.current);
      const form = new FormData();
      form.append('file', blob, blob.type === 'image/webp' ? 'image.webp' : 'image.jpg');
      const res = await api<{ image_key: string }>('/uploads', { method: 'POST', form });
      onChange(res.image_key);
      setImg(null);
      showToast(t.imageUploaded);
    } catch (e) {
      if (e instanceof Error && e.message === 'too_large') showToast(strings.admin.errors.too_large, 'error');
      // Other API errors already showed a toast.
    } finally {
      setBusy(false);
    }
  }

  const sideways = img ? cutsSides(img.naturalWidth, img.naturalHeight) : false;

  return (
    <div class="image-field">
      <span class="label">{t.image} <span class="muted">({t.optional})</span></span>
      {img ? (
        <div class="crop">
          <canvas ref={canvas} class="crop-canvas" />
          <p class="hint">{t.cropHint}</p>
          <label class="crop-pos">
            {t.cropPos}
            <input
              type="range"
              min={0}
              max={100}
              value={pos}
              aria-orientation={sideways ? 'horizontal' : 'vertical'}
              onInput={(e) => setPos(Number(e.currentTarget.value))}
            />
          </label>
          <div class="row">
            <button type="button" class="btn btn-primary" disabled={busy} onClick={upload}>
              {busy ? t.uploading : t.upload}
            </button>
            <button type="button" class="btn" disabled={busy} onClick={() => setImg(null)}>{t.cancelCrop}</button>
          </div>
        </div>
      ) : (
        <>
          {imageKey && <img class="thumb" src={imageUrl(imageKey)} alt="" />}
          <div class="row">
            <button type="button" class="btn" onClick={() => input.current?.click()}>
              {imageKey ? t.replaceImage : t.pickImage}
            </button>
            {imageKey && (
              <button type="button" class="btn btn-danger-ghost" onClick={() => onChange('')}>{t.removeImage}</button>
            )}
          </div>
        </>
      )}
      <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
    </div>
  );
}
