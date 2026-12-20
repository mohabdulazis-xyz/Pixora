import { supabase } from '@/lib/supabase';
import { extractDriveFileId } from './studio-helpers';

export interface DriveTokenResult {
  configured: boolean;
  accessToken: string | null;
  folderId: string | null;
  reason?: string;
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function isSafeJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json');
}

export async function fetchDriveTokenSafe(): Promise<DriveTokenResult> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const headers: HeadersInit = {};
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }

    const res = await fetch('/api/drive-token', {
      cache: 'no-store',
      headers,
    });

    if (!isSafeJsonResponse(res)) {
      return {
        configured: false,
        accessToken: null,
        folderId: null,
        reason: `Respons tidak valid dari /api/drive-token (${res.status})`,
      };
    }

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      return {
        configured: false,
        accessToken: null,
        folderId: null,
        reason: String(data.error || data.message || `HTTP ${res.status}`),
      };
    }

    const accessToken =
      (typeof data.accessToken === 'string' && data.accessToken) ||
      (typeof data.access_token === 'string' && data.access_token) ||
      (typeof data.token === 'string' && data.token) ||
      null;

    const folderId =
      (typeof data.folderId === 'string' && data.folderId) ||
      (typeof data.folder_id === 'string' && data.folder_id) ||
      (typeof data.rootFolderId === 'string' && data.rootFolderId) ||
      null;

    const configured = Boolean(data.configured && accessToken);

    return {
      configured,
      accessToken,
      folderId,
      reason:
        typeof data.error === 'string'
          ? data.error
          : typeof data.message === 'string'
          ? data.message
          : undefined,
    };
  } catch {
    return {
      configured: false,
      accessToken: null,
      folderId: null,
      reason: 'Gagal menghubungi endpoint /api/drive-token',
    };
  }
}

export async function renameFileInGoogleDrive(
  driveUrl: string | null | undefined,
  newBaseName: string
): Promise<string | null> {
  const fileId = extractDriveFileId(driveUrl || '');
  const cleanBase = newBaseName.trim();
  if (!fileId || !cleanBase) return null;

  const tokenData = await fetchDriveTokenSafe();
  if (!tokenData.configured || !tokenData.accessToken) return null;

  const encodedId = encodeURIComponent(fileId);

  try {
    let ext = 'jpg';
    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodedId}?fields=name,fileExtension&supportsAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${tokenData.accessToken}` },
      }
    );

    if (metaRes.ok && isSafeJsonResponse(metaRes)) {
      const meta = (await metaRes.json()) as {
        fileExtension?: string;
        name?: string;
      };
      if (meta.fileExtension) {
        ext = String(meta.fileExtension).toLowerCase();
      } else if (meta.name && /\.[a-zA-Z0-9]+$/.test(meta.name)) {
        ext = meta.name.split('.').pop()!.toLowerCase();
      }
    }

    const escapedExt = ext.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hasExt = new RegExp(`\\.${escapedExt}$`, 'i').test(cleanBase);
    const finalDriveName = hasExt ? cleanBase : `${cleanBase}.${ext}`;

    const patchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodedId}?fields=id,name&supportsAllDrives=true`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${tokenData.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: finalDriveName }),
      }
    );

    if (!patchRes.ok || !isSafeJsonResponse(patchRes)) return null;
    const updated = (await patchRes.json()) as { name?: string };
    return updated.name || finalDriveName;
  } catch {
    return null;
  }
}

export async function deleteFilesFromGoogleDrive(driveUrls: string[]): Promise<void> {
  if (!Array.isArray(driveUrls) || driveUrls.length === 0) return;

  const fileIds = [
    ...new Set(
      driveUrls
        .map((url) => extractDriveFileId(url || ''))
        .filter((id): id is string => Boolean(id))
    ),
  ];
  if (fileIds.length === 0) return;

  const tokenData = await fetchDriveTokenSafe();
  if (!tokenData.configured || !tokenData.accessToken) return;

  try {
    await Promise.all(
      fileIds.map(async (fileId) => {
        const encodedId = encodeURIComponent(fileId);
        const res = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodedId}?supportsAllDrives=true`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${tokenData.accessToken}` },
          }
        );
        if (!res.ok) {
          await fetch(
            `https://www.googleapis.com/drive/v3/files/${encodedId}?supportsAllDrives=true`,
            {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${tokenData.accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ trashed: true }),
            }
          );
        }
      })
    );
  } catch {
    // Abaikan jika Google Drive tidak terhubung
  }
}

export async function deleteAlbumFolderFromGoogleDrive(albumName: string): Promise<void> {
  const cleanName = (albumName || '').trim();
  if (!cleanName) return;

  const tokenData = await fetchDriveTokenSafe();
  if (!tokenData.configured || !tokenData.accessToken) return;

  try {
    const safeName = escapeDriveQueryValue(cleanName);
    const safeParentId = tokenData.folderId
      ? escapeDriveQueryValue(tokenData.folderId)
      : '';
    const parentClause = safeParentId ? ` and '${safeParentId}' in parents` : '';
    const query = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder'${parentClause} and trashed = false`;

    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${tokenData.accessToken}` },
      }
    );

    if (!searchRes.ok || !isSafeJsonResponse(searchRes)) return;
    const searchData = (await searchRes.json()) as { files?: { id: string }[] };
    const folders = Array.isArray(searchData.files) ? searchData.files : [];

    await Promise.all(
      folders.map(async (folder) => {
        if (!folder?.id) return;
        const encodedId = encodeURIComponent(folder.id);
        const delRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodedId}?supportsAllDrives=true`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${tokenData.accessToken}` },
          }
        );
        if (!delRes.ok) {
          await fetch(
            `https://www.googleapis.com/drive/v3/files/${encodedId}?supportsAllDrives=true`,
            {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${tokenData.accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ trashed: true }),
            }
          );
        }
      })
    );
  } catch {
    // Abaikan jika Google Drive tidak terhubung
  }
}

export function compressImageForSupabase(
  file: File,
  maxDimension = 1920,
  quality = 0.82
): Promise<{ blob: Blob; ext: string; mime: string }> {
  return new Promise((resolve) => {
    const fallbackExt =
      file.name && /\.[a-zA-Z0-9]+$/.test(file.name)
        ? file.name.split('.').pop()!.toLowerCase()
        : 'jpg';
    const fallbackMime = file.type || 'image/jpeg';

    if (
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      !file.type.startsWith('image/')
    ) {
      resolve({ blob: file, ext: fallbackExt, mime: fallbackMime });
      return;
    }

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ blob: file, ext: fallbackExt, mime: fallbackMime });
        return;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          if (blob && blob.type === 'image/webp') {
            resolve({ blob, ext: 'webp', mime: 'image/webp' });
          } else {
            canvas.toBlob(
              (jpegBlob) =>
                resolve({
                  blob: jpegBlob || file,
                  ext: 'jpg',
                  mime: 'image/jpeg',
                }),
              'image/jpeg',
              quality
            );
          }
        },
        'image/webp',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ blob: file, ext: fallbackExt, mime: fallbackMime });
    };

    img.src = objectUrl;
  });
}

export async function getOrCreateDriveAlbumFolder(
  albumName: string,
  accessToken: string,
  parentFolderId: string | null
): Promise<string | null> {
  const cleanName = (albumName || 'Album').trim();
  const safeName = escapeDriveQueryValue(cleanName);
  const safeParentId = parentFolderId ? escapeDriveQueryValue(parentFolderId) : '';

  try {
    const parentClause = safeParentId ? ` and '${safeParentId}' in parents` : '';
    const query = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder'${parentClause} and trashed = false`;

    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (searchRes.ok && isSafeJsonResponse(searchRes)) {
      const searchData = (await searchRes.json()) as { files?: { id: string }[] };
      if (Array.isArray(searchData.files) && searchData.files.length > 0 && searchData.files[0]?.id) {
        return searchData.files[0].id;
      }
    }

    const folderBody: { name: string; mimeType: string; parents?: string[] } = {
      name: cleanName,
      mimeType: 'application/vnd.google-apps.folder',
    };
    if (parentFolderId) {
      folderBody.parents = [parentFolderId];
    }

    const createRes = await fetch(
      'https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(folderBody),
      }
    );

    if (createRes.ok && isSafeJsonResponse(createRes)) {
      const created = (await createRes.json()) as { id?: string };
      if (created.id) return created.id;
    }
  } catch {
    // Fallback ke folder induk
  }

  return parentFolderId;
}

export async function uploadOriginalToGoogleDrive(
  file: File,
  accessToken: string,
  targetFolderId: string | null
): Promise<{ url: string; name: string } | null> {
  if (!file || !accessToken) return null;

  try {
    const metadata: { name: string; parents?: string[] } = {
      name: file.name,
    };
    if (targetFolderId) {
      metadata.parents = [targetFolderId];
    }

    const formData = new FormData();
    formData.append(
      'metadata',
      new Blob([JSON.stringify(metadata)], { type: 'application/json' })
    );
    formData.append('file', file);

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink&supportsAllDrives=true',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData,
      }
    );

    if (!uploadRes.ok || !isSafeJsonResponse(uploadRes)) return null;
    const uploaded = (await uploadRes.json()) as {
      id?: string;
      name?: string;
      webViewLink?: string;
      webContentLink?: string;
    };

    if (uploaded.id) {
      await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploaded.id)}/permissions?supportsAllDrives=true`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ role: 'reader', type: 'anyone' }),
        }
      ).catch(() => {});
    }

    const link =
      uploaded.webViewLink ||
      uploaded.webContentLink ||
      (uploaded.id ? `https://drive.google.com/file/d/${uploaded.id}/view` : null);
    if (!link) return null;
    return { url: link, name: uploaded.name || file.name };
  } catch {
    return null;
  }
}
