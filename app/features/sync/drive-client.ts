const defaultAuthProvider: DriveAuthProvider = {
  getTokens: async () => {
    const { GoogleSignin } = await import(
      '@react-native-google-signin/google-signin'
    );
    return GoogleSignin.getTokens();
  },
  clearCachedAccessToken: async (token: string) => {
    const { GoogleSignin } = await import(
      '@react-native-google-signin/google-signin'
    );
    return GoogleSignin.clearCachedAccessToken(token);
  },
};

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

export interface DriveAppDataFile {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
  mimeType?: string;
}

export interface DriveAuthProvider {
  getTokens: () => Promise<{ accessToken: string }>;
  clearCachedAccessToken: (accessToken: string) => Promise<null | void>;
}

export class DriveClientError extends Error {
  readonly code: 'unauthenticated' | 'http_error' | 'network_error';
  readonly status?: number;

  constructor(
    code: 'unauthenticated' | 'http_error' | 'network_error',
    message: string,
    status?: number,
  ) {
    super(message);
    this.name = 'DriveClientError';
    this.code = code;
    this.status = status;
  }
}



function concatUint8Arrays(parts: readonly Uint8Array[]): Uint8Array {
  const totalLength = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

function buildMultipartRelatedBody(params: {
  boundary: string;
  metadataJson: string;
  mimeType: string;
  bytes: Uint8Array;
}): Uint8Array {
  const encoder = new TextEncoder();
  const preamble = encoder.encode(
    `--${params.boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${params.metadataJson}\r\n` +
      `--${params.boundary}\r\n` +
      `Content-Type: ${params.mimeType}\r\n\r\n`,
  );
  const epilogue = encoder.encode(`\r\n--${params.boundary}--`);
  return concatUint8Arrays([preamble, params.bytes, epilogue]);
}

async function fetchWithDriveAuth(
  url: string,
  init: RequestInit,
  auth: DriveAuthProvider,
  fetchImpl: typeof fetch,
): Promise<Response> {
  const tokens = await auth.getTokens();
  const accessToken = tokens.accessToken?.trim();
  if (!accessToken) {
    throw new DriveClientError('unauthenticated', 'Missing Google access token');
  }

  const send = (token: string) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return fetchImpl(url, { ...init, headers });
  };

  let response: Response;
  try {
    response = await send(accessToken);
  } catch {
    throw new DriveClientError('network_error', 'Drive network request failed');
  }

  if (response.status === 401) {
    await auth.clearCachedAccessToken(accessToken);
    const refreshed = await auth.getTokens();
    const freshToken = refreshed.accessToken?.trim();
    if (!freshToken) {
      throw new DriveClientError('unauthenticated', 'Failed to refresh Google token', 401);
    }
    try {
      response = await send(freshToken);
    } catch {
      throw new DriveClientError('network_error', 'Drive network retry failed');
    }
  }

  if (!response.ok) {
    throw new DriveClientError(
      'http_error',
      `Drive API request failed with status ${response.status}`,
      response.status,
    );
  }

  return response;
}

/**
 * List files stored strictly in the user's hidden `appDataFolder` space.
 */
export async function listAppDataFiles(
  auth: DriveAuthProvider = defaultAuthProvider,
  fetchImpl: typeof fetch = fetch,
): Promise<DriveAppDataFile[]> {
  const files: DriveAppDataFile[] = [];
  let pageToken: string | undefined;

  do {
    const query = new URLSearchParams({
      spaces: 'appDataFolder',
      fields: 'nextPageToken,files(id,name,modifiedTime,size,mimeType)',
      pageSize: '100',
    });
    if (pageToken) {
      query.set('pageToken', pageToken);
    }

    const response = await fetchWithDriveAuth(
      `${DRIVE_FILES_API}?${query.toString()}`,
      { method: 'GET' },
      auth,
      fetchImpl,
    );
    const payload = (await response.json()) as {
      files?: DriveAppDataFile[];
      nextPageToken?: string;
    };
    if (Array.isArray(payload.files)) {
      files.push(...payload.files);
    }
    pageToken = payload.nextPageToken;
  } while (pageToken);

  return files;
}

/**
 * Download raw bytes of a file in `appDataFolder` via `alt=media`.
 */
export async function downloadAppDataBytes(
  fileId: string,
  auth: DriveAuthProvider = defaultAuthProvider,
  fetchImpl: typeof fetch = fetch,
): Promise<Uint8Array> {
  const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`;
  const response = await fetchWithDriveAuth(url, { method: 'GET' }, auth, fetchImpl);
  const buffer = await response.arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Upload a new file into `appDataFolder` (multipart) or overwrite an existing file (`PATCH`).
 */
export async function uploadAppDataFile(
  params: {
    name: string;
    bytes: Uint8Array;
    mimeType: string;
    existingFileId?: string;
  },
  auth: DriveAuthProvider = defaultAuthProvider,
  fetchImpl: typeof fetch = fetch,
): Promise<DriveAppDataFile> {
  if (params.existingFileId) {
    const url = `${DRIVE_UPLOAD_API}/${encodeURIComponent(params.existingFileId)}?uploadType=media`;
    const response = await fetchWithDriveAuth(
      url,
      {
        method: 'PATCH',
        headers: { 'Content-Type': params.mimeType },
        body: params.bytes as unknown as BodyInit,
      },
      auth,
      fetchImpl,
    );
    return (await response.json()) as DriveAppDataFile;
  }

  const boundary = `roi_drive_${Date.now().toString(36)}`;
  const metadataJson = JSON.stringify({
    name: params.name,
    parents: ['appDataFolder'],
    mimeType: params.mimeType,
  });
  const body = buildMultipartRelatedBody({
    boundary,
    metadataJson,
    mimeType: params.mimeType,
    bytes: params.bytes,
  });

  const response = await fetchWithDriveAuth(
    `${DRIVE_UPLOAD_API}?uploadType=multipart`,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: body as unknown as BodyInit,
    },
    auth,
    fetchImpl,
  );
  return (await response.json()) as DriveAppDataFile;
}
