// Browser-only direct Cloudinary upload. Authentication occurs on the existing API.
// No unsigned fallback; no API secret, arbitrary folder, preset or caller-supplied signing fields.
export type SignedMediaPurpose =
  | "product-model-image"
  | "product-color-mask"
  | "product-video"
  | "supplier-cogs-image";

type FetchApi = (endpoint: string, options?: RequestInit) => Promise<Response>;
type ResourceType = "image" | "video";
type SignatureParams = {
  timestamp: number;
  folder: string;
  public_id: string;
  allowed_formats: string;
  overwrite: "false";
  type: "upload";
};
type SignatureData = {
  apiKey: string;
  cloudName: string;
  signature: string;
  resourceType: ResourceType;
  params: SignatureParams;
};
export type SignedMediaResult = { secure_url: string; public_id: string };

const imageMime = [
  "image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif",
  "image/avif", "image/heic", "image/heif",
];
const policies = {
  "product-model-image": { folder: "goenakan/products/model-images", resourceType: "image", maxMiB: 10, mimeTypes: imageMime, formats: "jpg,jpeg,png,webp,gif,avif,heic,heif" },
  "product-color-mask": { folder: "goenakan/products/color-masks", resourceType: "image", maxMiB: 10, mimeTypes: ["image/png"], formats: "png" },
  "product-video": { folder: "goenakan/products/videos", resourceType: "video", maxMiB: 30, mimeTypes: ["video/mp4", "video/quicktime", "video/webm"], formats: "mp4,mov,webm" },
  "supplier-cogs-image": { folder: "goenakan/supplier-cogs/images", resourceType: "image", maxMiB: 10, mimeTypes: imageMime, formats: "jpg,jpeg,png,webp,gif,avif,heic,heif" },
} as const;
const SIGNED_KEYS = ["timestamp", "folder", "public_id", "allowed_formats", "overwrite", "type"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateSignedMediaFile(file: Pick<File, "size" | "type">, purpose: SignedMediaPurpose) {
  const p = Object.prototype.hasOwnProperty.call(policies, purpose) ? policies[purpose] : undefined;
  if (!p || !file || !Number.isSafeInteger(file.size) || file.size <= 0) throw new Error("File kosong atau tidak valid.");
  if (file.size > p.maxMiB * 1024 * 1024) throw new Error(`Ukuran file maksimal ${p.maxMiB} MB.`);
  const mimeTypes: readonly string[] = p.mimeTypes;
  if (!mimeTypes.includes(file.type)) throw new Error("Format file tidak didukung.");
}

export function validateSignedMediaResponse(raw: unknown, purpose: SignedMediaPurpose): SignatureData {
  const p = Object.prototype.hasOwnProperty.call(policies, purpose) ? policies[purpose] : undefined;
  const data = raw as Partial<SignatureData> | null;
  const params = data?.params;
  if (!p || !data || !params || typeof params !== "object" ||
      Object.keys(params).length !== SIGNED_KEYS.length ||
      !SIGNED_KEYS.every((key) => Object.prototype.hasOwnProperty.call(params, key)) ||
      typeof data.apiKey !== "string" || !/^[a-zA-Z0-9_-]+$/.test(data.apiKey) ||
      typeof data.cloudName !== "string" || !/^[a-zA-Z0-9_-]+$/.test(data.cloudName) ||
      typeof data.signature !== "string" || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(data.signature) ||
      data.resourceType !== p.resourceType || params.folder !== p.folder ||
      params.allowed_formats !== p.formats || params.overwrite !== "false" || params.type !== "upload" ||
      !Number.isSafeInteger(params.timestamp) || params.timestamp <= 0 ||
      typeof params.public_id !== "string" || !UUID.test(params.public_id)) {
    throw new Error("Response signature Cloudinary tidak valid.");
  }
  return data as SignatureData;
}

export function validateSignedMediaResult(raw: unknown, signature: SignatureData): SignedMediaResult {
  const result = raw as Partial<SignedMediaResult> | null;
  if (!result || typeof result.secure_url !== "string" || typeof result.public_id !== "string") {
    throw new Error("Response upload Cloudinary tidak valid.");
  }
  const { public_id, folder } = signature.params;
  // Fixed and dynamic folder modes can return folder/public_id or just public_id.
  if (result.public_id !== public_id && result.public_id !== `${folder}/${public_id}`) {
    throw new Error("Identitas media Cloudinary tidak sesuai.");
  }
  let url: URL;
  try { url = new URL(result.secure_url); } catch { throw new Error("URL media Cloudinary tidak valid."); }
  if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || url.port ||
      url.username || url.password ||
      !url.pathname.startsWith(`/${signature.cloudName}/${signature.resourceType}/upload/`)) {
    throw new Error("URL media Cloudinary tidak valid.");
  }
  return { secure_url: result.secure_url, public_id: result.public_id };
}

export async function uploadSignedMedia(
  fetchApi: FetchApi,
  file: File,
  purpose: SignedMediaPurpose,
  onProgress?: (progress: number) => void,
): Promise<SignedMediaResult> {
  validateSignedMediaFile(file, purpose);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  let signature: SignatureData;
  try {
    const response = await fetchApi("/uploads/direct-signature", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purpose, mimeType: file.type, size: file.size }),
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Gagal mendapatkan signature upload (${response.status}).`);
    }
    const payload = await response.json();
    if (!payload?.success) throw new Error("Gagal mendapatkan signature upload.");
    signature = validateSignedMediaResponse(payload.data, purpose);
  } finally {
    clearTimeout(timer);
  }
  const body = new FormData();
  body.append("file", file);
  body.append("api_key", signature.apiKey);
  body.append("signature", signature.signature);
  for (const key of SIGNED_KEYS) body.append(key, String(signature.params[key]));
  const target = `https://api.cloudinary.com/v1_1/${signature.cloudName}/${signature.resourceType}/upload`;
  return new Promise<SignedMediaResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", target, true);
    xhr.timeout = 120_000;
    // Never forward Goenakan authorization or credentials to Cloudinary.
    xhr.withCredentials = false;
    xhr.upload.onprogress = (event) => {
      if (onProgress && event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, (event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`Gagal upload ke Cloudinary (${xhr.status}).`));
        return;
      }
      try {
        const result = validateSignedMediaResult(JSON.parse(xhr.responseText), signature);
        resolve(result);
      } catch {
        reject(new Error("Response upload Cloudinary tidak valid."));
      }
    };
    xhr.onerror = () => reject(new Error("Koneksi ke Cloudinary gagal."));
    xhr.ontimeout = () => reject(new Error("Upload Cloudinary terlalu lama. Silakan coba lagi."));
    xhr.onabort = () => reject(new Error("Upload Cloudinary dihentikan."));
    xhr.send(body);
  });
}
