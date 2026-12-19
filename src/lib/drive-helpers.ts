import { supabase } from '@/lib/supabase';
import { extractDriveFileId } from './studio-helpers';

export async function fetchDriveTokenSafe(): Promise<{
  configured: boolean;
  accessToken: string | null;
  folderId: string | null;
  reason?: string;
}> {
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
    const data = await res.json();
    const accessToken = data.accessToken || data.access_token || data.token || null;
    const folderId = data.folderId || data.folder_id || data.rootFolderId || null;
    const configured = Boolean(data.configured && accessToken);
    return {
      configured,
      accessToken,
      folderId,
      reason: data.error || data.message,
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

  try {
    let ext = 'jpg';
    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?fields=name,fileExtension&supportsAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${tokenData.accessToken}` },
      }
    );
    if (metaRes.ok) {
      const meta = await metaRes.json();
      if (meta.fileExtension) {
        ext = String(meta.fileExtension).toLowerCase();
      } else if (meta.name && /\.[a-zA-Z0-9]+$/.test(meta.name)) {
        ext = meta.name.split('.').pop()!.toLowerCase();
      }
    }

    const hasExt = new RegExp(`\\.${ext}$`, 'i').test(cleanBase);
    const finalDriveName = hasExt ? cleanBase : `${cleanBase}.${ext}`;

    const patchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name&supportsAllDrives=true`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${tokenData.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: finalDriveName }),
      }
    );

    if (!patchRes.ok) return null;
    const updated = await patchRes.json();
    return updated.name || finalDriveName;
  } catch {
    return null;
  }
}

export async function deleteFilesFromGoogleDrive(driveUrls: string[]): Promise<void> {
  const fileIds = [...new Set(driveUrls.map(extractDriveFileId).filter((id): id is string => Boolean(id)))];
  if (fileIds.length === 0) return;

  const tokenData = await fetchDriveTokenSafe();
  if (!tokenData.configured || !tokenData.accessToken) return;

  try {
    await Promise.all(
      fileIds.map(async (fileId) => {
        const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?supportsAllDrives=true`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenData.accessToken}` },
        });
        if (!res.ok) {
          await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?supportsAllDrives=true`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${tokenData.accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ trashed: true }),
          });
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
    const safeName = cleanName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const parentClause = tokenData.folderId ? ` and '${tokenData.folderId}' in parents` : '';
    const query = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder'${parentClause} and trashed = false`;
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${tokenData.accessToken}` },
      }
    );

    if (!searchRes.ok) return;
    const searchData = await searchRes.json();
    const folders: { id: string }[] = searchData.files || [];

    await Promise.all(
      folders.map(async (folder) => {
        const delRes = await fetch(`https://www.googleapis.com/drive/v3/files/${folder.id}?supportsAllDrives=true`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenData.accessToken}` },
        });
        if (!delRes.ok) {
          await fetch(`https://www.googleapis.com/drive/v3/files/${folder.id}?supportsAllDrives=true`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${tokenData.accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ trashed: true }),
          });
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
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ blob: file, ext: 'jpg', mime: file.type || 'image/jpeg' });
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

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
      resolve({ blob: file, ext: 'jpg', mime: file.type || 'image/jpeg' });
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
  const safeName = cleanName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  try {
    const parentClause = parentFolderId ? ` and '${parentFolderId}' in parents` : '';
    const query = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder'${parentClause} and trashed = false`;
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (searchRes.ok) {
      const searchData = await searchRes.json();
      if (searchData.files && searchData.files.length > 0) {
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

    const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(folderBody),
    });

    if (createRes.ok) {
      const created = await createRes.json();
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

    if (!uploadRes.ok) return null;
    const uploaded = await uploadRes.json();

    if (uploaded.id) {
      await fetch(`https://www.googleapis.com/drive/v3/files/${uploaded.id}/permissions?supportsAllDrives=true`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      }).catch(() => {});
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