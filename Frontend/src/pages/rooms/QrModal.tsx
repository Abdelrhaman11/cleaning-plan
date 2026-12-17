import { Download, Printer, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Button from '@/components/Button';
import ConfirmDialog from '@/components/ConfirmDialog';
import Modal from '@/components/Modal';
import Spinner from '@/components/Spinner';
import { ErrorState } from '@/components/States';
import { saveBlob, svgToDataUrl } from '@/helpers/download';
import { getErrorMessage } from '@/helpers/errors';
import { floorLabel } from '@/helpers/format';
import { printRoomQr } from '@/helpers/printQr';
import { apiServices } from '@/services/api.service';
import type { Room } from '@/types/api';

interface Props {
  room: Room | null;
  onClose: () => void;
  /** called after the QR token was regenerated so the list can reload */
  onRegenerated: () => void;
}

export default function QrModal({ room, onClose, onRegenerated }: Props) {
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const roomId = room?.id;
  const load = useCallback(async () => {
    if (!roomId) return;
    setSvg(null);
    setError(null);
    try {
      setSvg(await apiServices.qrSvg(roomId));
    } catch (err) {
      setError(getErrorMessage(err, 'Could not generate the QR code.'));
    }
  }, [roomId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function regenerate() {
    if (!room) return;
    setRegenerating(true);
    try {
      await apiServices.updateRoom(room.id, { regenerate_qr: true });
      toast.success('New QR code generated. Print it and replace the old sign.');
      setConfirm(false);
      onRegenerated();
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not regenerate the QR code.'));
    } finally {
      setRegenerating(false);
    }
  }

  async function downloadPng() {
    if (!room) return;
    setDownloading(true);
    try {
      saveBlob(await apiServices.qrPng(room.id), `qr-${room.name}-${floorLabel(room.floor)}.png`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not download the QR code.'));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <Modal
        open={!!room}
        onClose={onClose}
        title={room ? `QR code · ${room.name}` : 'QR code'}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(true)} disabled={!svg}>
              <RefreshCw className="h-4 w-4" /> Regenerate
            </Button>
            <Button variant="secondary" onClick={() => void downloadPng()} loading={downloading} disabled={!svg}>
              {!downloading && <Download className="h-4 w-4" />} PNG
            </Button>
            <Button onClick={() => room && svg && printRoomQr(room, svg)} disabled={!svg}>
              <Printer className="h-4 w-4" /> Print
            </Button>
          </>
        }
      >
        <div className="flex min-h-[18rem] flex-col items-center justify-center">
          {error ? (
            <ErrorState message={error} onRetry={() => void load()} />
          ) : !svg ? (
            <Spinner className="h-8 w-8 text-brand-600" />
          ) : (
            <>
              {/* rendered through <img>: the SVG markup is never injected into the DOM */}
              <img src={svgToDataUrl(svg)} alt={`QR code for ${room?.name}`} className="h-64 w-64 rounded-lg bg-white p-2 ring-1 ring-slate-200" />
              <p className="mt-3 text-center text-sm text-slate-500 dark:text-slate-400">
                {room?.name} · {room ? floorLabel(room.floor) : ''}
              </p>
              <p className="mt-1 text-center text-xs text-slate-400">Unique to this room. Regenerating it invalidates the printed one.</p>
            </>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirm}
        danger
        loading={regenerating}
        title="Regenerate QR code?"
        message="The current QR code will stop working immediately. You will need to print the new one and replace the sign in the room."
        confirmLabel="Regenerate"
        onConfirm={() => void regenerate()}
        onCancel={() => setConfirm(false)}
      />
    </>
  );
}
