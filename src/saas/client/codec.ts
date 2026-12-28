/**
 * Converts browser values (Blob, File, Date, ArrayBuffer, typed arrays, Map, Set) to plain JSON for the server,
 * and back again when the workspace is downloaded.
 */

const TAG = '__ewc';

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < buf.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(buf.subarray(i, i + chunk)));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(binary);
}

export async function encodeValue(value: unknown, depth = 0): Promise<unknown> {
  if (depth > 60) return null;
  if (value === null || value === undefined) return value ?? null;
  const t = typeof value;
  if (t === 'string' || t === 'number' || t === 'boolean') {
    if (t === 'number' && !Number.isFinite(value as number)) return null;
    return value;
  }
  if (t === 'bigint') return { [TAG]: 'bigint', v: String(value) };
  if (t === 'function' || t === 'symbol') return undefined;
  if (value instanceof Date) return { [TAG]: 'date', v: isNaN(value.getTime()) ? null : value.toISOString() };
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    const name = typeof File !== 'undefined' && value instanceof File ? value.name : undefined;
    return { [TAG]: 'blob', type: value.type, name, v: await blobToBase64(value) };
  }
  if (value instanceof ArrayBuffer) return { [TAG]: 'ab', v: bytesToBase64(new Uint8Array(value)) };
  if (ArrayBuffer.isView(value)) {
    const view = value as ArrayBufferView;
    return { [TAG]: 'u8', ctor: (value as any).constructor?.name, v: bytesToBase64(new Uint8Array(view.buffer, view.byteOffset, view.byteLength)) };
  }
  if (value instanceof Map) return { [TAG]: 'map', v: await encodeValue(Array.from(value.entries()), depth + 1) };
  if (value instanceof Set) return { [TAG]: 'set', v: await encodeValue(Array.from(value.values()), depth + 1) };
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value) {
      const e = await encodeValue(item, depth + 1);
      out.push(e === undefined ? null : e);
    }
    return out;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const e = await encodeValue(v, depth + 1);
    if (e !== undefined) out[k] = e;
  }
  return out;
}

const TYPED: Record<string, any> = {
  Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, Uint8ClampedArray,
};

export function decodeValue(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(decodeValue);
  const obj = value as Record<string, any>;
  const tag = obj[TAG];
  if (typeof tag === 'string') {
    switch (tag) {
      case 'date': return obj.v ? new Date(obj.v) : new Date(NaN);
      case 'bigint': return BigInt(obj.v);
      case 'blob': {
        const bytes = base64ToBytes(obj.v || '');
        if (obj.name && typeof File !== 'undefined') return new File([bytes as BlobPart], obj.name, { type: obj.type || '' });
        return new Blob([bytes as BlobPart], { type: obj.type || '' });
      }
      case 'ab': return base64ToBytes(obj.v || '').buffer;
      case 'u8': {
        const bytes = base64ToBytes(obj.v || '');
        const Ctor = TYPED[obj.ctor] || Uint8Array;
        return Ctor === Uint8Array ? bytes : new Ctor(bytes.buffer);
      }
      case 'map': return new Map(decodeValue(obj.v) as any);
      case 'set': return new Set(decodeValue(obj.v) as any);
    }
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) out[k] = decodeValue(v);
  return out;
}
