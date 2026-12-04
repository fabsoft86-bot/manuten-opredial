'use client';

import { useState } from 'react';

import { MAX_PHOTOS_PER_WORK_ORDER, photoKindLabels } from '../../core/rules/photos';
import {
  deletePhoto,
  listPhotos,
  uploadPhoto,
  type WorkOrderPhoto,
} from '../../services/workOrderPhotos';
import type { PhotoKind } from '../../types/database';

interface WorkOrderPhotosProps {
  tenantId: string;
  workOrderId: string;
  canManage: boolean;
  isOnline: boolean;
  /** A OS ainda não existe no servidor, então não dá para anexar. */
  isPendingCreation: boolean;
}

export function WorkOrderPhotos({
  tenantId,
  workOrderId,
  canManage,
  isOnline,
  isPendingCreation,
}: WorkOrderPhotosProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [photos, setPhotos] = useState<WorkOrderPhoto[] | null>(null);
  const [kind, setKind] = useState<PhotoKind>('before');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Falha ao acessar as fotos.');
    }
    try {
      setPhotos(await listPhotos(workOrderId));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Falha ao acessar as fotos.');
    }
    setIsBusy(false);
  };

  const toggle = () => {
    const opening = !isOpen;
    setIsOpen(opening);
    if (opening && isOnline && !isPendingCreation) {
      void run(async () => {});
    }
  };

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (file) {
      void run(() => uploadPhoto(tenantId, workOrderId, kind, file));
    }
  };

  const canAttach =
    canManage && photos !== null && photos.length < MAX_PHOTOS_PER_WORK_ORDER;

  return (
    <div className="mt-3 text-xs text-slate-400">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        className="rounded-md border border-slate-700 px-2.5 py-1.5 text-slate-200 transition hover:border-cyan-400 hover:text-cyan-200"
      >
        {isOpen ? 'Ocultar fotos' : 'Fotos'}
      </button>

      {isOpen ? (
        <div className="mt-2 space-y-2">
          {!isOnline ? (
            <p>Sem internet: as fotos ficam disponíveis quando houver sinal.</p>
          ) : isPendingCreation ? (
            <p>Sincronize esta ordem antes de anexar fotos.</p>
          ) : (
            <>
              {error ? <p role="alert" className="text-rose-300">{error}</p> : null}
              {isBusy ? <p>Aguarde...</p> : null}
              {photos?.length === 0 && !isBusy ? <p>Nenhuma foto anexada.</p> : null}

              {photos && photos.length > 0 ? (
                <ul className="grid grid-cols-3 gap-2">
                  {photos.map((photo) => (
                    <li key={photo.id} className="space-y-1">
                      <a href={photo.url} target="_blank" rel="noreferrer">
                        {/* URL assinada e temporária: next/image não se aplica. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.url}
                          alt={`Foto: ${photoKindLabels[photo.kind]}`}
                          className="aspect-square w-full rounded-lg border border-slate-800 object-cover"
                        />
                      </a>
                      <p>{photoKindLabels[photo.kind]}</p>
                      {canManage ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            if (window.confirm('Excluir esta foto?')) {
                              void run(() => deletePhoto(photo));
                            }
                          }}
                          className="text-rose-300 hover:text-rose-200 disabled:opacity-50"
                        >
                          Excluir
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}

              {canAttach ? (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Tipo da foto"
                    value={kind}
                    onChange={(event) => setKind(event.target.value as PhotoKind)}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200"
                  >
                    {Object.entries(photoKindLabels).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                  <input
                    type="file"
                    accept="image/*"
                    aria-label="Anexar foto"
                    disabled={isBusy}
                    onChange={handleFile}
                    className="max-w-full text-slate-300"
                  />
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
