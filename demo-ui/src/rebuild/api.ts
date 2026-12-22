export type FieldErrors = Record<string, string>;
// message lists the field errors for screens that show one message; general is the message of the API without them.
export class ApiError extends Error {
  constructor(
    message: string,
    readonly general: string,
    readonly fields: FieldErrors,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch("/api" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const text = await response.text();
  let result;
  try {
    result = text ? JSON.parse(text) : null;
  } catch {
    throw new Error("API returned an invalid response. Check the backend connection.");
  }
  if (!response.ok) {
    // Prefer the field messages: the general message does not say which field is wrong.
    const fields: FieldErrors = result?.fields || {},
      general = result?.message || "Request failed (" + response.status + ")";
    throw new ApiError(Object.values(fields).join(" ") || general, general, fields);
  }
  return result as T;
}
