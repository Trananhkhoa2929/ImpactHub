export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };
export function text(value, label, max, required = true) {
  if (value == null && !required) return '';
  if (typeof value !== 'string') fail(400, label + ' must be text.');
  const v = value.trim();
  if ((required && !v) || v.length > max || v.includes('\u0000')) fail(400, label + ' is invalid (max ' + max + ' characters).');
  return v;
}
export function email(value) {
  const v = text(value, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) fail(400, 'Enter a valid email address.');
  return v;
}
export function password(value) {
  if (typeof value !== 'string' || value.length < 8 || !/\d/.test(value) || Buffer.byteLength(value) > 72) fail(400, 'Password must contain 8 or more characters and a number, and fit in 72 UTF-8 bytes.');
  return value;
}
export function integer(value, label, min, max = 2147483647) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) fail(400, label + ' is invalid.');
  return value;
}
export const id = value => {if(typeof value!=='string'||!(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)))fail(400,'Invalid ID.');return value.toLowerCase();};
export function choice(value, options, label) {
  if (!options.includes(value)) fail(400, 'Invalid ' + label + '.');
  return value;
}
export function date(value, required = true) {
  if (!value && !required) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(400, 'Enter a valid end date.');
  const d = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== value || value <= new Date().toISOString().slice(0,10)) fail(400, 'End date must be in the future.');
  return value;
}
// PA4 §6: an uploaded image is at most 2 MiB; the data URL is about 4/3 of that.
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_DATA_URL = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 50;
export function image(value, required = false) {
  if (!value && !required) return null;
  if (typeof value !== 'string' || value.length > MAX_IMAGE_DATA_URL) fail(400, 'Image must be at most 2 MB.');
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) fail(400, 'Choose a PNG, JPEG or WebP image.');
  const buf = Buffer.from(match[2], 'base64');
  const type = match[1];
  const valid = type === 'png' ? buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    : type === 'jpeg' ? buf[0] === 255 && buf[1] === 216 && buf[2] === 255
    : buf.subarray(0,4).toString() === 'RIFF' && buf.subarray(8,12).toString() === 'WEBP';
  if (!valid || buf.length > MAX_IMAGE_BYTES || buf.length < 16 || buf.toString('base64') !== match[2]) fail(400, 'Invalid image data.');
  return value;
}
